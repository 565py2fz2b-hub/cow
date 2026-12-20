import type { Cow, NutritionNeeds } from "@/types"

import { INRA_STANDARDS } from "@/data/nutrition"

import { getSafeNonNegativeNumber } from "./numeric"
import { calculateEnergyNeeds, calculateProteinNeeds, calculateMineralNeeds, calculateAbsorbableMineralNeeds, calculateIntakeCapacity, calculateWaterNeeds, calculateIntakeCapacityUEL, type EnergyNeedsOptions } from "./cow-needs"

// ==========================================
// تجميع احتياجات المجموعة
// ==========================================

export function getAggregateNeeds(
  cows: Cow[],
  // نسبة PDI/UFL في العليقة (غ/UFL) لمؤشر Ind_PDI في CI 2018؛
  // غيابها يعني Ind_PDI=1 (نسبة ≈100)
  dietPdiPerUfl?: number,
  // قيم العلف الخشن الأساسي لتصحيح E في سياق عليقة معلومة.
  // غيابها (عرض الاحتياجات قبل تركيب عليقة) يعني تقدير E
  // بقيم خشن نموذجي من المكتبة (سيلاج عشب VEF=1.00،
  // UFL=0.88) لا مركز جدول TD، تقريبًا من E الفعلي
  // حتى لا يبدو هدف العرض أقل من هدف المحسّن/التحقق؛
  // المحسّن والتحقق يمرران قيم الخشن الفعلي فيستبدلان
  // التقدير. correctionEEstimated يصرّح بذلك للعرض.
  energyOptions?: EnergyNeedsOptions
): {
  energy: NutritionNeeds
  protein: NutritionNeeds

  minerals: {
    calcium: number
    phosphorus: number
    magnesium: number
  }

  // احتياجات Ca_abs/P_abs على الأساس الامتصاصي (Agabriel 2007)
  mineralsAbsorbable: {
    calciumAbsorbable: number
    phosphorusAbsorbable: number
  }

  // سعة متوقعة كغ مادة جافة/يوم (NRC) — للمحسّن/الفجوات/العرض
  intakeCapacity: number
  // سعة إشغال UEL/يوم (INRA 2018) — للتحقق من العليقة وحاسبة F+C1+C2
  // سعة الكغ الفعلية = intakeCapacityUEL ÷ قيمة إشغال العليقة
  intakeCapacityUEL: number
  // ماء شرب حر تقديري (لتر/يوم، Murphy 1983) — انظر cow-needs
  waterLiters: number
  // true إن كان correctionE تقديرًا (خشن نموذجي من المكتبة)
  // لا قيمة علف خشن فعلي — للعرض الصريح في بطاقة الاحتياجات
  correctionEEstimated: boolean
  // true إن غابت الحرارة الصغرى عن أي بقرة فحُسب ماؤها على
  // افتراض 15°م المرجعي — يُوسم في بطاقة الماء صراحة حتى
  // لا يُقرأ الرقم كحقيقة مطلقة في صيف حار (Rana-X4)
  waterTemperatureAssumed: boolean
} {
  const energy: NutritionNeeds = {
    maintenance: 0,
    production: 0,
    pregnancy: 0,
    growth: 0,
    correctionE: 0,
    baseTotal: 0,
    mobilisation: 0,
    weightChangeAdjustment: 0,
    growthGainMerged: false,
    total: 0,
  }

  const protein: NutritionNeeds = {
    maintenance: 0,
    production: 0,
    pregnancy: 0,
    growth: 0,
    total: 0,
  }

  const minerals = {
    calcium: 0,
    phosphorus: 0,
    magnesium: 0,
  }

  const mineralsAbsorbable = {
    calciumAbsorbable: 0,
    phosphorusAbsorbable: 0,
  }

  let intakeCapacity = 0
  let intakeCapacityUEL = 0
  let waterLiters = 0
  let waterTemperatureAssumed = false

  const safeCows = Array.isArray(cows) ? cows.filter(Boolean) : []

  // تقدير E عند غياب قيم خشن فعلية (انظر أعلاه)
  const correctionEEstimated = energyOptions === undefined
  const effectiveEnergyOptions: EnergyNeedsOptions =
    energyOptions ?? {
      forageFillValue:
        INRA_STANDARDS.CORRECTION_E.ESTIMATED_FORAGE_VEF,
      forageUfl:
        INRA_STANDARDS.CORRECTION_E.ESTIMATED_FORAGE_UFL,
    }

  if (safeCows.length === 0) {
    return {
      energy,
      protein,
      minerals,
      mineralsAbsorbable,
      intakeCapacity,
      intakeCapacityUEL,
      waterLiters,
      correctionEEstimated,
      waterTemperatureAssumed,
    }
  }

  safeCows.forEach((cow) => {
    const cowEnergy =
      calculateEnergyNeeds(
        cow,
        effectiveEnergyOptions
      )

    const cowProtein =
      calculateProteinNeeds(
        cow
      )

    const cowMinerals =
      calculateMineralNeeds(
        cow
      )

    energy.maintenance +=
      getSafeNonNegativeNumber(
        cowEnergy.maintenance
      )

    energy.production +=
      getSafeNonNegativeNumber(
        cowEnergy.production
      )

    energy.pregnancy +=
      getSafeNonNegativeNumber(
        cowEnergy.pregnancy
      )

    energy.growth +=
      getSafeNonNegativeNumber(
        cowEnergy.growth
      )

    energy.correctionE =
      (energy.correctionE ?? 0) +
      getSafeNonNegativeNumber(
        cowEnergy.correctionE
      )
    energy.baseTotal =
      (energy.baseTotal ?? 0) +
      getSafeNonNegativeNumber(cowEnergy.baseTotal)
    if (cowEnergy.correctionENote) {
      energy.correctionENote = cowEnergy.correctionENote
    }

    energy.mobilisation =
      (energy.mobilisation ?? 0) +
      getSafeNonNegativeNumber(
        cowEnergy.mobilisation
      )

    energy.weightChangeAdjustment =
      (energy.weightChangeAdjustment ?? 0) +
      getSafeNonNegativeNumber(
        cowEnergy.weightChangeAdjustment
      )

    energy.growthGainMerged =
      Boolean(energy.growthGainMerged) ||
      Boolean(cowEnergy.growthGainMerged)

    energy.total +=
      getSafeNonNegativeNumber(
        cowEnergy.total
      )

    protein.maintenance +=
      getSafeNonNegativeNumber(
        cowProtein.maintenance
      )

    protein.production +=
      getSafeNonNegativeNumber(
        cowProtein.production
      )

    protein.pregnancy +=
      getSafeNonNegativeNumber(
        cowProtein.pregnancy
      )

    protein.growth +=
      getSafeNonNegativeNumber(
        cowProtein.growth
      )

    protein.total +=
      getSafeNonNegativeNumber(
        cowProtein.total
      )

    minerals.calcium +=
      getSafeNonNegativeNumber(
        cowMinerals.calcium
      )

    minerals.phosphorus +=
      getSafeNonNegativeNumber(
        cowMinerals.phosphorus
      )

    minerals.magnesium +=
      getSafeNonNegativeNumber(
        cowMinerals.magnesium
      )

    const cowAbsorbable =
      calculateAbsorbableMineralNeeds(cow)

    mineralsAbsorbable.calciumAbsorbable +=
      getSafeNonNegativeNumber(
        cowAbsorbable.calciumAbsorbable
      )

    mineralsAbsorbable.phosphorusAbsorbable +=
      getSafeNonNegativeNumber(
        cowAbsorbable.phosphorusAbsorbable
      )

    intakeCapacity +=
      getSafeNonNegativeNumber(
        calculateIntakeCapacity(
          cow
        )
      )

    intakeCapacityUEL +=
      getSafeNonNegativeNumber(
        calculateIntakeCapacityUEL(
          cow,
          dietPdiPerUfl,
          energyOptions?.farmGestationDays
        )
      )

    if (
      cow.minTemperatureC === undefined ||
      !Number.isFinite(cow.minTemperatureC)
    ) {
      waterTemperatureAssumed = true
    }
    waterLiters +=
      getSafeNonNegativeNumber(
        calculateWaterNeeds(cow)
      )
  })

  return {
    energy,
    protein,
    minerals,
    mineralsAbsorbable,
    intakeCapacity,
    intakeCapacityUEL,
    waterLiters,
    correctionEEstimated,
    waterTemperatureAssumed,
  }
}
