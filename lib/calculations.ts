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
  CALF_STANDARDS,
  DEFAULT_CALF_SETTINGS,
  INRA_STANDARDS,
  BREED_FACTORS,
} from "./constants"

// ==========================================
// تصنيف الحيوان مع دعم البيانات القديمة
// Animal category with legacy compatibility
// ==========================================

export function isHeiferAnimal(cow: Cow): boolean {
  if (cow.animalCategory) {
    return cow.animalCategory === "heifer"
  }

  return cow.isHeifer === true
}

export function isDryCowAnimal(cow: Cow): boolean {
  if (cow.animalCategory) {
    return cow.animalCategory === "dryCow"
  }

  return cow.pregnancyStatus === "dry"
}

export function isLactatingCowAnimal(cow: Cow): boolean {
  if (cow.animalCategory) {
    return cow.animalCategory === "lactatingCow"
  }

  return !cow.isHeifer && cow.pregnancyStatus !== "dry"
}

// ==========================================
// حساب العمر بالأشهر من تاريخ الميلاد
// ==========================================

function calculateAgeInMonths(birthDate: string): number {
  if (!birthDate) return 0

  const birth = new Date(`${birthDate}T00:00:00`)
  const now = new Date()

  if (Number.isNaN(birth.getTime())) return 0

  let months = (now.getFullYear() - birth.getFullYear()) * 12
  months += now.getMonth() - birth.getMonth()

  if (now.getDate() < birth.getDate()) {
    months -= 1
  }

  return Math.max(0, months)
}

// ==========================================
// حساب الزيادة اليومية المستهدفة للعجلة
// ==========================================

function getHeiferTargetDailyGain(cow: Cow): number {
  if (cow.targetDailyGain && cow.targetDailyGain > 0) {
    return cow.targetDailyGain
  }

  const ageInMonths = calculateAgeInMonths(cow.birthDate)

  if (ageInMonths < 6) {
    return INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["0-6"]
  }

  if (ageInMonths < 12) {
    return INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["6-12"]
  }

  return INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["12-24"]
}

// ==========================================
// حساب أيام الحمل ديناميكيًا
// ==========================================

export function calculateDaysPregnant(
  calvingDate?: string
): number | undefined {
  if (!calvingDate) return undefined

  const calving = new Date(`${calvingDate}T00:00:00`)
  const currentDate = new Date()
  const today = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    currentDate.getDate()
  )

  if (Number.isNaN(calving.getTime())) return undefined

  const diffTime = calving.getTime() - today.getTime()
  const daysUntilCalving = Math.ceil(diffTime / 86_400_000)
  const daysPregnant = 285 - daysUntilCalving

  return Math.max(0, Math.min(285, daysPregnant))
}

// ==========================================
// استخراج أيام الحمل من البيانات المتاحة
// ==========================================

export function getEffectiveDaysPregnant(
  cow: Cow
): number | undefined {
  if (cow.pregnancyStatus !== "pregnant") {
    return undefined
  }

  if (cow.calvingDate) {
    return calculateDaysPregnant(cow.calvingDate)
  }

  return cow.daysPregnant
}

// ==========================================
// حساب احتياجات الطاقة UFL/يوم
// ==========================================

export function calculateEnergyNeeds(cow: Cow): NutritionNeeds {
  const isHeifer = isHeiferAnimal(cow)
  const isDryCow = isDryCowAnimal(cow)
  const effectiveDaysPregnant = getEffectiveDaysPregnant(cow)

  const maintenance =
    INRA_STANDARDS.ENERGY_MAINTENANCE.BASE +
    INRA_STANDARDS.ENERGY_MAINTENANCE.WEIGHT_FACTOR * cow.weight

  let production = 0

  if (
    !isHeifer &&
    !isDryCow &&
    cow.dailyMilkProduction > 0
  ) {
    const fatCorrection =
      Math.max(0, cow.milkFat - 4) *
      INRA_STANDARDS.ENERGY_PRODUCTION.FAT_CORRECTION

    const correctedMilk =
      cow.dailyMilkProduction * (1 + fatCorrection)

    production =
      correctedMilk *
      INRA_STANDARDS.ENERGY_PRODUCTION.PER_KG_MILK
  }

  let pregnancy = 0

  if (
    cow.pregnancyStatus === "pregnant" &&
    effectiveDaysPregnant !== undefined &&
    effectiveDaysPregnant > 190
  ) {
    pregnancy =
      INRA_STANDARDS.ENERGY_PREGNANCY.LAST_2_MONTHS
  }

  let growth = 0

  if (isHeifer) {
    growth =
      INRA_STANDARDS.ENERGY_GROWTH.PER_KG_GAIN *
      getHeiferTargetDailyGain(cow)
  }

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
// حساب احتياجات البروتين PDI غرام/يوم
// ==========================================

export function calculateProteinNeeds(
  cow: Cow
): NutritionNeeds {
  const isHeifer = isHeiferAnimal(cow)
  const isDryCow = isDryCowAnimal(cow)
  const effectiveDaysPregnant = getEffectiveDaysPregnant(cow)

  const maintenance =
    INRA_STANDARDS.PROTEIN_MAINTENANCE.FACTOR *
    Math.pow(
      cow.weight,
      INRA_STANDARDS.PROTEIN_MAINTENANCE.EXPONENT
    )

  const production =
    !isHeifer &&
    !isDryCow &&
    cow.dailyMilkProduction > 0
      ? cow.dailyMilkProduction *
        INRA_STANDARDS.PROTEIN_PRODUCTION.PER_KG_MILK
      : 0

  let pregnancy = 0

  if (
    cow.pregnancyStatus === "pregnant" &&
    effectiveDaysPregnant !== undefined &&
    effectiveDaysPregnant > 190
  ) {
    pregnancy =
      INRA_STANDARDS.PROTEIN_PREGNANCY.LAST_2_MONTHS
  }

  let growth = 0

  if (isHeifer) {
    growth =
      INRA_STANDARDS.PROTEIN_GROWTH.PER_KG_GAIN *
      getHeiferTargetDailyGain(cow)
  }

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
// حساب سعة الاستهلاك كغ مادة جافة/يوم
// ==========================================

export function calculateIntakeCapacity(cow: Cow): number {
  const standard = INRA_STANDARDS.INTAKE_CAPACITY
  const isHeifer = isHeiferAnimal(cow)
  const isDryCow = isDryCowAnimal(cow)

  if (isHeifer) {
    return cow.weight * standard.HEIFER_FACTOR
  }

  const bodyConditionCorrection =
    (cow.bodyConditionScore - 3) *
    standard.BCS_FACTOR

  const milkProduction = isDryCow
    ? 0
    : Math.max(0, cow.dailyMilkProduction)

  const earlyLactationPenalty = isDryCow
    ? 0
    : Math.max(0, 60 - cow.daysInMilk) *
      standard.DIM_PENALTY

  const rawDryMatterIntake =
    cow.weight * standard.BODY_WEIGHT_FACTOR +
    milkProduction * standard.MILK_FACTOR +
    bodyConditionCorrection

  const correctedDryMatterIntake =
    rawDryMatterIntake * (1 - earlyLactationPenalty)

  return Math.min(
    standard.MAX_DMI,
    Math.max(standard.MIN_DMI, correctedDryMatterIntake)
  )
}

// ==========================================
// حساب قيمة إشغال العليقة
// ==========================================

export function calculateDietFillValue(
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): number {
  let totalDryMatter = 0
  let totalFill = 0

  components.forEach((component) => {
    const ingredient = feedLibrary.find(
      (feed) => feed.id === component.ingredientId
    )

    if (!ingredient) return

    const fillValue =
      ingredient.fillValue ??
      (
        ingredient.type === "forage"
          ? 1
          : ingredient.type === "concentrate"
            ? 0.85
            : 0.05
      )

    totalDryMatter += component.quantity
    totalFill += component.quantity * fillValue
  })

  return totalDryMatter > 0
    ? totalFill / totalDryMatter
    : 1
}

export function calculateActualIntakeCapacity(
  intakeCapacityUEL: number,
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): {
  actualCapacityKg: number
  dietFillValue: number
} {
  const dietFillValue = calculateDietFillValue(
    components,
    feedLibrary
  )

  const actualCapacityKg =
    dietFillValue > 0
      ? intakeCapacityUEL / dietFillValue
      : intakeCapacityUEL

  return {
    actualCapacityKg,
    dietFillValue,
  }
}

// ==========================================
// حساب احتياجات المعادن غرام/يوم
// ==========================================

export function calculateMineralNeeds(cow: Cow) {
  const isHeifer = isHeiferAnimal(cow)
  const isDryCow = isDryCowAnimal(cow)

  let calcium = 0
  let phosphorus = 0
  let magnesium = 0

  if (isHeifer) {
    calcium =
      INRA_STANDARDS.MINERALS.CALCIUM.GROWTH *
      cow.weight

    phosphorus =
      INRA_STANDARDS.MINERALS.PHOSPHORUS.GROWTH *
      cow.weight

    magnesium =
      INRA_STANDARDS.MINERALS.MAGNESIUM.GROWTH *
      cow.weight
  } else {
    const milkProduction = isDryCow
      ? 0
      : Math.max(0, cow.dailyMilkProduction)

    calcium =
      INRA_STANDARDS.MINERALS.CALCIUM.MAINTENANCE *
        cow.weight +
      INRA_STANDARDS.MINERALS.CALCIUM.PRODUCTION *
        milkProduction

    phosphorus =
      INRA_STANDARDS.MINERALS.PHOSPHORUS.MAINTENANCE *
        cow.weight +
      INRA_STANDARDS.MINERALS.PHOSPHORUS.PRODUCTION *
        milkProduction

    magnesium =
      INRA_STANDARDS.MINERALS.MAGNESIUM.MIN +
      INRA_STANDARDS.MINERALS.MAGNESIUM.PRODUCTION *
        milkProduction
  }

  return {
    calcium,
    phosphorus,
    magnesium,
  }
}

// ==========================================
// التحقق من توازن العليقة حسب معايير INRA
// ==========================================

export function validateRation(
  cow: Cow,
  components: RationComponent[],
  feedLibrary: FeedIngredient[],
  headCount: number = 1
) {
  const warnings: string[] = []
  const recommendations: string[] = []

  let totalDM = 0
  let totalUFL = 0
  let totalPDI = 0
  let totalNDF = 0
  let totalCalcium = 0
  let totalPhosphorus = 0
  let forageDryMatter = 0

  components.forEach((component) => {
    const ingredient = feedLibrary.find(
      (feed) => feed.id === component.ingredientId
    )

    if (!ingredient) return

    const dryMatterIntake = Math.max(0, component.quantity)

    totalDM += dryMatterIntake
    totalUFL += dryMatterIntake * ingredient.ufl
    totalPDI +=
      dryMatterIntake * ingredient.digestibleProtein
    totalNDF +=
      dryMatterIntake * ingredient.ndf / 100
    totalCalcium +=
      dryMatterIntake * ingredient.calcium
    totalPhosphorus +=
      dryMatterIntake * ingredient.phosphorus

    if (ingredient.type === "forage") {
      forageDryMatter += dryMatterIntake
    }
  })

  const foragePercent =
    totalDM > 0
      ? forageDryMatter / totalDM * 100
      : 0

  const individualEnergyNeeds =
    calculateEnergyNeeds(cow)

  const individualProteinNeeds =
    calculateProteinNeeds(cow)

  const individualIntakeCapacity =
    calculateIntakeCapacity(cow)

  const individualMineralNeeds =
    calculateMineralNeeds(cow)

  const safeHeadCount = Math.max(
    1,
    Math.floor(headCount)
  )

  const groupEnergyNeeds = {
    maintenance:
      individualEnergyNeeds.maintenance *
      safeHeadCount,
    production:
      individualEnergyNeeds.production *
      safeHeadCount,
    pregnancy:
      individualEnergyNeeds.pregnancy *
      safeHeadCount,
    growth:
      individualEnergyNeeds.growth *
      safeHeadCount,
    total:
      individualEnergyNeeds.total *
      safeHeadCount,
  }

  const groupProteinNeeds = {
    maintenance:
      individualProteinNeeds.maintenance *
      safeHeadCount,
    production:
      individualProteinNeeds.production *
      safeHeadCount,
    pregnancy:
      individualProteinNeeds.pregnancy *
      safeHeadCount,
    growth:
      individualProteinNeeds.growth *
      safeHeadCount,
    total:
      individualProteinNeeds.total *
      safeHeadCount,
  }

  const groupIntakeCapacity =
    individualIntakeCapacity * safeHeadCount

  const groupMineralNeeds = {
    calcium:
      individualMineralNeeds.calcium *
      safeHeadCount,
    phosphorus:
      individualMineralNeeds.phosphorus *
      safeHeadCount,
    magnesium:
      individualMineralNeeds.magnesium *
      safeHeadCount,
  }

  const isGroup = safeHeadCount > 1

  const energyNeeds = isGroup
    ? groupEnergyNeeds
    : individualEnergyNeeds

  const proteinNeeds = isGroup
    ? groupProteinNeeds
    : individualProteinNeeds

  const theoreticalIntakeCapacity = isGroup
    ? groupIntakeCapacity
    : individualIntakeCapacity

  const mineralNeeds = isGroup
    ? groupMineralNeeds
    : individualMineralNeeds

  const {
    actualCapacityKg: actualIntakeCapacity,
    dietFillValue,
  } = calculateActualIntakeCapacity(
    theoreticalIntakeCapacity,
    components,
    feedLibrary
  )

  // ========================================
  // فحص سعة الاستهلاك
  // ========================================

  if (totalDM > actualIntakeCapacity * 1.1) {
    warnings.push(
      `⚠️ العليقة حجمها كبير جداً (${totalDM.toFixed(
        1
      )} كغ مقابل ${actualIntakeCapacity.toFixed(
        1
      )} كغ سعة فعلية)`
    )

    warnings.push(
      `⚠️ Ration trop volumineuse (${totalDM.toFixed(
        1
      )} vs ${actualIntakeCapacity.toFixed(
        1
      )} kg MS)`
    )

    recommendations.push(
      "قلل الأعلاف الخشنة أو زد التركيز الطاقي / Réduire les fourrages ou augmenter les concentrés"
    )
  } else if (
    totalDM < actualIntakeCapacity * 0.85
  ) {
    warnings.push(
      `⚠️ العليقة غير مستغلة بالكامل (${totalDM.toFixed(
        1
      )} كغ مقابل ${actualIntakeCapacity.toFixed(
        1
      )} كغ سعة فعلية)`
    )

    recommendations.push(
      "زد الكميات لتحسين الاستهلاك / Augmenter les quantités"
    )
  }

  if (dietFillValue > 1.15) {
    warnings.push(
      `⚠️ العليقة مزدحمة فيزيولوجياً (قيمة إشغال ${dietFillValue.toFixed(
        2
      )} UEL/كغ)`
    )

    recommendations.push(
      "استبدل جزءاً من التبن أو الدريس الرديء بعلف أكثر قابلية للهضم / Remplacer une partie de la paille par un fourrage plus digestible"
    )
  }

  // ========================================
  // فحص توازن الطاقة
  // ========================================

  const energyBalance =
    energyNeeds.total > 0
      ? (
          (totalUFL - energyNeeds.total) /
          energyNeeds.total
        ) * 100
      : 0

  if (energyBalance < -5) {
    warnings.push(
      `⚠️ نقص في الطاقة ${Math.abs(
        energyBalance
      ).toFixed(1)}% (${totalUFL.toFixed(
        1
      )} مقابل ${energyNeeds.total.toFixed(
        1
      )} UFL)`
    )

    warnings.push(
      `   • احتياجات الذات: ${energyNeeds.maintenance.toFixed(
        1
      )} UFL`
    )

    if (energyNeeds.production > 0) {
      warnings.push(
        `   • احتياجات الإنتاج: ${energyNeeds.production.toFixed(
          1
        )} UFL`
      )
    }

    if (energyNeeds.pregnancy > 0) {
      warnings.push(
        `   • احتياجات الحمل: ${energyNeeds.pregnancy.toFixed(
          1
        )} UFL`
      )
    }

    if (energyNeeds.growth > 0) {
      warnings.push(
        `   • احتياجات النمو: ${energyNeeds.growth.toFixed(
          1
        )} UFL`
      )
    }

    recommendations.push(
      "زد المركزات الطاقية مثل الذرة أو الشعير / Augmenter les concentrés énergétiques"
    )
  } else if (energyBalance > 10) {
    warnings.push(
      `⚠️ فائض في الطاقة ${energyBalance.toFixed(
        1
      )}%`
    )

    recommendations.push(
      "قلل المركزات أو زد الأعلاف الخشنة / Réduire les concentrés"
    )
  }

  // ========================================
  // فحص توازن البروتين
  // ========================================

  const proteinBalance =
    proteinNeeds.total > 0
      ? (
          (totalPDI - proteinNeeds.total) /
          proteinNeeds.total
        ) * 100
      : 0

  if (proteinBalance < -5) {
    warnings.push(
      `⚠️ نقص في البروتين ${Math.abs(
        proteinBalance
      ).toFixed(1)}% (${totalPDI.toFixed(
        0
      )} مقابل ${proteinNeeds.total.toFixed(
        0
      )} g PDI)`
    )

    warnings.push(
      `   • احتياجات الذات: ${proteinNeeds.maintenance.toFixed(
        0
      )} g PDI`
    )

    if (proteinNeeds.production > 0) {
      warnings.push(
        `   • احتياجات الإنتاج: ${proteinNeeds.production.toFixed(
          0
        )} g PDI`
      )
    }

    if (proteinNeeds.pregnancy > 0) {
      warnings.push(
        `   • احتياجات الحمل: ${proteinNeeds.pregnancy.toFixed(
          0
        )} g PDI`
      )
    }

    if (proteinNeeds.growth > 0) {
      warnings.push(
        `   • احتياجات النمو: ${proteinNeeds.growth.toFixed(
          0
        )} g PDI`
      )
    }

    recommendations.push(
      "أضف كسبة الصويا أو البرسيم / Ajouter du tourteau de soja ou de la luzerne"
    )
  } else if (proteinBalance > 15) {
    warnings.push(
      `⚠️ فائض في البروتين ${proteinBalance.toFixed(
        1
      )}%`
    )

    recommendations.push(
      "قلل البروتين لتقليل التكلفة / Réduire les apports protéiques"
    )
  }

  // ========================================
  // فحص الألياف NDF
  // ========================================

  const ndfPercent =
    totalDM > 0
      ? totalNDF / totalDM * 100
      : 0

  if (
    ndfPercent <
    INRA_STANDARDS.FIBER.NDF_MIN
  ) {
    warnings.push(
      `⚠️ ألياف قليلة جداً (${ndfPercent.toFixed(
        1
      )}% مقابل ${
        INRA_STANDARDS.FIBER.NDF_MIN
      }%)`
    )

    recommendations.push(
      "زد الأعلاف الخشنة الليفية / Augmenter les fourrages fibreux"
    )
  } else if (
    ndfPercent >
    INRA_STANDARDS.FIBER.NDF_MAX
  ) {
    warnings.push(
      `⚠️ ألياف كثيرة جداً (${ndfPercent.toFixed(
        1
      )}% مقابل ${
        INRA_STANDARDS.FIBER.NDF_MAX
      }%)`
    )

    recommendations.push(
      "زد التركيز الغذائي تدريجياً / Augmenter progressivement les concentrés"
    )
  }

  // ========================================
  // فحص نسبة الأعلاف الخشنة
  // ========================================

  if (
    foragePercent <
    INRA_STANDARDS.FIBER.FORAGE_MIN
  ) {
    warnings.push(
      `⚠️ أعلاف خشنة قليلة (${foragePercent.toFixed(
        1
      )}% مقابل ${
        INRA_STANDARDS.FIBER.FORAGE_MIN
      }%)`
    )

    recommendations.push(
      "زد نسبة الأعلاف الخشنة / Augmenter la part des fourrages"
    )
  }

  // ========================================
  // فحص الكالسيوم
  // ========================================

  const calciumBalance =
    mineralNeeds.calcium > 0
      ? (
          (totalCalcium -
            mineralNeeds.calcium) /
          mineralNeeds.calcium
        ) * 100
      : 0

  if (calciumBalance < -10) {
    warnings.push(
      `⚠️ نقص في الكالسيوم (${totalCalcium.toFixed(
        1
      )} مقابل ${mineralNeeds.calcium.toFixed(
        1
      )} g)`
    )

    recommendations.push(
      "أضف مكملاً معدنياً أو برسيمًا / Ajouter un CMV ou de la luzerne"
    )
  }

  // ========================================
  // فحص الفوسفور
  // ========================================

  const phosphorusBalance =
    mineralNeeds.phosphorus > 0
      ? (
          (totalPhosphorus -
            mineralNeeds.phosphorus) /
          mineralNeeds.phosphorus
        ) * 100
      : 0

  if (phosphorusBalance < -10) {
    warnings.push(
      `⚠️ نقص في الفوسفور (${totalPhosphorus.toFixed(
        1
      )} مقابل ${mineralNeeds.phosphorus.toFixed(
        1
      )} g)`
    )

    recommendations.push(
      "أضف مكملاً معدنياً / Ajouter un complément minéral"
    )
  }

  // ========================================
  // فحص نسبة الكالسيوم إلى الفوسفور
  // ========================================

  const calciumToPhosphorus =
    totalPhosphorus > 0
      ? totalCalcium / totalPhosphorus
      : 0

  const optimalMineralRatio =
    INRA_STANDARDS.MINERALS.RATIOS
      .CA_TO_P_OPTIMAL

  if (
    totalPhosphorus > 0 &&
    (
      calciumToPhosphorus <
        INRA_STANDARDS.MINERALS.RATIOS
          .CA_TO_P_MIN ||
      calciumToPhosphorus >
        INRA_STANDARDS.MINERALS.RATIOS
          .CA_TO_P_MAX
    )
  ) {
    warnings.push(
      `⚠️ نسبة Ca:P غير متوازنة (${calciumToPhosphorus.toFixed(
        2
      )} مقابل المثلى ${optimalMineralRatio})`
    )

    recommendations.push(
      "اضبط نسبة الكالسيوم والفوسفور / Ajuster le rapport Ca:P"
    )
  }

  const isBalanced = warnings.length === 0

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
    intakeCapacity: actualIntakeCapacity,
    intakeCapacityUEL:
      theoreticalIntakeCapacity,
    dietFillValue,
    mineralNeeds,
    energyBalance,
    proteinBalance,
    isBalanced,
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
  if (
    isHeiferAnimal(cow) ||
    isDryCowAnimal(cow)
  ) {
    return 0
  }

  const a = 15
  const b = 0.2
  const c = 0.004

  const daysInMilk = Math.max(
    1,
    cow.daysInMilk
  )

  const woodCurve =
    a *
    Math.pow(daysInMilk, b) *
    Math.exp(-c * daysInMilk)

  const breedFactor =
    BREED_FACTORS[
      cow.breed as keyof typeof BREED_FACTORS
    ]?.milkPotential ?? 1

  const bodyConditionCorrection =
    Math.max(
      0,
      1 -
        Math.abs(
          cow.bodyConditionScore - 2.75
        ) *
          0.1
    )

  const rationCorrection =
    Math.max(0, rationQuality) / 100

  const lactationCorrection =
    1 -
    (
      cow.lactationNumber > 3
        ? 0.05 *
          (cow.lactationNumber - 3)
        : 0
    )

  return Math.max(
    0,
    woodCurve *
      breedFactor *
      bodyConditionCorrection *
      rationCorrection *
      Math.max(0, lactationCorrection)
  )
}

// ==========================================
// حساب تكلفة العليقة
// ==========================================

export function calculateRationCost(
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): number {
  return components.reduce(
    (totalCost, component) => {
      const ingredient = feedLibrary.find(
        (feed) =>
          feed.id === component.ingredientId
      )

      if (!ingredient) {
        return totalCost
      }

      return (
        totalCost +
        Math.max(0, component.quantity) *
          Math.max(0, ingredient.price)
      )
    },
    0
  )
}

// ==========================================
// حساب كفاءة التغذية
// ==========================================

export function calculateFeedEfficiency(
  milkProduction: number,
  dryMatterIntake: number
): number {
  if (dryMatterIntake <= 0) return 0

  return (
    Math.max(0, milkProduction) /
    dryMatterIntake
  )
}

// ==========================================
// التحسين الأساسي للعليقة
// ==========================================

export function optimizeRation(
  cow: Cow,
  feedLibrary: FeedIngredient[],
  maxCost: number = Infinity
): RationComponent[] {
  const energyNeeds =
    calculateEnergyNeeds(cow)

  const proteinNeeds =
    calculateProteinNeeds(cow)

  const intakeCapacity =
    calculateIntakeCapacity(cow)

  const optimized: RationComponent[] = []

  const availableFeeds = feedLibrary.filter(
    (feed) =>
      feed.availability > 0 &&
      feed.price >= 0
  )

  if (availableFeeds.length === 0) {
    return optimized
  }

  const forageDryMatter =
    intakeCapacity * 0.65

  const mainForage = availableFeeds
    .filter(
      (feed) =>
        feed.type === "forage" &&
        feed.ufl > 0.8
    )
    .sort(
      (first, second) =>
        second.ufl - first.ufl
    )[0]

  if (mainForage) {
    optimized.push({
      ingredientId: mainForage.id,
      quantity: Math.min(
        forageDryMatter,
        mainForage.availability
      ),
    })
  }

  const currentProtein =
    mainForage
      ? mainForage.digestibleProtein *
        Math.min(
          forageDryMatter,
          mainForage.availability
        )
      : 0

  const proteinDeficit =
    proteinNeeds.total - currentProtein

  if (proteinDeficit > 0) {
    const proteinSource = availableFeeds
      .filter(
        (feed) =>
          feed.type === "concentrate" &&
          feed.digestibleProtein > 200
      )
      .sort(
        (first, second) =>
          second.digestibleProtein -
          first.digestibleProtein
      )[0]

    if (proteinSource) {
      const proteinQuantity =
        proteinDeficit /
        proteinSource.digestibleProtein

      const limitedProteinQuantity =
        Math.min(
          proteinQuantity,
          intakeCapacity * 0.2,
          proteinSource.availability
        )

      if (limitedProteinQuantity > 0) {
        optimized.push({
          ingredientId: proteinSource.id,
          quantity: limitedProteinQuantity,
        })
      }
    }
  }

  const currentEnergy = optimized.reduce(
    (totalEnergy, component) => {
      const ingredient = availableFeeds.find(
        (feed) =>
          feed.id === component.ingredientId
      )

      return (
        totalEnergy +
        (
          ingredient
            ? ingredient.ufl *
              component.quantity
            : 0
        )
      )
    },
    0
  )

  const energyDeficit =
    energyNeeds.total - currentEnergy

  if (energyDeficit > 0) {
    const energySource = availableFeeds
      .filter(
        (feed) =>
          feed.type === "concentrate" &&
          feed.ufl > 1.1 &&
          feed.digestibleProtein < 100
      )
      .sort(
        (first, second) =>
          second.ufl - first.ufl
      )[0]

    if (energySource) {
      const energyQuantity =
        energyDeficit / energySource.ufl

      const limitedEnergyQuantity =
        Math.min(
          energyQuantity,
          intakeCapacity * 0.15,
          energySource.availability
        )

      if (limitedEnergyQuantity > 0) {
        optimized.push({
          ingredientId: energySource.id,
          quantity: limitedEnergyQuantity,
        })
      }
    }
  }

  const mineral = availableFeeds.find(
    (feed) => feed.type === "mineral"
  )

  if (mineral) {
    optimized.push({
      ingredientId: mineral.id,
      quantity: Math.min(
        0.12,
        mineral.availability
      ),
    })
  }

  if (Number.isFinite(maxCost)) {
    let currentCost = calculateRationCost(
      optimized,
      availableFeeds
    )

    if (currentCost > maxCost) {
      const reductionFactor =
        maxCost > 0
          ? maxCost / currentCost
          : 0

      return optimized
        .map((component) => ({
          ...component,
          quantity:
            component.quantity *
            reductionFactor,
        }))
        .filter(
          (component) =>
            component.quantity > 0
        )
    }
  }

  return optimized
}
// ==========================================
// حسابات العجول
// ==========================================

export function calculateCalfAgeInDays(
  birthDate: string
): number {
  const birth = new Date(birthDate)
  const now = new Date()
  const differenceInMilliseconds =
    now.getTime() - birth.getTime()

  if (
    Number.isNaN(birth.getTime()) ||
    differenceInMilliseconds < 0
  ) {
    return 0
  }

  return Math.floor(
    differenceInMilliseconds /
      (1000 * 60 * 60 * 24)
  )
}

export function getTargetDailyGainByAge(
  ageInDays: number
): number {
  for (
    const setting of
    DEFAULT_CALF_SETTINGS.TARGET_ADG_BY_AGE
  ) {
    if (ageInDays <= setting.maxAgeDays) {
      return setting.target
    }
  }

  return 0.3
}

export function getTargetWeightByBreed(
  breed: string
): number {
  const breedFactors =
    CALF_STANDARDS.INRA2018
      .BREED_FACTORS as Record<string, number>

  const baseTarget =
    DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D[
      breed as keyof typeof DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D
    ]

  if (baseTarget) {
    return baseTarget
  }

  const breedFactor =
    breedFactors[breed] ?? 1

  return (
    DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D
      .Holstein * breedFactor
  )
}

export function calculateCalfEnergyNeeds(
  calf: Calf
): {
  maintenance: number
  growth: number
  total: number
} {
  const standard =
    CALF_STANDARDS[calf.nutritionStandard]

  const weightFactor = Math.pow(
    Math.max(0, calf.currentWeight),
    0.75
  )

  const maintenance =
    standard.ENERGY.MAINTENANCE_BASE *
    weightFactor

  const growth =
    standard.ENERGY.GROWTH_FACTOR *
    Math.max(0, calf.targetDailyGain)

  return {
    maintenance,
    growth,
    total: maintenance + growth,
  }
}

export function calculateCalfProteinNeeds(
  calf: Calf
): {
  maintenance: number
  growth: number
  total: number
} {
  const standard =
    CALF_STANDARDS[calf.nutritionStandard]

  const weightFactor = Math.pow(
    Math.max(0, calf.currentWeight),
    0.75
  )

  const maintenance =
    standard.PROTEIN.MAINTENANCE_FACTOR *
    weightFactor

  const growth =
    standard.PROTEIN.GROWTH_FACTOR *
    Math.max(0, calf.targetDailyGain)

  return {
    maintenance,
    growth,
    total: maintenance + growth,
  }
}

export function calculateCalfMineralNeeds(
  calf: Calf
): {
  calcium: number
  phosphorus: number
  magnesium: number
} {
  const standard =
    CALF_STANDARDS[calf.nutritionStandard]

  const weightFactor = Math.pow(
    Math.max(0, calf.currentWeight),
    0.75
  )

  const ageInDays =
    calculateCalfAgeInDays(calf.birthDate)

  const isColostrumPeriod = ageInDays <= 3

  const calcium = isColostrumPeriod
    ? standard.MINERALS.CALCIUM
        .COLOSTRUM_DAYS
    : standard.MINERALS.CALCIUM.MAINTENANCE *
        weightFactor +
      standard.MINERALS.CALCIUM.GROWTH *
        Math.max(0, calf.targetDailyGain)

  const phosphorus =
    standard.MINERALS.PHOSPHORUS.MAINTENANCE *
      weightFactor +
    standard.MINERALS.PHOSPHORUS.GROWTH *
      Math.max(0, calf.targetDailyGain)

  const magnesium =
    standard.MINERALS.MAGNESIUM.BASE +
    standard.MINERALS.MAGNESIUM.GROWTH *
      Math.max(0, calf.targetDailyGain)

  return {
    calcium,
    phosphorus,
    magnesium,
  }
}

export function calculateCalfIntakeCapacity(
  calf: Calf
): number {
  const standard =
    CALF_STANDARDS[calf.nutritionStandard]

  const estimatedIntake =
    Math.max(0, calf.currentWeight) *
    standard.INTAKE.DM_FACTOR

  return Math.max(estimatedIntake, 2)
}

export function calculateCurrentADG(
  calf: Calf
): number {
  const history = calf.weightHistory ?? []

  if (history.length < 2) {
    return 0
  }

  const sortedHistory = [...history].sort(
    (first, second) =>
      new Date(first.date).getTime() -
      new Date(second.date).getTime()
  )

  const firstRecord = sortedHistory[0]
  const lastRecord =
    sortedHistory[sortedHistory.length - 1]

  const firstDate = new Date(firstRecord.date)
  const lastDate = new Date(lastRecord.date)

  if (
    Number.isNaN(firstDate.getTime()) ||
    Number.isNaN(lastDate.getTime())
  ) {
    return 0
  }

  const differenceInDays =
    (
      lastDate.getTime() -
      firstDate.getTime()
    ) /
    (1000 * 60 * 60 * 24)

  if (differenceInDays <= 0) {
    return 0
  }

  return (
    lastRecord.weight -
    firstRecord.weight
  ) / differenceInDays
}

export function analyzeCalfGrowth(
  calf: Calf
): CalfGrowthAnalysis {
  const ageInDays =
    calculateCalfAgeInDays(calf.birthDate)

  const energyNeeds =
    calculateCalfEnergyNeeds(calf)

  const proteinNeeds =
    calculateCalfProteinNeeds(calf)

  const mineralNeeds =
    calculateCalfMineralNeeds(calf)

  const intakeCapacity =
    calculateCalfIntakeCapacity(calf)

  const currentADG =
    calculateCurrentADG(calf)

  const targetADG =
    Math.max(0, calf.targetDailyGain)

  const weightProgress =
    calf.targetWeight > 0
      ? (
          calf.currentWeight /
          calf.targetWeight
        ) * 100
      : 0

  const alerts: CalfGrowthAnalysis["alerts"] =
    []

  const recommendations: string[] = []

  if (
    currentADG > 0 &&
    currentADG < targetADG * 0.8
  ) {
    alerts.push({
      type: "warning",
      category: "growth",
      message:
        `Taux de croissance faible: ` +
        `${currentADG.toFixed(2)} kg/jour ` +
        `(objectif: ${targetADG.toFixed(
          2
        )} kg/jour)`,
    })

    recommendations.push(
      "Vérifier l'apport lacté et la qualité de l'aliment de démarrage"
    )
  }

  if (
    calf.targetWeight > 0 &&
    calf.currentWeight <
      calf.targetWeight * 0.95
  ) {
    alerts.push({
      type: "warning",
      category: "weight",
      message:
        `Poids inférieur à l'objectif: ` +
        `${calf.currentWeight.toFixed(
          1
        )} kg vs ` +
        `${calf.targetWeight.toFixed(
          1
        )} kg cible`,
    })

    recommendations.push(
      "Augmenter progressivement l'apport lacté ou la concentration de l'aliment de démarrage"
    )
  }

  const weightHistory =
    calf.weightHistory ?? []

  const lastRecord =
    weightHistory.length > 0
      ? [...weightHistory].sort(
          (first, second) =>
            new Date(second.date).getTime() -
            new Date(first.date).getTime()
        )[0]
      : null

  const lastRecordDate = lastRecord
    ? new Date(lastRecord.date)
    : null

  const daysSinceLastRecord =
    lastRecordDate &&
    !Number.isNaN(lastRecordDate.getTime())
      ? (
          Date.now() -
          lastRecordDate.getTime()
        ) /
        (1000 * 60 * 60 * 24)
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

  if (calf.healthStatus !== "healthy") {
    const severity =
      calf.healthStatus === "critical"
        ? "critical"
        : "warning"

    alerts.push({
      type: severity,
      category: "health",
      message:
        `État de santé: ${calf.healthStatus}`,
    })

    recommendations.push(
      "Consulter un vétérinaire pour un examen de santé"
    )
  }

  const safeTargetDailyGain =
    Math.max(0, calf.targetDailyGain)

  const growthMineralFactor =
    safeTargetDailyGain / 0.5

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
      calcium:
        mineralNeeds.calcium *
        growthMineralFactor,
      phosphorus:
        mineralNeeds.phosphorus *
        growthMineralFactor,
    },

    totals: {
      energy: energyNeeds.total,
      protein: proteinNeeds.total,
      calcium:
        mineralNeeds.calcium +
        mineralNeeds.calcium *
          growthMineralFactor,
      phosphorus:
        mineralNeeds.phosphorus +
        mineralNeeds.phosphorus *
          growthMineralFactor,
      estimatedDMI: intakeCapacity,
    },

    alerts,
    recommendations,
  }
}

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

  if (!calf.birthDate) {
    errors.push(
      "La date de naissance est obligatoire"
    )
  } else {
    const birthDate = new Date(
      `${calf.birthDate}T00:00:00`
    )

    const today = new Date()
    const currentDay = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    )

    if (Number.isNaN(birthDate.getTime())) {
      errors.push(
        "La date de naissance est invalide"
      )
    } else if (birthDate > currentDay) {
      errors.push(
        "La date de naissance ne peut pas être dans le futur"
      )
    }
  }

  if (!(calf.birthWeight > 0)) {
    errors.push(
      "Le poids de naissance doit être supérieur à 0"
    )
  }

  if (!(calf.currentWeight > 0)) {
    errors.push(
      "Le poids actuel doit être supérieur à 0"
    )
  }

  if (
    !(
      calf.targetWeight >
      calf.currentWeight
    )
  ) {
    errors.push(
      "Le poids cible doit être supérieur au poids actuel"
    )
  }

  if (!(calf.targetDailyGain > 0)) {
    errors.push(
      "Le gain quotidien cible doit être supérieur à 0"
    )
  }

  if (!calf.nutritionStandard) {
    errors.push(
      "La méthode de référence est obligatoire"
    )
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

