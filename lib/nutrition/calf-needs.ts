import type { Calf } from "@/types"

import { CALF_MINERAL_MODEL, CALF_STANDARDS, DEFAULT_CALF_SETTINGS } from "@/data/nutrition"

import { getSafeNonNegativeNumber } from "./numeric"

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
// احتياجات معادن العجل — نموذج عاملي مصحح
// الاحتياج الغذائي (g/day) =
//   (احتياج ممتص للصيانة + احتياج ممتص للنمو) / معامل الامتصاص AC
// النموذج موحّد لمفتاحي INRA2018/NRC2001 (انظر CALF_MINERAL_MODEL
// في data/nutrition/calf-standards.ts للمصادر: NRC 2001، NASEM 2021،
// AFRC 1991، J Dairy Sci 2019). لا حالة سرسوب خاصة، فلا انقطاع
// بين عمر 3 و4 أيام. maintenance/growth المرجعان هنا على الأساس
// الغذائي نفسه (بعد القسمة على AC) حتى يبقى مجموعهما = total.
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

  // DMI (kg DM/day) من عامل المادة الجافة الحالي حسب المفتاح المختار
  const dryMatterIntake =
    calculateCalfIntakeCapacity(calf)

  const model = CALF_MINERAL_MODEL

  const emptyBodyWeight =
    model.EMPTY_BODY_WEIGHT_FACTOR *
    currentWeight

  const emptyBodyGain =
    model.EMPTY_BODY_GAIN_FACTOR *
    targetDailyGain

  // --- الكالسيوم ---
  // صيانة ممتصة 0.0154×BW؛ نمو ممتص 14.402×EBW^-0.139×EBG؛ AC=0.70
  const calciumMaintenance =
    (model.CALCIUM
      .MAINTENANCE_ABSORBED_PER_KG_BW *
      currentWeight) /
    model.CALCIUM.ABSORPTION_COEFFICIENT

  const calciumGrowth =
    (model.CALCIUM.GROWTH_COEFFICIENT *
      Math.pow(
        emptyBodyWeight,
        model.CALCIUM.GROWTH_EBW_EXPONENT
      ) *
      emptyBodyGain) /
    model.CALCIUM.ABSORPTION_COEFFICIENT

  // --- الفوسفور ---
  // صيانة ممتصة 1.0×DMI + 0.0006×BW؛
  // نمو ممتص (1.2 + 4.635×MW^0.22×BW^-0.22)×ADG ‏(MW=680)؛ AC=0.72
  const phosphorusMaintenance =
    (model.PHOSPHORUS
      .MAINTENANCE_ABSORBED_PER_KG_DMI *
      dryMatterIntake +
      model.PHOSPHORUS
        .MAINTENANCE_ABSORBED_PER_KG_BW *
        currentWeight) /
    model.PHOSPHORUS.ABSORPTION_COEFFICIENT

  const phosphorusGrowth =
    ((model.PHOSPHORUS.GROWTH_BASE +
      model.PHOSPHORUS.GROWTH_COEFFICIENT *
        Math.pow(
          model.PHOSPHORUS.MATURE_WEIGHT_KG,
          model.PHOSPHORUS
            .GROWTH_WEIGHT_EXPONENT
        ) *
        Math.pow(
          currentWeight,
          -model.PHOSPHORUS
            .GROWTH_WEIGHT_EXPONENT
        )) *
      targetDailyGain) /
    model.PHOSPHORUS.ABSORPTION_COEFFICIENT

  // --- المغنيسيوم ---
  // صيانة ممتصة 0.0007×BW + 0.3×DMI؛
  // نمو ممتص 0.603×EBW^-0.036×EBG؛ AC=0.30
  const magnesiumMaintenance =
    (model.MAGNESIUM
      .MAINTENANCE_ABSORBED_PER_KG_BW *
      currentWeight +
      model.MAGNESIUM
        .MAINTENANCE_ABSORBED_PER_KG_DMI *
        dryMatterIntake) /
    model.MAGNESIUM.ABSORPTION_COEFFICIENT

  const magnesiumGrowth =
    (model.MAGNESIUM.GROWTH_COEFFICIENT *
      Math.pow(
        emptyBodyWeight,
        model.MAGNESIUM.GROWTH_EBW_EXPONENT
      ) *
      emptyBodyGain) /
    model.MAGNESIUM.ABSORPTION_COEFFICIENT

  return {
    maintenance: {
      calcium: calciumMaintenance,
      phosphorus: phosphorusMaintenance,
      magnesium: magnesiumMaintenance,
    },

    growth: {
      calcium: calciumGrowth,
      phosphorus: phosphorusGrowth,
      magnesium: magnesiumGrowth,
    },

    total: {
      calcium:
        calciumMaintenance +
        calciumGrowth,

      phosphorus:
        phosphorusMaintenance +
        phosphorusGrowth,

      magnesium:
        magnesiumMaintenance +
        magnesiumGrowth,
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
