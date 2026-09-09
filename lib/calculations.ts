import type {
  Cow,
  FeedIngredient,
  RationComponent,
  NutritionNeeds,
  Calf,
  CalfGrowthAnalysis,
  NutritionStandard,
} from "@/types"

import {
  INRA_STANDARDS,
  BREED_FACTORS,
  CALF_STANDARDS,
  DEFAULT_CALF_SETTINGS,
} from "./constants"

// ==========================================
// دوال مساعدة
// ==========================================

export function calculateAgeInMonths(birthDate?: string): number {
  if (!birthDate) return 0

  const birth = new Date(birthDate)

  if (Number.isNaN(birth.getTime())) {
    return 0
  }

  const now = new Date()

  let months =
    (now.getFullYear() - birth.getFullYear()) * 12 +
    (now.getMonth() - birth.getMonth())

  if (now.getDate() < birth.getDate()) {
    months -= 1
  }

  return Math.max(0, months)
}

// ==========================================
// حساب احتياجات الطاقة
// ==========================================

export function calculateEnergyNeeds(cow: Cow): NutritionNeeds {
  const maintenance =
    INRA_STANDARDS.ENERGY_MAINTENANCE.BASE +
    INRA_STANDARDS.ENERGY_MAINTENANCE.WEIGHT_FACTOR * cow.weight

  let production = 0

  if (cow.dailyMilkProduction > 0) {
    const fatCorrection =
      Math.max(0, cow.milkFat - 4) *
      INRA_STANDARDS.ENERGY_PRODUCTION.FAT_CORRECTION

    const correctedMilk = cow.dailyMilkProduction * (1 + fatCorrection)

    production =
      correctedMilk * INRA_STANDARDS.ENERGY_PRODUCTION.PER_KG_MILK
  }

  let pregnancy = 0

  if (
    cow.pregnancyStatus === "pregnant" &&
    cow.daysPregnant &&
    cow.daysPregnant > 190
  ) {
    pregnancy = INRA_STANDARDS.ENERGY_PREGNANCY.LAST_2_MONTHS
  }

  let growth = 0

  if (cow.isHeifer && cow.targetDailyGain) {
    growth =
      INRA_STANDARDS.ENERGY_GROWTH.PER_KG_GAIN *
      cow.targetDailyGain
  } else if (cow.isHeifer) {
    const ageInMonths = calculateAgeInMonths(cow.birthDate)
    let targetGain = 0.6

    if (ageInMonths < 6) {
      targetGain =
        INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["0-6"]
    } else if (ageInMonths < 12) {
      targetGain =
        INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["6-12"]
    } else if (ageInMonths < 24) {
      targetGain =
        INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["12-24"]
    }

    growth =
      INRA_STANDARDS.ENERGY_GROWTH.PER_KG_GAIN * targetGain
  }

  const total = maintenance + production + pregnancy + growth

  return {
    maintenance,
    production,
    pregnancy,
    growth,
    total,
  }
}

// ==========================================
// حساب احتياجات البروتين
// ==========================================

export function calculateProteinNeeds(cow: Cow): NutritionNeeds {
  const maintenance =
    INRA_STANDARDS.PROTEIN_MAINTENANCE.FACTOR *
    Math.pow(
      cow.weight,
      INRA_STANDARDS.PROTEIN_MAINTENANCE.EXPONENT
    )

  const production =
    cow.dailyMilkProduction *
    INRA_STANDARDS.PROTEIN_PRODUCTION.PER_KG_MILK

  let pregnancy = 0

  if (
    cow.pregnancyStatus === "pregnant" &&
    cow.daysPregnant &&
    cow.daysPregnant > 190
  ) {
    pregnancy = INRA_STANDARDS.PROTEIN_PREGNANCY.LAST_2_MONTHS
  }

  let growth = 0

  if (cow.isHeifer && cow.targetDailyGain) {
    growth =
      INRA_STANDARDS.PROTEIN_GROWTH.PER_KG_GAIN *
      cow.targetDailyGain
  } else if (cow.isHeifer) {
    const ageInMonths = calculateAgeInMonths(cow.birthDate)
    let targetGain = 0.6

    if (ageInMonths < 6) {
      targetGain =
        INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["0-6"]
    } else if (ageInMonths < 12) {
      targetGain =
        INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["6-12"]
    } else if (ageInMonths < 24) {
      targetGain =
        INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["12-24"]
    }

    growth =
      INRA_STANDARDS.PROTEIN_GROWTH.PER_KG_GAIN * targetGain
  }

  const total = maintenance + production + pregnancy + growth

  return {
    maintenance,
    production,
    pregnancy,
    growth,
    total,
  }
}

// ==========================================
// حساب سعة الاستهلاك
// ==========================================

export function calculateIntakeCapacity(cow: Cow): number {
  if (cow.isHeifer) {
    return cow.weight * INRA_STANDARDS.INTAKE_CAPACITY.HEIFER_FACTOR
  }

  const baseCapacity =
    INRA_STANDARDS.INTAKE_CAPACITY.BASE +
    INRA_STANDARDS.INTAKE_CAPACITY.MILK_FACTOR *
      cow.dailyMilkProduction +
    INRA_STANDARDS.INTAKE_CAPACITY.BCS_FACTOR *
      cow.bodyConditionScore

  const dimPenalty =
    1 -
    INRA_STANDARDS.INTAKE_CAPACITY.DIM_PENALTY *
      Math.max(0, 60 - cow.daysInMilk)

  return baseCapacity * Math.max(0.7, dimPenalty)
}

// ==========================================
// حساب احتياجات المعادن
// ==========================================

export function calculateMineralNeeds(cow: Cow) {
  let calcium = 0
  let phosphorus = 0
  let magnesium = 0

  if (cow.isHeifer) {
    calcium =
      INRA_STANDARDS.MINERALS.CALCIUM.GROWTH * cow.weight

    phosphorus =
      INRA_STANDARDS.MINERALS.PHOSPHORUS.GROWTH * cow.weight

    magnesium =
      INRA_STANDARDS.MINERALS.MAGNESIUM.GROWTH * cow.weight
  } else {
    calcium =
      INRA_STANDARDS.MINERALS.CALCIUM.MAINTENANCE * cow.weight +
      INRA_STANDARDS.MINERALS.CALCIUM.PRODUCTION *
        cow.dailyMilkProduction

    phosphorus =
      INRA_STANDARDS.MINERALS.PHOSPHORUS.MAINTENANCE * cow.weight +
      INRA_STANDARDS.MINERALS.PHOSPHORUS.PRODUCTION *
        cow.dailyMilkProduction

    magnesium =
      INRA_STANDARDS.MINERALS.MAGNESIUM.MIN +
      INRA_STANDARDS.MINERALS.MAGNESIUM.PRODUCTION *
        cow.dailyMilkProduction
  }

  return {
    calcium,
    phosphorus,
    magnesium,
  }
}

// ==========================================
// التحقق من توازن العليقة
// ==========================================

export function validateRation(
  cow: Cow,
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
) {
  const warnings: string[] = []
  const recommendations: string[] = []

  let totalDM = 0
  let totalUFL = 0
  let totalPDI = 0
  let totalNDF = 0
  let totalCalcium = 0
  let totalPhosphorus = 0
  let forageDM = 0

  components.forEach((component) => {
    const ingredient = feedLibrary.find(
      (feed) => feed.id === component.ingredientId
    )

    if (!ingredient) return

    const dmIntake = component.quantity

    totalDM += dmIntake
    totalUFL += dmIntake * ingredient.ufl
    totalPDI += dmIntake * ingredient.digestibleProtein
    totalNDF += (dmIntake * ingredient.ndf) / 100
    totalCalcium += dmIntake * ingredient.calcium
    totalPhosphorus += dmIntake * ingredient.phosphorus

    if (ingredient.type === "forage") {
      forageDM += dmIntake
    }
  })

  const foragePercent =
    totalDM > 0 ? (forageDM / totalDM) * 100 : 0

  const energyNeeds = calculateEnergyNeeds(cow)
  const proteinNeeds = calculateProteinNeeds(cow)
  const intakeCapacity = calculateIntakeCapacity(cow)
  const mineralNeeds = calculateMineralNeeds(cow)

  if (totalDM > intakeCapacity * 1.1) {
    warnings.push(
      `العليقة حجمها كبير جداً: ${totalDM.toFixed(1)} كغ مقابل ${intakeCapacity.toFixed(1)} كغ`
    )
    recommendations.push("قلل الأعلاف الخشنة أو زد التركيز الطاقي")
  } else if (totalDM < intakeCapacity * 0.85) {
    warnings.push(
      `العليقة غير مستغلة بالكامل: ${totalDM.toFixed(1)} كغ مقابل ${intakeCapacity.toFixed(1)} كغ`
    )
    recommendations.push("زد الكميات لتحسين الاستهلاك")
  }

  const energyBalance =
    energyNeeds.total > 0
      ? ((totalUFL - energyNeeds.total) / energyNeeds.total) * 100
      : 0

  if (energyBalance < -5) {
    warnings.push(
      `نقص في الطاقة: ${Math.abs(energyBalance).toFixed(1)}%`
    )
    recommendations.push("زد المركزات الطاقية مثل الذرة أو الشعير")
  } else if (energyBalance > 10) {
    warnings.push(
      `فائض في الطاقة: ${energyBalance.toFixed(1)}%`
    )
    recommendations.push("قلل المركزات أو زد الأعلاف الخشنة")
  }

  const proteinBalance =
    proteinNeeds.total > 0
      ? ((totalPDI - proteinNeeds.total) / proteinNeeds.total) * 100
      : 0

  if (proteinBalance < -5) {
    warnings.push(
      `نقص في البروتين: ${Math.abs(proteinBalance).toFixed(1)}%`
    )
    recommendations.push("أضف كسبة الصويا أو البرسيم")
  } else if (proteinBalance > 15) {
    warnings.push(
      `فائض في البروتين: ${proteinBalance.toFixed(1)}%`
    )
    recommendations.push("قلل مصادر البروتين في العليقة")
  }

  const ndfPercent =
    totalDM > 0 ? (totalNDF / totalDM) * 100 : 0

  if (ndfPercent < INRA_STANDARDS.FIBER.NDF_MIN) {
    warnings.push(
      `نسبة الألياف منخفضة: ${ndfPercent.toFixed(1)}%`
    )
    recommendations.push("زد الأعلاف الخشنة الليفية")
  } else if (ndfPercent > INRA_STANDARDS.FIBER.NDF_MAX) {
    warnings.push(
      `نسبة الألياف مرتفعة: ${ndfPercent.toFixed(1)}%`
    )
    recommendations.push("زد نسبة المركزات")
  }

  if (foragePercent < INRA_STANDARDS.FIBER.FORAGE_MIN) {
    warnings.push(
      `نسبة الأعلاف الخشنة منخفضة: ${foragePercent.toFixed(1)}%`
    )
    recommendations.push("زد نسبة الأعلاف الخشنة")
  }

  const caBalance =
    mineralNeeds.calcium > 0
      ? ((totalCalcium - mineralNeeds.calcium) /
          mineralNeeds.calcium) *
        100
      : 0

  if (caBalance < -10) {
    warnings.push("نقص في الكالسيوم")
    recommendations.push("أضف مكمل معدني أو برسيم")
  }

  const pBalance =
    mineralNeeds.phosphorus > 0
      ? ((totalPhosphorus - mineralNeeds.phosphorus) /
          mineralNeeds.phosphorus) *
        100
      : 0

  if (pBalance < -10) {
    warnings.push("نقص في الفوسفور")
    recommendations.push("أضف مكمل فوسفور أو مكمل معدني")
  }

  const caToP =
    totalPhosphorus > 0
      ? totalCalcium / totalPhosphorus
      : 0

  const optimalRatio =
    INRA_STANDARDS.MINERALS.RATIOS.CA_TO_P_OPTIMAL

  if (
    caToP < INRA_STANDARDS.MINERALS.RATIOS.CA_TO_P_MIN ||
    caToP > INRA_STANDARDS.MINERALS.RATIOS.CA_TO_P_MAX
  ) {
    warnings.push(
      `نسبة الكالسيوم إلى الفوسفور غير متوازنة: ${caToP.toFixed(2)}`
    )
    recommendations.push(
      `اضبط نسبة الكالسيوم والفوسفور قرب ${optimalRatio}`
    )
  }

  return {
    totalDM,
    totalUFL,
    totalPDI,
    totalNDF: ndfPercent,
    totalCalcium,
    totalPhosphorus,
    foragePercent,
    energyNeeds,
    proteinNeeds,
    intakeCapacity,
    mineralNeeds,
    energyBalance,
    proteinBalance,
    isBalanced: warnings.length === 0,
    warnings,
    recommendations,
  }
}

// ==========================================
// توقع إنتاج الحليب
// ==========================================

export function predictMilkProduction(
  cow: Cow,
  rationQuality: number
): number {
  const a = 15
  const b = 0.2
  const c = 0.004

  const dim = Math.max(1, cow.daysInMilk)

  const woodCurve =
    a * Math.pow(dim, b) * Math.exp(-c * dim)

  const breedFactor =
    BREED_FACTORS[
      cow.breed as keyof typeof BREED_FACTORS
    ]?.milkPotential || 1

  const bcsCorrection =
    1 - Math.abs(cow.bodyConditionScore - 2.75) * 0.1

  const rationCorrection = rationQuality / 100

  const lactationCorrection =
    1 -
    (cow.lactationNumber > 3
      ? 0.05 * (cow.lactationNumber - 3)
      : 0)

  return (
    woodCurve *
    breedFactor *
    bcsCorrection *
    rationCorrection *
    lactationCorrection
  )
}

// ==========================================
// حساب تكلفة العليقة
// ==========================================

export function calculateRationCost(
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): number {
  return components.reduce((total, component) => {
    const ingredient = feedLibrary.find(
      (feed) => feed.id === component.ingredientId
    )

    if (!ingredient) return total

    return total + component.quantity * ingredient.price
  }, 0)
}

// ==========================================
// حساب كفاءة التحويل الغذائي
// ==========================================

export function calculateFeedEfficiency(
  milkProduction: number,
  dmIntake: number
): number {
  return dmIntake > 0 ? milkProduction / dmIntake : 0
}

// ==========================================
// تحسين العليقة تلقائياً
// ==========================================

export function optimizeRation(
  cow: Cow,
  feedLibrary: FeedIngredient[],
  maxCost: number = Infinity
): RationComponent[] {
  const energyNeeds = calculateEnergyNeeds(cow)
  const proteinNeeds = calculateProteinNeeds(cow)
  const intakeCapacity = calculateIntakeCapacity(cow)

  const optimized: RationComponent[] = []

  const forageDM = intakeCapacity * 0.65

  const mainForage = feedLibrary.find(
    (feed) => feed.type === "forage" && feed.ufl > 0.8
  )

  if (mainForage) {
    optimized.push({
      ingredientId: mainForage.id,
      quantity: forageDM,
    })
  }

  const currentProtein =
    (mainForage?.digestibleProtein || 0) * forageDM

  const proteinDeficit = proteinNeeds.total - currentProtein

  if (proteinDeficit > 0) {
    const proteinSource = feedLibrary.find(
      (feed) =>
        feed.type === "concentrate" &&
        feed.digestibleProtein > 200
    )

    if (proteinSource) {
      const proteinQuantity =
        proteinDeficit / proteinSource.digestibleProtein

      optimized.push({
        ingredientId: proteinSource.id,
        quantity: Math.min(
          proteinQuantity,
          intakeCapacity * 0.2
        ),
      })
    }
  }

  const currentEnergy = optimized.reduce((sum, component) => {
    const ingredient = feedLibrary.find(
      (feed) => feed.id === component.ingredientId
    )

    return (
      sum +
      (ingredient ? ingredient.ufl * component.quantity : 0)
    )
  }, 0)

  const energyDeficit = energyNeeds.total - currentEnergy

  if (energyDeficit > 0) {
    const energySource = feedLibrary.find(
      (feed) =>
        feed.type === "concentrate" &&
        feed.ufl > 1.1 &&
        feed.digestibleProtein < 100
    )

    if (energySource) {
      const energyQuantity = energyDeficit / energySource.ufl

      optimized.push({
        ingredientId: energySource.id,
        quantity: Math.min(
          energyQuantity,
          intakeCapacity * 0.15
        ),
      })
    }
  }

  const mineral = feedLibrary.find(
    (feed) => feed.type === "mineral"
  )

  if (mineral) {
    optimized.push({
      ingredientId: mineral.id,
      quantity: 0.12,
    })
  }

  const totalCost = calculateRationCost(optimized, feedLibrary)

  if (totalCost > maxCost) {
    return []
  }

  return optimized
}

// ==========================================
// حسابات تغذية ونمو العجول
// ==========================================

export function calculateCalfAgeInDays(
  birthDate: string
): number {
  const birth = new Date(birthDate)
  const now = new Date()

  const diffMs = now.getTime() - birth.getTime()

  if (diffMs < 0) return 0

  return Math.floor(diffMs / (1000 * 60 * 60 * 24))
}

export function getTargetDailyGainByAge(
  ageInDays: number
): number {
  for (const setting of DEFAULT_CALF_SETTINGS.TARGET_ADG_BY_AGE) {
    if (ageInDays <= setting.maxAgeDays) {
      return setting.target
    }
  }

  return 0.3
}

export function getTargetWeightByBreed(breed: string): number {
  const breedFactors =
    CALF_STANDARDS.INRA2018.BREED_FACTORS as Record<string, number>

  const baseTarget =
    DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D[
      breed as keyof typeof DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D
    ]

  if (baseTarget) {
    return baseTarget
  }

  const breedFactor = breedFactors[breed] || 1

  return (
    DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D.Holstein *
    breedFactor
  )
}

export function calculateCalfEnergyNeeds(calf: Calf): {
  maintenance: number
  growth: number
  total: number
} {
  const standard = CALF_STANDARDS[calf.nutritionStandard]
  const metabolicWeight = Math.pow(calf.currentWeight, 0.75)

  const maintenance =
    standard.ENERGY.MAINTENANCE_BASE * metabolicWeight

  const growth =
    standard.ENERGY.GROWTH_FACTOR * calf.targetDailyGain

  return {
    maintenance,
    growth,
    total: maintenance + growth,
  }
}

export function calculateCalfProteinNeeds(calf: Calf): {
  maintenance: number
  growth: number
  total: number
} {
  const standard = CALF_STANDARDS[calf.nutritionStandard]
  const metabolicWeight = Math.pow(calf.currentWeight, 0.75)

  const maintenance =
    standard.PROTEIN.MAINTENANCE_FACTOR * metabolicWeight

  const growth =
    standard.PROTEIN.GROWTH_FACTOR * calf.targetDailyGain

  return {
    maintenance,
    growth,
    total: maintenance + growth,
  }
}

export function calculateCalfMineralNeeds(calf: Calf): {
  calcium: number
  phosphorus: number
  magnesium: number
} {
  const standard = CALF_STANDARDS[calf.nutritionStandard]

  const metabolicWeight = Math.pow(calf.currentWeight, 0.75)

  const ageInDays = calculateCalfAgeInDays(calf.birthDate)

  const calcium =
    ageInDays <= 3
      ? standard.MINERALS.CALCIUM.COLOSTRUM_DAYS
      : standard.MINERALS.CALCIUM.MAINTENANCE * metabolicWeight +
        standard.MINERALS.CALCIUM.GROWTH * calf.targetDailyGain

  const phosphorus =
    standard.MINERALS.PHOSPHORUS.MAINTENANCE * metabolicWeight +
    standard.MINERALS.PHOSPHORUS.GROWTH * calf.targetDailyGain

  const magnesium =
    standard.MINERALS.MAGNESIUM.BASE +
    standard.MINERALS.MAGNESIUM.GROWTH * calf.targetDailyGain

  return {
    calcium,
    phosphorus,
    magnesium,
  }
}

export function calculateCalfIntakeCapacity(calf: Calf): number {
  const standard = CALF_STANDARDS[calf.nutritionStandard]

  const estimated =
    calf.currentWeight * standard.INTAKE.DM_FACTOR

  return Math.max(estimated, 2)
}

export function calculateCurrentADG(calf: Calf): number {
  const history = calf.weightHistory || []

  if (history.length < 2) return 0

  const sortedHistory = [...history].sort(
    (a, b) =>
      new Date(a.date).getTime() -
      new Date(b.date).getTime()
  )

  const first = sortedHistory[0]
  const last = sortedHistory[sortedHistory.length - 1]

  const daysDifference =
    (new Date(last.date).getTime() -
      new Date(first.date).getTime()) /
    (1000 * 60 * 60 * 24)

  if (daysDifference <= 0) return 0

  return (last.weight - first.weight) / daysDifference
}

export function analyzeCalfGrowth(
  calf: Calf
): CalfGrowthAnalysis {
  const ageInDays = calculateCalfAgeInDays(calf.birthDate)

  const energyNeeds = calculateCalfEnergyNeeds(calf)
  const proteinNeeds = calculateCalfProteinNeeds(calf)
  const mineralNeeds = calculateCalfMineralNeeds(calf)

  const intakeCapacity = calculateCalfIntakeCapacity(calf)
  const currentADG = calculateCurrentADG(calf)

  const targetADG = calf.targetDailyGain

  const weightProgress =
    calf.targetWeight > 0
      ? (calf.currentWeight / calf.targetWeight) * 100
      : 0

  const alerts: CalfGrowthAnalysis["alerts"] = []
  const recommendations: string[] = []

  if (currentADG > 0 && currentADG < targetADG * 0.8) {
    alerts.push({
      type: "warning",
      category: "growth",
      message: `معدل النمو منخفض: ${currentADG.toFixed(2)} كغ/يوم مقابل هدف ${targetADG.toFixed(2)} كغ/يوم`,
    })

    recommendations.push(
      "تحقق من كمية الحليب وجودة علف بداية العجول"
    )
  }

  if (
    calf.targetWeight > 0 &&
    calf.currentWeight < calf.targetWeight * 0.95
  ) {
    alerts.push({
      type: "warning",
      category: "weight",
      message: `الوزن أقل من الهدف: ${calf.currentWeight.toFixed(1)} كغ مقابل ${calf.targetWeight.toFixed(1)} كغ`,
    })

    recommendations.push(
      "زد التغذية تدريجياً مع متابعة وزن العجل أسبوعياً"
    )
  }

  const lastRecord =
    calf.weightHistory && calf.weightHistory.length > 0
      ? [...calf.weightHistory].sort(
          (a, b) =>
            new Date(b.date).getTime() -
            new Date(a.date).getTime()
        )[0]
      : null

  const daysSinceLastRecord = lastRecord
    ? (Date.now() - new Date(lastRecord.date).getTime()) /
      (1000 * 60 * 60 * 24)
    : Infinity

  if (!lastRecord || daysSinceLastRecord > 7) {
    alerts.push({
      type: "info",
      category: "weight",
      message: "لا توجد عملية وزن مسجلة خلال آخر 7 أيام",
    })

    recommendations.push(
      "سجل الوزن الحالي لمتابعة نمو العجل بدقة"
    )
  }

  if (calf.healthStatus !== "healthy") {
    alerts.push({
      type:
        calf.healthStatus === "critical"
          ? "critical"
          : "warning",
      category: "health",
      message: `الحالة الصحية: ${calf.healthStatus}`,
    })

    recommendations.push(
      "أجر فحصاً بيطرياً للعجل وسجل الملاحظات الصحية"
    )
  }

  const growthCalcium =
    mineralNeeds.calcium * (calf.targetDailyGain / 0.5)

  const growthPhosphorus =
    mineralNeeds.phosphorus * (calf.targetDailyGain / 0.5)

  return {
    calf,
    ageInDays,
    currentADG,
    targetADG,
    weightProgress,
    maintenance: {
      energy: energyNeeds.maintenance,
      protein: proteinNeeds.maintenance,
      calcium: mineralNeeds.calcium,
      phosphorus: mineralNeeds.phosphorus,
    },
    growth: {
      energy: energyNeeds.growth,
      protein: proteinNeeds.growth,
      calcium: growthCalcium,
      phosphorus: growthPhosphorus,
    },
    totals: {
      energy: energyNeeds.total,
      protein: proteinNeeds.total,
      calcium: mineralNeeds.calcium + growthCalcium,
      phosphorus: mineralNeeds.phosphorus + growthPhosphorus,
      estimatedDMI: intakeCapacity,
    },
    alerts,
    recommendations,
  }
}

export function validateCalfData(calf: Calf): string[] {
  const errors: string[] = []

  if (!calf.name?.trim()) {
    errors.push("اسم العجل مطلوب")
  }

  if (!calf.breed) {
    errors.push("سلالة العجل مطلوبة")
  }

  if (!calf.birthDate) {
    errors.push("تاريخ الميلاد مطلوب")
  }

  if (!(calf.birthWeight > 0)) {
    errors.push("وزن الميلاد يجب أن يكون أكبر من صفر")
  }

  if (!(calf.currentWeight > 0)) {
    errors.push("الوزن الحالي يجب أن يكون أكبر من صفر")
  }

  if (!(calf.targetWeight > calf.currentWeight)) {
    errors.push("الوزن المستهدف يجب أن يكون أكبر من الوزن الحالي")
  }

  if (!(calf.targetDailyGain > 0)) {
    errors.push("معدل النمو اليومي المستهدف يجب أن يكون أكبر من صفر")
  }

  if (!calf.nutritionStandard) {
    errors.push("معيار التغذية مطلوب")
  }

  if (
    calf.birthDate &&
    new Date(calf.birthDate).getTime() > Date.now()
  ) {
    errors.push("تاريخ الميلاد لا يمكن أن يكون في المستقبل")
  }

  return errors
}

export function getNutritionStandardLabel(
  standard: NutritionStandard
): string {
  return standard === "INRA2018"
    ? "INRA 2018"
    : "NRC 2001"
}
