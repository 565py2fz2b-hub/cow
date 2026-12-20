import type { Cow, NutritionNeeds } from "@/types"

import { getSafeNonNegativeNumber } from "./numeric"
import { calculateEnergyNeeds, calculateProteinNeeds, calculateMineralNeeds, calculateIntakeCapacity, calculateIntakeCapacityUEL } from "./cow-needs"

// ==========================================
// تجميع احتياجات المجموعة
// ==========================================

export function getAggregateNeeds(
  cows: Cow[],
  // نسبة PDI/UFL في العليقة (غ/UFL) لمؤشر Ind_PDI في CI 2018؛
  // غيابها يعني Ind_PDI=1 (نسبة ≈100)
  dietPdiPerUfl?: number
): {
  energy: NutritionNeeds
  protein: NutritionNeeds

  minerals: {
    calcium: number
    phosphorus: number
    magnesium: number
  }

  // سعة متوقعة كغ مادة جافة/يوم (NRC) — للمحسّن/الفجوات/العرض
  intakeCapacity: number
  // سعة إشغال UEL/يوم (INRA 2018) — للتحقق من العليقة وحاسبة F+C1+C2
  // سعة الكغ الفعلية = intakeCapacityUEL ÷ قيمة إشغال العليقة
  intakeCapacityUEL: number
} {
  const energy: NutritionNeeds = {
    maintenance: 0,
    production: 0,
    pregnancy: 0,
    growth: 0,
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

  let intakeCapacity = 0
  let intakeCapacityUEL = 0

  const safeCows = Array.isArray(cows) ? cows.filter(Boolean) : []
  if (safeCows.length === 0) {
    return {
      energy,
      protein,
      minerals,
      intakeCapacity,
      intakeCapacityUEL,
    }
  }

  safeCows.forEach((cow) => {
    const cowEnergy =
      calculateEnergyNeeds(
        cow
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
          dietPdiPerUfl
        )
      )
  })

  return {
    energy,
    protein,
    minerals,
    intakeCapacity,
    intakeCapacityUEL,
  }
}
