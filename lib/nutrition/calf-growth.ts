import type { Calf, CalfGrowthAnalysis, NutritionStandard } from "@/types"

import { getSafeNonNegativeNumber, clampNumber } from "./numeric"
import { parseLocalDate, getTodayAtMidnight, calculateCalfAgeInDays, DAYS_IN_MILLISECOND } from "./dates"
import { calculateCalfEnergyNeeds, calculateCalfProteinNeeds, calculateCalfMineralNeeds, calculateCalfIntakeCapacity } from "./calf-needs"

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
        const birthDate = parseLocalDate(calf.birthDate)
        const today = getTodayAtMidnight()

        return (
          recordDate !== null &&
          recordDate <= today &&
          (birthDate === null || recordDate >= birthDate) &&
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

  const differenceInDays = Math.round(
    (
      lastDate.getTime() -
      firstDate.getTime()
    ) /
      DAYS_IN_MILLISECOND
  )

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
      ? Math.round(
          (
            getTodayAtMidnight().getTime() -
            lastRecordDate.getTime()
          ) /
            DAYS_IN_MILLISECOND
        )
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
    return "INRA 2007 (جداول العجول/العجلات)"
  }

  if (
    standard ===
    "NRC2001"
  ) {
    return "INRA 2007 (جداول العجول/العجلات)"
  }

  return String(
    standard
  )
}
