import type {
  Cow,
  FeedIngredient,
  RationComponent,
  Calf,
  CalfGrowthAnalysis,
  NutritionStandard,
} from "@/types"

import {
  CALF_STANDARDS,
  DEFAULT_CALF_SETTINGS,
  INRA_STANDARDS,
  BREED_FACTORS,
} from "@/data/nutrition"

import { getSafeNumber, getSafeNonNegativeNumber, clampNumber } from "./numeric"
import { parseLocalDate, getTodayAtMidnight, calculateCowAgeInMonths, calculateCalfAgeInDays, DAYS_IN_MILLISECOND } from "./dates"
import { isHeiferAnimal, isDryCowAnimal, isLactatingCowAnimal, isPregnantAnimal, getEffectiveDaysPregnant, isCloseUpAnimal, getAnimalStageLabel } from "./animal-classification"
import { getSafeBodyConditionScore } from "./cow-needs"





// ==========================================
// العمر بالأشهر
// ==========================================


// ==========================================
// الأيام المتبقية حتى الولادة
// ==========================================




// ==========================================
// تجميع احتياجات المجموعة
// ==========================================





// ==========================================
// كفاءة التغذية
// ==========================================

export function calculateFeedEfficiency(
  milkProduction: number,
  dryMatterIntake: number
): number {
  const safeMilkProduction =
    getSafeNonNegativeNumber(
      milkProduction
    )

  const safeDryMatterIntake =
    getSafeNonNegativeNumber(
      dryMatterIntake
    )

  if (
    safeDryMatterIntake <= 0
  ) {
    return 0
  }

  return (
    safeMilkProduction /
    safeDryMatterIntake
  )
}

// ==========================================
// توقع إنتاج الحليب
// ==========================================

export function predictMilkProduction(
  cow: Cow,
  rationQuality: number
): number {
  if (
    !isLactatingCowAnimal(
      cow
    )
  ) {
    return 0
  }

  const daysInMilk =
    Math.max(
      1,
      getSafeNonNegativeNumber(
        cow.daysInMilk,
        1
      )
    )

  const curveCoefficientA =
    15

  const curveCoefficientB =
    0.2

  const curveCoefficientC =
    0.004

  const woodCurve =
    curveCoefficientA *
    Math.pow(
      daysInMilk,
      curveCoefficientB
    ) *
    Math.exp(
      -curveCoefficientC *
        daysInMilk
    )

  const breedFactor =
    getSafeNonNegativeNumber(
      BREED_FACTORS[
        cow.breed as keyof typeof BREED_FACTORS
      ]?.milkPotential,
      1
    )

  const bodyConditionScore =
    getSafeBodyConditionScore(
      cow
    )

  const bodyConditionCorrection =
    Math.max(
      0,
      1 -
        Math.abs(
          bodyConditionScore -
            2.75
        ) *
          0.1
    )

  const safeRationQuality =
    clampNumber(
      getSafeNonNegativeNumber(
        rationQuality
      ),
      0,
      100
    )

  const rationCorrection =
    safeRationQuality /
    100

  const lactationNumber =
    Math.max(
      1,
      getSafeNonNegativeNumber(
        cow.lactationNumber,
        1
      )
    )

  const lactationCorrection =
    Math.max(
      0,
      1 -
        (
          lactationNumber > 3
            ? 0.05 *
              (
                lactationNumber -
                3
              )
            : 0
        )
    )

  const prediction =
    woodCurve *
    breedFactor *
    bodyConditionCorrection *
    rationCorrection *
    lactationCorrection

  if (
    !Number.isFinite(
      prediction
    )
  ) {
    return 0
  }

  return Math.max(
    0,
    prediction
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
    CALF_STANDARDS[
      calf.nutritionStandard
    ]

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
    CALF_STANDARDS[
      calf.nutritionStandard
    ]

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
    CALF_STANDARDS[
      calf.nutritionStandard
    ]

  const currentWeight =
    getSafeNonNegativeNumber(
      calf.currentWeight
    )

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
    getSafeNonNegativeNumber(
      standard.MINERALS
        .MAGNESIUM
        .BASE
    )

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
    CALF_STANDARDS[
      calf.nutritionStandard
    ]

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

// ==========================================
// حساب الزيادة اليومية الحالية
// ==========================================

export function calculateCurrentADG(
  calf: Calf
): number {
  const validHistory =
    (
      calf.weightHistory ??
      []
    )
      .filter((record) => {
        const recordDate =
          parseLocalDate(
            record.date
          )

        return (
          recordDate !== null &&
          Number.isFinite(
            record.weight
          ) &&
          record.weight > 0
        )
      })
      .sort(
        (
          first,
          second
        ) => {
          const firstDate =
            parseLocalDate(
              first.date
            )

          const secondDate =
            parseLocalDate(
              second.date
            )

          if (
            !firstDate ||
            !secondDate
          ) {
            return 0
          }

          return (
            firstDate.getTime() -
            secondDate.getTime()
          )
        }
      )

  if (
    validHistory.length < 2
  ) {
    return 0
  }

  const firstRecord =
    validHistory[0]

  const lastRecord =
    validHistory[
      validHistory.length -
        1
    ]

  const firstDate =
    parseLocalDate(
      firstRecord.date
    )

  const lastDate =
    parseLocalDate(
      lastRecord.date
    )

  if (
    !firstDate ||
    !lastDate
  ) {
    return 0
  }

  const differenceInDays =
    (
      lastDate.getTime() -
      firstDate.getTime()
    ) /
    DAYS_IN_MILLISECOND

  if (
    differenceInDays <= 0
  ) {
    return 0
  }

  const weightDifference =
    lastRecord.weight -
    firstRecord.weight

  const averageDailyGain =
    weightDifference /
    differenceInDays

  return Number.isFinite(
    averageDailyGain
  )
    ? averageDailyGain
    : 0
}
// ==========================================
// تحليل نمو العجل
// ==========================================

export function analyzeCalfGrowth(
  calf: Calf
): CalfGrowthAnalysis {
  const ageInDays =
    calculateCalfAgeInDays(
      calf.birthDate
    )

  const energyNeeds =
    calculateCalfEnergyNeeds(
      calf
    )

  const proteinNeeds =
    calculateCalfProteinNeeds(
      calf
    )

  const mineralNeeds =
    calculateCalfMineralNeeds(
      calf
    )

  const intakeCapacity =
    calculateCalfIntakeCapacity(
      calf
    )

  const currentADG =
    calculateCurrentADG(
      calf
    )

  const targetADG =
    getSafeNonNegativeNumber(
      calf.targetDailyGain
    )

  const currentWeight =
    getSafeNonNegativeNumber(
      calf.currentWeight
    )

  const targetWeight =
    getSafeNonNegativeNumber(
      calf.targetWeight
    )

  const birthWeight =
    getSafeNonNegativeNumber(
      calf.birthWeight,
      40
    )

  const weightProgress =
    targetWeight > 0
      ? clampNumber(
          (
            currentWeight /
            targetWeight
          ) *
            100,
          0,
          100
        )
      : 0

  const expectedWeight =
    birthWeight +
    ageInDays *
      targetADG

  const alerts:
    CalfGrowthAnalysis["alerts"] =
    []

  const recommendations:
    string[] = []

  if (currentADG < 0) {
    alerts.push({
      type: "critical",
      category: "growth",

      message:
        `Perte de poids détectée: ${currentADG.toFixed(
          2
        )} kg/jour`,
    })

    recommendations.push(
      "Vérifier rapidement la santé et l'alimentation du veau"
    )
  } else if (
    currentADG > 0 &&
    targetADG > 0 &&
    currentADG <
      targetADG *
        0.8
  ) {
    alerts.push({
      type: "warning",
      category: "growth",

      message:
        `Taux de croissance faible: ${currentADG.toFixed(
          2
        )} kg/jour (objectif: ${targetADG.toFixed(
          2
        )} kg/jour)`,
    })

    recommendations.push(
      "Vérifier les apports énergétiques et protéiques"
    )
  }

  if (
    expectedWeight > 0 &&
    currentWeight <
      expectedWeight *
        0.95
  ) {
    alerts.push({
      type: "warning",
      category: "weight",

      message:
        `Poids inférieur à l'attendu: ${currentWeight.toFixed(
          1
        )} kg vs ${expectedWeight.toFixed(
          1
        )} kg attendu`,
    })

    recommendations.push(
      "Réévaluer l'alimentation et suivre le poids chaque semaine"
    )
  }

  const validWeightHistory =
    (
      calf.weightHistory ??
      []
    )
      .filter((record) => {
        const recordDate =
          parseLocalDate(
            record.date
          )

        return (
          recordDate !== null &&
          Number.isFinite(
            record.weight
          ) &&
          record.weight > 0
        )
      })
      .sort(
        (
          first,
          second
        ) => {
          const firstDate =
            parseLocalDate(
              first.date
            )

          const secondDate =
            parseLocalDate(
              second.date
            )

          if (
            !firstDate ||
            !secondDate
          ) {
            return 0
          }

          return (
            secondDate.getTime() -
            firstDate.getTime()
          )
        }
      )

  const lastRecord =
    validWeightHistory[0]

  const lastRecordDate =
    lastRecord
      ? parseLocalDate(
          lastRecord.date
        )
      : null

  const daysSinceLastRecord =
    lastRecordDate
      ? (
          getTodayAtMidnight().getTime() -
          lastRecordDate.getTime()
        ) /
        DAYS_IN_MILLISECOND
      : Infinity

  if (
    !lastRecord ||
    daysSinceLastRecord > 7
  ) {
    alerts.push({
      type: "info",
      category: "weight",

      message:
        "Pas de pesée récente enregistrée (> 7 jours)",
    })

    recommendations.push(
      "Enregistrer le poids actuel pour suivre la croissance"
    )
  }

  if (
    calf.healthStatus !==
    "healthy"
  ) {
    alerts.push({
      type:
        calf.healthStatus ===
        "critical"
          ? "critical"
          : "warning",

      category: "health",

      message:
        `État de santé: ${calf.healthStatus}`,
    })

    recommendations.push(
      "Effectuer un contrôle sanitaire et consulter un vétérinaire selon la situation"
    )
  }

  return {
    calf,
    ageInDays,
    currentADG,
    targetADG,
    weightProgress,

    maintenance: {
      energy:
        energyNeeds.maintenance,

      protein:
        proteinNeeds.maintenance,

      calcium:
        mineralNeeds
          .maintenance
          .calcium,

      phosphorus:
        mineralNeeds
          .maintenance
          .phosphorus,
    },

    growth: {
      energy:
        energyNeeds.growth,

      protein:
        proteinNeeds.growth,

      calcium:
        mineralNeeds
          .growth
          .calcium,

      phosphorus:
        mineralNeeds
          .growth
          .phosphorus,
    },

    totals: {
      energy:
        energyNeeds.total,

      protein:
        proteinNeeds.total,

      calcium:
        mineralNeeds
          .total
          .calcium,

      phosphorus:
        mineralNeeds
          .total
          .phosphorus,

      estimatedDMI:
        intakeCapacity,
    },

    alerts,

    recommendations:
      Array.from(
        new Set(
          recommendations
        )
      ),
  }
}

// ==========================================
// التحقق من بيانات العجل
// ==========================================

export function validateCalfData(
  calf: Calf
): string[] {
  const errors: string[] = []

  if (!calf.name?.trim()) {
    errors.push(
      "Le nom du veau est obligatoire"
    )
  }

  if (!calf.breed?.trim()) {
    errors.push(
      "La race est obligatoire"
    )
  }

  const birthDate =
    parseLocalDate(
      calf.birthDate
    )

  if (!calf.birthDate) {
    errors.push(
      "La date de naissance est obligatoire"
    )
  } else if (!birthDate) {
    errors.push(
      "La date de naissance est invalide"
    )
  } else if (
    birthDate >
    getTodayAtMidnight()
  ) {
    errors.push(
      "La date de naissance ne peut pas être dans le futur"
    )
  }

  if (
    !Number.isFinite(
      calf.birthWeight
    ) ||
    calf.birthWeight <= 0
  ) {
    errors.push(
      "Le poids de naissance doit être supérieur à 0"
    )
  }

  if (
    !Number.isFinite(
      calf.currentWeight
    ) ||
    calf.currentWeight <= 0
  ) {
    errors.push(
      "Le poids actuel doit être supérieur à 0"
    )
  }

  if (
    !Number.isFinite(
      calf.targetWeight
    ) ||
    calf.targetWeight <=
      calf.currentWeight
  ) {
    errors.push(
      "Le poids cible doit être supérieur au poids actuel"
    )
  }

  if (
    !Number.isFinite(
      calf.targetDailyGain
    ) ||
    calf.targetDailyGain <= 0
  ) {
    errors.push(
      "Le gain quotidien cible doit être supérieur à 0"
    )
  }

  if (
    calf.nutritionStandard !==
      "INRA2018" &&
    calf.nutritionStandard !==
      "NRC2001"
  ) {
    errors.push(
      "La méthode de référence est invalide"
    )
  }

  return Array.from(
    new Set(
      errors
    )
  )
}

// ==========================================
// اسم المعيار الغذائي
// ==========================================

export function getNutritionStandardLabel(
  standard: NutritionStandard
): string {
  if (
    standard ===
    "INRA2018"
  ) {
    return "INRA 2018"
  }

  if (
    standard ===
    "NRC2001"
  ) {
    return "NRC 2001"
  }

  return String(
    standard
  )
}
