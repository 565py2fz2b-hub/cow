import type { Calf } from "@/types"

import { CALF_STANDARDS, DEFAULT_CALF_SETTINGS } from "@/data/nutrition"

import { getSafeNonNegativeNumber } from "./numeric"
import { calculateCalfAgeInDays, parseLocalDate } from "./dates"

function getCalfStandard(calf: Calf): (typeof CALF_STANDARDS)[keyof typeof CALF_STANDARDS] {
  // معيار غير معروف من بيانات قديمة/تالفة لا يجب أن يُسقط الحساب
  return (
    CALF_STANDARDS[calf.nutritionStandard] ??
    CALF_STANDARDS.INRA2018
  )
}

// ==========================================
// الزيادة اليومية المستهدفة حسب العمر
// ==========================================

export function getTargetDailyGainByAge(
  ageInDays: number
): number {
  const safeAge =
    getSafeNonNegativeNumber(
      ageInDays
    )

  for (
    const setting of
    DEFAULT_CALF_SETTINGS
      .TARGET_ADG_BY_AGE
  ) {
    if (
      safeAge <=
      setting.maxAgeDays
    ) {
      return getSafeNonNegativeNumber(
        setting.target
      )
    }
  }

  return 0.3
}

// ==========================================
// الوزن المستهدف حسب السلالة
// ==========================================

export function getTargetWeightByBreed(
  breed: string
): number {
  const targetWeights =
    DEFAULT_CALF_SETTINGS
      .TARGET_WEIGHT_365D

  const selectedTarget =
    targetWeights[
      breed as keyof typeof targetWeights
    ]

  if (
    typeof selectedTarget ===
      "number" &&
    Number.isFinite(
      selectedTarget
    ) &&
    selectedTarget > 0
  ) {
    return selectedTarget
  }

  const breedFactors =
    CALF_STANDARDS
      .INRA2018
      .BREED_FACTORS as Record<
        string,
        number
      >

  const breedFactor =
    getSafeNonNegativeNumber(
      breedFactors[
        breed
      ],
      1
    )

  const holsteinTarget =
    getSafeNonNegativeNumber(
      targetWeights.Holstein
    )

  return (
    holsteinTarget *
    Math.max(
      breedFactor,
      0.1
    )
  )
}

// ==========================================
// احتياجات طاقة العجل
// ==========================================

export function calculateCalfEnergyNeeds(
  calf: Calf
): {
  maintenance: number
  growth: number
  total: number
} {
  const standard =
    getCalfStandard(calf)

  const currentWeight =
    getSafeNonNegativeNumber(
      calf.currentWeight
    )

  const targetDailyGain =
    getSafeNonNegativeNumber(
      calf.targetDailyGain
    )

  if (currentWeight <= 0) {
    return {
      maintenance: 0,
      growth: 0,
      total: 0,
    }
  }

  const metabolicWeight =
    Math.pow(
      currentWeight,
      0.75
    )

  const maintenance =
    getSafeNonNegativeNumber(
      standard.ENERGY
        .MAINTENANCE_BASE
    ) *
    metabolicWeight

  const growth =
    getSafeNonNegativeNumber(
      standard.ENERGY
        .GROWTH_FACTOR
    ) *
    targetDailyGain

  return {
    maintenance,
    growth,

    total:
      maintenance +
      growth,
  }
}

// ==========================================
// احتياجات بروتين العجل
// ==========================================

export function calculateCalfProteinNeeds(
  calf: Calf
): {
  maintenance: number
  growth: number
  total: number
} {
  const standard =
    getCalfStandard(calf)

  const currentWeight =
    getSafeNonNegativeNumber(
      calf.currentWeight
    )

  const targetDailyGain =
    getSafeNonNegativeNumber(
      calf.targetDailyGain
    )

  if (currentWeight <= 0) {
    return {
      maintenance: 0,
      growth: 0,
      total: 0,
    }
  }

  const metabolicWeight =
    Math.pow(
      currentWeight,
      0.75
    )

  const maintenance =
    getSafeNonNegativeNumber(
      standard.PROTEIN
        .MAINTENANCE_FACTOR
    ) *
    metabolicWeight

  const growth =
    getSafeNonNegativeNumber(
      standard.PROTEIN
        .GROWTH_FACTOR
    ) *
    targetDailyGain

  return {
    maintenance,
    growth,

    total:
      maintenance +
      growth,
  }
}

// ==========================================
// احتياجات معادن العجل
// ==========================================

export function calculateCalfMineralNeeds(
  calf: Calf
): {
  maintenance: {
    calcium: number
    phosphorus: number
    magnesium: number
  }

  growth: {
    calcium: number
    phosphorus: number
    magnesium: number
  }

  total: {
    calcium: number
    phosphorus: number
    magnesium: number
  }
} {
  const standard =
    getCalfStandard(calf)

  const currentWeight =
    getSafeNonNegativeNumber(
      calf.currentWeight
    )

  if (currentWeight <= 0) {
    const zero = { calcium: 0, phosphorus: 0, magnesium: 0 }
    return { maintenance: zero, growth: zero, total: zero }
  }

  const targetDailyGain =
    getSafeNonNegativeNumber(
      calf.targetDailyGain
    )

  const metabolicWeight =
    currentWeight > 0
      ? Math.pow(
          currentWeight,
          0.75
        )
      : 0

  const ageInDays =
    calculateCalfAgeInDays(
      calf.birthDate
    )

  const isColostrumPeriod =
    currentWeight > 0 &&
    parseLocalDate(calf.birthDate) !== null &&
    ageInDays <= 3

  const maintenanceCalcium =
    isColostrumPeriod
      ? getSafeNonNegativeNumber(
          standard.MINERALS
            .CALCIUM
            .COLOSTRUM_DAYS
        )
      : getSafeNonNegativeNumber(
          standard.MINERALS
            .CALCIUM
            .MAINTENANCE
        ) *
        metabolicWeight

  const growthCalcium =
    isColostrumPeriod
      ? 0
      : getSafeNonNegativeNumber(
          standard.MINERALS
            .CALCIUM
            .GROWTH
        ) *
        targetDailyGain

  const maintenancePhosphorus =
    getSafeNonNegativeNumber(
      standard.MINERALS
        .PHOSPHORUS
        .MAINTENANCE
    ) *
    metabolicWeight

  const growthPhosphorus =
    getSafeNonNegativeNumber(
      standard.MINERALS
        .PHOSPHORUS
        .GROWTH
    ) *
    targetDailyGain

  const maintenanceMagnesium =
    currentWeight > 0
      ? getSafeNonNegativeNumber(
          standard.MINERALS
            .MAGNESIUM
            .BASE
        )
      : 0

  const growthMagnesium =
    getSafeNonNegativeNumber(
      standard.MINERALS
        .MAGNESIUM
        .GROWTH
    ) *
    targetDailyGain

  return {
    maintenance: {
      calcium:
        maintenanceCalcium,

      phosphorus:
        maintenancePhosphorus,

      magnesium:
        maintenanceMagnesium,
    },

    growth: {
      calcium:
        growthCalcium,

      phosphorus:
        growthPhosphorus,

      magnesium:
        growthMagnesium,
    },

    total: {
      calcium:
        maintenanceCalcium +
        growthCalcium,

      phosphorus:
        maintenancePhosphorus +
        growthPhosphorus,

      magnesium:
        maintenanceMagnesium +
        growthMagnesium,
    },
  }
}

// ==========================================
// سعة استهلاك العجل
// ==========================================

export function calculateCalfIntakeCapacity(
  calf: Calf
): number {
  const standard =
    getCalfStandard(calf)

  const currentWeight =
    getSafeNonNegativeNumber(
      calf.currentWeight
    )

  if (currentWeight <= 0) {
    return 0
  }

  const dryMatterFactor =
    getSafeNonNegativeNumber(
      standard.INTAKE
        .DM_FACTOR
    )

  const estimatedIntake =
    currentWeight *
    dryMatterFactor

  if (
    !Number.isFinite(
      estimatedIntake
    )
  ) {
    return 0
  }

  return Math.max(
    estimatedIntake,
    0.1
  )
}
