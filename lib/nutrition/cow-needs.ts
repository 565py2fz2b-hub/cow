import type { Cow, NutritionNeeds } from "@/types"

import { INRA_STANDARDS } from "@/data/nutrition"

import { getSafeNumber, getSafeNonNegativeNumber, clampNumber } from "./numeric"
import { calculateCowAgeInMonths } from "./dates"
import { isHeiferAnimal, isDryCowAnimal, isLactatingCowAnimal, isCloseUpAnimal, getEffectiveDaysPregnant } from "./animal-classification"

const DEFAULT_BODY_CONDITION_SCORE =
  3

const MIN_BODY_CONDITION_SCORE =
  1

const MAX_BODY_CONDITION_SCORE =
  5

const DRY_COW_INTAKE_FACTOR =
  0.02

const DRY_COW_MAX_DMI =
  16


export function getSafeWeight(
  cow: Cow
): number {
  return getSafeNonNegativeNumber(
    cow.weight
  )
}

export function getSafeMilkProduction(
  cow: Cow
): number {
  return getSafeNonNegativeNumber(
    cow.dailyMilkProduction
  )
}

export function getSafeBodyConditionScore(
  cow: Cow
): number {
  return clampNumber(
    getSafeNumber(
      cow.bodyConditionScore,
      DEFAULT_BODY_CONDITION_SCORE
    ),
    MIN_BODY_CONDITION_SCORE,
    MAX_BODY_CONDITION_SCORE
  )
}
// ==========================================
// الزيادة اليومية المستهدفة للعجلة
// ==========================================

export function getHeiferTargetDailyGain(
  cow: Cow
): number {
  const enteredDailyGain =
    getSafeNonNegativeNumber(
      cow.targetDailyGain
    )

  if (
    enteredDailyGain > 0
  ) {
    return enteredDailyGain
  }

  const ageInMonths =
    calculateCowAgeInMonths(
      cow.birthDate
    ) ?? 0

  if (ageInMonths < 6) {
    return getSafeNonNegativeNumber(
      INRA_STANDARDS
        .ENERGY_GROWTH
        .TARGET_DAILY_GAIN[
          "0-6"
        ]
    )
  }

  if (
    ageInMonths < 12
  ) {
    return getSafeNonNegativeNumber(
      INRA_STANDARDS
        .ENERGY_GROWTH
        .TARGET_DAILY_GAIN[
          "6-12"
        ]
    )
  }

  return getSafeNonNegativeNumber(
    INRA_STANDARDS
      .ENERGY_GROWTH
      .TARGET_DAILY_GAIN[
        "12-24"
      ]
  )
}
// ==========================================
// احتياجات الطاقة UFL/يوم
// ==========================================

export function calculateEnergyNeeds(
  cow: Cow
): NutritionNeeds {
  const isHeifer =
    isHeiferAnimal(cow)

  const isDryCow =
    isDryCowAnimal(cow)

  const isLactating =
    isLactatingCowAnimal(cow)

  const isCloseUp =
    isCloseUpAnimal(cow)

  const weight =
    getSafeWeight(cow)

  const effectiveDaysPregnant =
    getEffectiveDaysPregnant(
      cow
    )

  let maintenance =
    0.071 *
    Math.pow(
      weight,
      0.75
    )

  let growthAllowance = 1.0
  if (cow.lactationNumber === 1) {
    growthAllowance = 1.10
  } else if (cow.lactationNumber === 2) {
    growthAllowance = 1.05
  }
  maintenance *= growthAllowance

  let production = 0

  if (
    isLactating &&
    !isHeifer &&
    !isDryCow
  ) {
    const milkProduction =
      getSafeMilkProduction(
        cow
      )

    const milkFat =
      getSafeNonNegativeNumber(
        cow.milkFat,
        4
      )

    const fatCorrection =
      (milkFat - 4) *
      getSafeNonNegativeNumber(
        INRA_STANDARDS
          .ENERGY_PRODUCTION
          .FAT_CORRECTION
      )

    const correctedMilk =
      milkProduction *
      (
        1 +
        fatCorrection
      )

    production =
      correctedMilk *
      getSafeNonNegativeNumber(
        INRA_STANDARDS
          .ENERGY_PRODUCTION
          .PER_KG_MILK
      )
  }

  let pregnancy = 0

  if (effectiveDaysPregnant !== undefined) {
    if (effectiveDaysPregnant > 250) {
      pregnancy = 2.6
    } else if (effectiveDaysPregnant > 220) {
      pregnancy = 1.6
    } else if (effectiveDaysPregnant > 190) {
      pregnancy = 0.9
    }
  }

  /*
   * في مرحلة التحضير للولادة نحافظ على
   * احتياج الحمل المسجل في المعايير.
   * لا تتم إضافة معامل اصطناعي جديد حتى
   * لا تُضاعف الاحتياجات بلا مرجع.
   */
  if (
    isCloseUp &&
    pregnancy <= 0
  ) {
    pregnancy =
      2.6
  }

  const growth =
    isHeifer
      ? getSafeNonNegativeNumber(
          INRA_STANDARDS
            .ENERGY_GROWTH
            .PER_KG_GAIN
        ) *
        getHeiferTargetDailyGain(
          cow
        )
      : 0

  const total =
    maintenance +
    production +
    pregnancy +
    growth

  return {
    maintenance,
    production,
    pregnancy,
    growth,
    total,
  }
}

// ==========================================
// احتياجات البروتين PDI غرام/يوم
// ==========================================

export function calculateProteinNeeds(
  cow: Cow
): NutritionNeeds {
  const isHeifer =
    isHeiferAnimal(cow)

  const isDryCow =
    isDryCowAnimal(cow)

  const isLactating =
    isLactatingCowAnimal(cow)

  const isCloseUp =
    isCloseUpAnimal(cow)

  const weight =
    getSafeWeight(cow)

  const effectiveDaysPregnant =
    getEffectiveDaysPregnant(
      cow
    )

  let growthAllowance = 1.0
  if (cow.lactationNumber === 1) {
    growthAllowance = 1.10
  } else if (cow.lactationNumber === 2) {
    growthAllowance = 1.05
  }

  const maintenanceFactor =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .PROTEIN_MAINTENANCE
        .FACTOR
    )

  const maintenanceExponent =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .PROTEIN_MAINTENANCE
        .EXPONENT
    )

  let maintenance =
    weight > 0
      ? maintenanceFactor *
        Math.pow(
          weight,
          maintenanceExponent
        )
      : 0

  maintenance *= growthAllowance

  const proteinCorrection =
    (getSafeNumber(cow.milkProtein, 3.2) - 3.2) *
    10

  const production =
    isLactating &&
    !isHeifer &&
    !isDryCow
      ? getSafeMilkProduction(
          cow
        ) *
        (
          getSafeNonNegativeNumber(
            INRA_STANDARDS
              .PROTEIN_PRODUCTION
              .PER_KG_MILK
          ) +
          proteinCorrection
        )
      : 0

  let pregnancy = 0

  if (effectiveDaysPregnant !== undefined) {
    if (effectiveDaysPregnant > 250) {
      pregnancy = 250
    } else if (effectiveDaysPregnant > 220) {
      pregnancy = 150
    } else if (effectiveDaysPregnant > 190) {
      pregnancy = 90
    }
  }

  if (
    isCloseUp &&
    pregnancy <= 0
  ) {
    pregnancy =
      250
  }

  const growth =
    isHeifer
      ? getSafeNonNegativeNumber(
          INRA_STANDARDS
            .PROTEIN_GROWTH
            .PER_KG_GAIN
        ) *
        getHeiferTargetDailyGain(
          cow
        )
      : 0

  const total =
    maintenance +
    production +
    pregnancy +
    growth

  return {
    maintenance,
    production,
    pregnancy,
    growth,
    total,
  }
}
// ==========================================
// سعة استهلاك المادة الجافة
// ==========================================

export function calculateIntakeCapacity(
  cow: Cow
): number {
  const standard =
    INRA_STANDARDS
      .INTAKE_CAPACITY

  const weight =
    getSafeWeight(cow)

  if (weight <= 0) {
    return 0
  }

  const minimumDMI =
    getSafeNonNegativeNumber(
      standard.MIN_DMI
    )

  const maximumDMI =
    Math.max(
      minimumDMI,
      getSafeNonNegativeNumber(
        standard.MAX_DMI,
        minimumDMI
      )
    )

  const bodyConditionScore =
    getSafeBodyConditionScore(
      cow
    )

  const bodyConditionFactor =
    getSafeNumber(
      standard.BCS_FACTOR
    )

  // ========================================
  // 1. العجلات
  // تشمل العجلة العشار والمقربة
  // دون تصنيفها كبقرة جافة
  // ========================================

  if (isHeiferAnimal(cow)) {
    const heiferFactor =
      getSafeNonNegativeNumber(
        standard.HEIFER_FACTOR
      )

    const baseHeiferIntake =
      weight *
      heiferFactor

    /*
     * لا نضيف معاملًا غذائيًا اصطناعيًا
     * للعجلة المقربة من الولادة.
     * تبقى سعة الاستهلاك مبنية على الوزن
     * إلى أن تتوفر قيمة مرجعية مستقلة.
     */
    return clampNumber(
      baseHeiferIntake,
      0,
      maximumDMI
    )
  }

  // ========================================
  // 2. الأبقار الجافة
  // ========================================

  if (isDryCowAnimal(cow)) {
    const bodyConditionCorrection =
      (
        DEFAULT_BODY_CONDITION_SCORE -
        bodyConditionScore
      ) *
      bodyConditionFactor

    const calculatedIntake =
      weight *
        DRY_COW_INTAKE_FACTOR +
      bodyConditionCorrection

    return clampNumber(
      calculatedIntake,
      minimumDMI,
      Math.min(
        DRY_COW_MAX_DMI,
        maximumDMI
      )
    )
  }

  // ========================================
  // 3. الأبقار الحلوب
  // ========================================

  const milkProduction =
    getSafeMilkProduction(cow)

  const daysInMilk =
    getSafeNonNegativeNumber(
      cow.daysInMilk
    )

  const bodyConditionCorrection =
    (
      DEFAULT_BODY_CONDITION_SCORE -
      bodyConditionScore
    ) *
    bodyConditionFactor

  const bodyWeightContribution =
    weight *
    getSafeNonNegativeNumber(
      standard.BODY_WEIGHT_FACTOR
    )

  const milkContribution =
    milkProduction *
    getSafeNonNegativeNumber(
      standard.MILK_FACTOR
    )

  const rawDryMatterIntake =
    bodyWeightContribution +
    milkContribution +
    bodyConditionCorrection

  const earlyLactationPenalty =
    Math.max(
      0,
      60 - daysInMilk
    ) *
    getSafeNonNegativeNumber(
      standard.DIM_PENALTY
    )

  const safePenalty =
    clampNumber(
      earlyLactationPenalty,
      0,
      0.95
    )

  const correctedDryMatterIntake =
    rawDryMatterIntake *
    (
      1 -
      safePenalty
    )

  return clampNumber(
    correctedDryMatterIntake,
    minimumDMI,
    maximumDMI
  )
}

// ==========================================
// احتياجات المعادن
// ==========================================

export function calculateMineralNeeds(
  cow: Cow
): {
  calcium: number
  phosphorus: number
  magnesium: number
} {
  const isHeifer =
    isHeiferAnimal(cow)

  const isDryCow =
    isDryCowAnimal(cow)

  const weight =
    getSafeWeight(cow)

  if (weight <= 0) {
    return {
      calcium: 0,
      phosphorus: 0,
      magnesium: 0,
    }
  }

  // ========================================
  // احتياجات العجلات
  // ========================================

  if (isHeifer) {
    const calcium =
      getSafeNonNegativeNumber(
        INRA_STANDARDS
          .MINERALS.CALCIUM
          .GROWTH
      ) *
      weight

    const phosphorus =
      getSafeNonNegativeNumber(
        INRA_STANDARDS
          .MINERALS.PHOSPHORUS
          .GROWTH
      ) *
      weight

    const magnesium =
      getSafeNonNegativeNumber(
        INRA_STANDARDS
          .MINERALS.MAGNESIUM
          .GROWTH
      ) *
      weight

    return {
      calcium,
      phosphorus,
      magnesium,
    }
  }

  // ========================================
  // احتياجات الأبقار الحلوب والجافة
  // ========================================

  const milkProduction =
    isDryCow
      ? 0
      : getSafeMilkProduction(
          cow
        )

  const calciumMaintenance =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .MINERALS.CALCIUM
        .MAINTENANCE
    ) *
    weight

  const calciumProduction =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .MINERALS.CALCIUM
        .PRODUCTION
    ) *
    milkProduction

  const phosphorusMaintenance =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .MINERALS.PHOSPHORUS
        .MAINTENANCE
    ) *
    weight

  const phosphorusProduction =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .MINERALS.PHOSPHORUS
        .PRODUCTION
    ) *
    milkProduction

  const magnesiumMinimum =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .MINERALS.MAGNESIUM
        .MIN
    )

  const magnesiumProduction =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .MINERALS.MAGNESIUM
        .PRODUCTION
    ) *
    milkProduction

  return {
    calcium:
      calciumMaintenance +
      calciumProduction,

    phosphorus:
      phosphorusMaintenance +
      phosphorusProduction,

    magnesium:
      magnesiumMinimum +
      magnesiumProduction,
  }
}
