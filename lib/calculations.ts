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

  return (
    !isHeiferAnimal(cow) &&
    cow.pregnancyStatus !== "dry"
  )
}

// ==========================================
// دوال حماية القيم الرقمية
// ==========================================

function getSafeNumber(
  value: number | undefined,
  fallback = 0
): number {
  return Number.isFinite(value)
    ? Number(value)
    : fallback
}

function getSafeNonNegativeNumber(
  value: number | undefined,
  fallback = 0
): number {
  return Math.max(
    0,
    getSafeNumber(value, fallback)
  )
}

// ==========================================
// حساب العمر بالأشهر
// ==========================================

function calculateAgeInMonths(
  birthDate: string
): number {
  if (!birthDate) return 0

  const birth = new Date(
    `${birthDate}T00:00:00`
  )

  const currentDate = new Date()

  if (Number.isNaN(birth.getTime())) {
    return 0
  }

  let months =
    (currentDate.getFullYear() -
      birth.getFullYear()) *
    12

  months +=
    currentDate.getMonth() -
    birth.getMonth()

  if (
    currentDate.getDate() <
    birth.getDate()
  ) {
    months -= 1
  }

  return Math.max(0, months)
}

// ==========================================
// الزيادة اليومية المستهدفة للعجلة
// ==========================================

function getHeiferTargetDailyGain(
  cow: Cow
): number {
  const enteredTargetDailyGain =
    getSafeNonNegativeNumber(
      cow.targetDailyGain
    )

  if (enteredTargetDailyGain > 0) {
    return enteredTargetDailyGain
  }

  const ageInMonths =
    calculateAgeInMonths(cow.birthDate)

  if (ageInMonths < 6) {
    return INRA_STANDARDS
      .ENERGY_GROWTH
      .TARGET_DAILY_GAIN["0-6"]
  }

  if (ageInMonths < 12) {
    return INRA_STANDARDS
      .ENERGY_GROWTH
      .TARGET_DAILY_GAIN["6-12"]
  }

  return INRA_STANDARDS
    .ENERGY_GROWTH
    .TARGET_DAILY_GAIN["12-24"]
}

// ==========================================
// حساب أيام الحمل
// ==========================================

export function calculateDaysPregnant(
  calvingDate?: string
): number | undefined {
  if (!calvingDate) {
    return undefined
  }

  const calving = new Date(
    `${calvingDate}T00:00:00`
  )

  if (Number.isNaN(calving.getTime())) {
    return undefined
  }

  const currentDate = new Date()

  const today = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    currentDate.getDate()
  )

  const daysUntilCalving = Math.ceil(
    (
      calving.getTime() -
      today.getTime()
    ) /
      86_400_000
  )

  const daysPregnant =
    285 - daysUntilCalving

  // نسمح حتى 300 يوم لإظهار التأخر المتوقع
  return Math.max(
    0,
    Math.min(300, daysPregnant)
  )
}

export function getEffectiveDaysPregnant(
  cow: Cow
): number | undefined {
  if (
    cow.pregnancyStatus !== "pregnant"
  ) {
    return undefined
  }

  if (cow.calvingDate) {
    const calculatedDays =
      calculateDaysPregnant(
        cow.calvingDate
      )

    if (calculatedDays !== undefined) {
      return calculatedDays
    }
  }

  if (
    cow.daysPregnant !== undefined &&
    Number.isFinite(cow.daysPregnant)
  ) {
    return Math.max(
      0,
      Math.min(300, cow.daysPregnant)
    )
  }

  return undefined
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

  const effectiveDaysPregnant =
    getEffectiveDaysPregnant(cow)

  const weight =
    getSafeNonNegativeNumber(
      cow.weight
    )

  const maintenance =
    INRA_STANDARDS
      .ENERGY_MAINTENANCE.BASE +
    INRA_STANDARDS
      .ENERGY_MAINTENANCE
      .WEIGHT_FACTOR *
      weight

  let production = 0

  if (
    !isHeifer &&
    !isDryCow
  ) {
    const milkProduction =
      getSafeNonNegativeNumber(
        cow.dailyMilkProduction
      )

    const milkFat =
      getSafeNumber(cow.milkFat, 4)

    const fatCorrection =
      Math.max(0, milkFat - 4) *
      INRA_STANDARDS
        .ENERGY_PRODUCTION
        .FAT_CORRECTION

    const correctedMilk =
      milkProduction *
      (1 + fatCorrection)

    production =
      correctedMilk *
      INRA_STANDARDS
        .ENERGY_PRODUCTION
        .PER_KG_MILK
  }

  const pregnancy =
    effectiveDaysPregnant !== undefined &&
    effectiveDaysPregnant > 190
      ? INRA_STANDARDS
          .ENERGY_PREGNANCY
          .LAST_2_MONTHS
      : 0

  const growth =
    isHeifer
      ? INRA_STANDARDS
          .ENERGY_GROWTH
          .PER_KG_GAIN *
        getHeiferTargetDailyGain(cow)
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

  const effectiveDaysPregnant =
    getEffectiveDaysPregnant(cow)

  const weight =
    getSafeNonNegativeNumber(
      cow.weight
    )

  const maintenance =
    INRA_STANDARDS
      .PROTEIN_MAINTENANCE.FACTOR *
    Math.pow(
      weight,
      INRA_STANDARDS
        .PROTEIN_MAINTENANCE
        .EXPONENT
    )

  const production =
    !isHeifer && !isDryCow
      ? getSafeNonNegativeNumber(
          cow.dailyMilkProduction
        ) *
        INRA_STANDARDS
          .PROTEIN_PRODUCTION
          .PER_KG_MILK
      : 0

  const pregnancy =
    effectiveDaysPregnant !== undefined &&
    effectiveDaysPregnant > 190
      ? INRA_STANDARDS
          .PROTEIN_PREGNANCY
          .LAST_2_MONTHS
      : 0

  const growth =
    isHeifer
      ? INRA_STANDARDS
          .PROTEIN_GROWTH
          .PER_KG_GAIN *
        getHeiferTargetDailyGain(cow)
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
// حساب سعة الاستهلاك كغ مادة جافة/يوم
// ==========================================

export function calculateIntakeCapacity(
  cow: Cow
): number {
  const standard =
    INRA_STANDARDS.INTAKE_CAPACITY

  const isHeifer =
    isHeiferAnimal(cow)

  const isDryCow =
    isDryCowAnimal(cow)

  const weight =
    getSafeNonNegativeNumber(
      cow.weight
    )

  const bodyConditionScore =
    getSafeNumber(
      cow.bodyConditionScore,
      3
    )

  // منع قيمة شاذة من إفساد الحساب
  const safeBodyConditionScore =
    Math.min(
      5,
      Math.max(1, bodyConditionScore)
    )

  // 1. العجلات
  if (isHeifer) {
    const heiferIntake =
      weight *
      standard.HEIFER_FACTOR

    return Math.max(
      0,
      heiferIntake
    )
  }

  // 2. الأبقار الجافة
  if (isDryCow) {
    const dryCowFactor = 0.02

    const dryBcsCorrection =
      (
        3 -
        safeBodyConditionScore
      ) *
      standard.BCS_FACTOR

    const dryIntake =
      weight *
        dryCowFactor +
      dryBcsCorrection

    return Math.min(
      16,
      Math.max(
        standard.MIN_DMI,
        dryIntake
      )
    )
  }

  // 3. الأبقار الحلوب
  const bodyConditionCorrection =
    (
      3 -
      safeBodyConditionScore
    ) *
    standard.BCS_FACTOR

  const milkProduction =
    getSafeNonNegativeNumber(
      cow.dailyMilkProduction
    )

  const daysInMilk =
    getSafeNonNegativeNumber(
      cow.daysInMilk
    )

  const earlyLactationPenalty =
    Math.max(
      0,
      60 - daysInMilk
    ) *
    standard.DIM_PENALTY

  // الحد من العقوبة لمنع قيمة سالبة
  const safeEarlyLactationPenalty =
    Math.min(
      0.95,
      Math.max(
        0,
        earlyLactationPenalty
      )
    )

  const rawDryMatterIntake =
    weight *
      standard.BODY_WEIGHT_FACTOR +
    milkProduction *
      standard.MILK_FACTOR +
    bodyConditionCorrection

  const correctedDryMatterIntake =
    rawDryMatterIntake *
    (
      1 -
      safeEarlyLactationPenalty
    )

  return Math.min(
    standard.MAX_DMI,
    Math.max(
      standard.MIN_DMI,
      correctedDryMatterIntake
    )
  )
}

// ==========================================
// حساب احتياجات المعادن غرام/يوم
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
    getSafeNonNegativeNumber(
      cow.weight
    )

  if (isHeifer) {
    return {
      calcium:
        INRA_STANDARDS
          .MINERALS.CALCIUM.GROWTH *
        weight,

      phosphorus:
        INRA_STANDARDS
          .MINERALS.PHOSPHORUS.GROWTH *
        weight,

      magnesium:
        INRA_STANDARDS
          .MINERALS.MAGNESIUM.GROWTH *
        weight,
    }
  }

  const milkProduction =
    isDryCow
      ? 0
      : getSafeNonNegativeNumber(
          cow.dailyMilkProduction
        )

  return {
    calcium:
      INRA_STANDARDS
        .MINERALS.CALCIUM
        .MAINTENANCE *
        weight +
      INRA_STANDARDS
        .MINERALS.CALCIUM
        .PRODUCTION *
        milkProduction,

    phosphorus:
      INRA_STANDARDS
        .MINERALS.PHOSPHORUS
        .MAINTENANCE *
        weight +
      INRA_STANDARDS
        .MINERALS.PHOSPHORUS
        .PRODUCTION *
        milkProduction,

    magnesium:
      INRA_STANDARDS
        .MINERALS.MAGNESIUM.MIN +
      INRA_STANDARDS
        .MINERALS.MAGNESIUM
        .PRODUCTION *
        milkProduction,
  }
}

// ==========================================
// تجميع احتياجات المجموعة
// ==========================================

export function getAggregateNeeds(
  cows: Cow[]
) {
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

  if (
    !Array.isArray(cows) ||
    cows.length === 0
  ) {
    return {
      energy,
      protein,
      minerals,
      intakeCapacity,
    }
  }

  cows.forEach((cow) => {
    const cowEnergy =
      calculateEnergyNeeds(cow)

    energy.maintenance +=
      cowEnergy.maintenance
    energy.production +=
      cowEnergy.production
    energy.pregnancy +=
      cowEnergy.pregnancy
    energy.growth +=
      cowEnergy.growth
    energy.total +=
      cowEnergy.total

    const cowProtein =
      calculateProteinNeeds(cow)

    protein.maintenance +=
      cowProtein.maintenance
    protein.production +=
      cowProtein.production
    protein.pregnancy +=
      cowProtein.pregnancy
    protein.growth +=
      cowProtein.growth
    protein.total +=
      cowProtein.total

    const cowMinerals =
      calculateMineralNeeds(cow)

    minerals.calcium +=
      cowMinerals.calcium

    minerals.phosphorus +=
      cowMinerals.phosphorus

    minerals.magnesium +=
      cowMinerals.magnesium

    intakeCapacity +=
      calculateIntakeCapacity(cow)
  })

  return {
    energy,
    protein,
    minerals,
    intakeCapacity,
  }
}

// ==========================================
// قيمة إشغال العليقة
// ==========================================

export function calculateDietFillValue(
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): number {
  let totalDryMatter = 0
  let totalFillUnits = 0

  components.forEach((component) => {
    const ingredient =
      feedLibrary.find(
        (feed) =>
          feed.id ===
          component.ingredientId
      )

    if (!ingredient) return

    const quantity =
      getSafeNonNegativeNumber(
        component.quantity
      )

    if (quantity <= 0) return

    const fallbackFillValue =
      ingredient.type === "forage"
        ? 1
        : ingredient.type ===
            "concentrate"
          ? 0.85
          : 0.05

    const fillValue =
      Math.max(
        0.01,
        getSafeNumber(
          ingredient.fillValue,
          fallbackFillValue
        )
      )

    totalDryMatter += quantity

    totalFillUnits +=
      quantity * fillValue
  })

  if (totalDryMatter <= 0) {
    return 1
  }

  return (
    totalFillUnits /
    totalDryMatter
  )
}

// ==========================================
// سعة الاستهلاك الفعلية حسب إشغال العليقة
// ==========================================

export function calculateActualIntakeCapacity(
  intakeCapacityUEL: number,
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): {
  actualCapacityKg: number
  dietFillValue: number
} {
  const theoreticalCapacity =
    getSafeNonNegativeNumber(
      intakeCapacityUEL
    )

  const dietFillValue =
    calculateDietFillValue(
      components,
      feedLibrary
    )

  const actualCapacityKg =
    theoreticalCapacity > 0 &&
    dietFillValue > 0
      ? theoreticalCapacity /
        dietFillValue
      : theoreticalCapacity

  return {
    actualCapacityKg:
      Math.max(
        0,
        actualCapacityKg
      ),

    dietFillValue,
  }
}
// ==========================================
// التحقق من توازن العليقة
// يدعم بقرة واحدة أو مجموعة أبقار
// ==========================================

export function validateRation(
  targetCows: Cow[],
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
) {
  const warnings: string[] = []
  const recommendations: string[] = []

  let totalDM = 0
  let totalUFL = 0
  let totalPDI = 0
  let totalNDFKg = 0
  let totalCalcium = 0
  let totalPhosphorus = 0
  let forageDryMatter = 0

  const safeTargetCows =
    Array.isArray(targetCows)
      ? targetCows
      : []

  const safeComponents =
    Array.isArray(components)
      ? components
      : []

  const safeFeedLibrary =
    Array.isArray(feedLibrary)
      ? feedLibrary
      : []

  safeComponents.forEach(
    (component) => {
      const ingredient =
        safeFeedLibrary.find(
          (feed) =>
            feed.id ===
            component.ingredientId
        )

      if (!ingredient) {
        warnings.push(
          `⚠️ مكوّن غير موجود في مكتبة الأعلاف: ${component.ingredientId}`
        )
        return
      }

      const dryMatterIntake =
        getSafeNonNegativeNumber(
          component.quantity
        )

      if (dryMatterIntake <= 0) {
        return
      }

      const ufl =
        getSafeNonNegativeNumber(
          ingredient.ufl
        )

      const digestibleProtein =
        getSafeNonNegativeNumber(
          ingredient.digestibleProtein
        )

      const ndf =
        getSafeNonNegativeNumber(
          ingredient.ndf
        )

      const calcium =
        getSafeNonNegativeNumber(
          ingredient.calcium
        )

      const phosphorus =
        getSafeNonNegativeNumber(
          ingredient.phosphorus
        )

      totalDM += dryMatterIntake

      totalUFL +=
        dryMatterIntake * ufl

      totalPDI +=
        dryMatterIntake *
        digestibleProtein

      totalNDFKg +=
        dryMatterIntake *
        ndf /
        100

      totalCalcium +=
        dryMatterIntake *
        calcium

      totalPhosphorus +=
        dryMatterIntake *
        phosphorus

      if (
        ingredient.type === "forage"
      ) {
        forageDryMatter +=
          dryMatterIntake
      }
    }
  )

  const foragePercent =
    totalDM > 0
      ? forageDryMatter /
        totalDM *
        100
      : 0

  const ndfPercent =
    totalDM > 0
      ? totalNDFKg /
        totalDM *
        100
      : 0

  const {
    energy: energyNeeds,
    protein: proteinNeeds,
    minerals: mineralNeeds,
    intakeCapacity:
      theoreticalIntakeCapacity,
  } = getAggregateNeeds(
    safeTargetCows
  )

  const {
    actualCapacityKg:
      actualIntakeCapacity,
    dietFillValue,
  } = calculateActualIntakeCapacity(
    theoreticalIntakeCapacity,
    safeComponents,
    safeFeedLibrary
  )

  // ========================================
  // فحص المدخلات الأساسية
  // ========================================

  if (safeTargetCows.length === 0) {
    warnings.push(
      "⚠️ لم يتم اختيار أي بقرة أو مجموعة"
    )

    recommendations.push(
      "اختر بقرة أو مجموعة إنتاج قبل تحليل العليقة"
    )
  }

  if (totalDM <= 0) {
    warnings.push(
      "⚠️ العليقة فارغة أو جميع الكميات تساوي صفراً"
    )

    recommendations.push(
      "أضف مكونات بكميات مادة جافة أكبر من صفر"
    )
  }

  // ========================================
  // فحص سعة الاستهلاك
  // ========================================

  if (
    totalDM > 0 &&
    actualIntakeCapacity > 0
  ) {
    if (
      totalDM >
      actualIntakeCapacity * 1.1
    ) {
      const excessPercent =
        (
          (
            totalDM -
            actualIntakeCapacity
          ) /
          actualIntakeCapacity
        ) *
        100

      warnings.push(
        `⚠️ العليقة تتجاوز سعة الاستهلاك بنسبة ${excessPercent.toFixed(
          1
        )}% (${totalDM.toFixed(
          1
        )} مقابل ${actualIntakeCapacity.toFixed(
          1
        )} كغ MS)`
      )

      recommendations.push(
        "قلل الأعلاف مرتفعة الإشغال أو ارفع الكثافة الغذائية للعليقة تدريجياً"
      )
    } else if (
      totalDM <
      actualIntakeCapacity * 0.85
    ) {
      const unusedCapacity =
        actualIntakeCapacity -
        totalDM

      warnings.push(
        `⚠️ سعة استهلاك غير مستغلة: ${unusedCapacity.toFixed(
          1
        )} كغ MS تقريباً`
      )

      recommendations.push(
        "راجع الكميات لاستغلال سعة الاستهلاك دون تجاوز احتياجات الحيوان"
      )
    }
  }

  if (dietFillValue > 1.15) {
    warnings.push(
      `⚠️ قيمة إشغال العليقة مرتفعة: ${dietFillValue.toFixed(
        2
      )} UEL/kg MS`
    )

    recommendations.push(
      "قلل التبن أو الأعلاف منخفضة الهضم واستبدل جزءاً منها بعلف أفضل جودة"
    )
  }

  if (
    dietFillValue > 0 &&
    dietFillValue < 0.65
  ) {
    warnings.push(
      `⚠️ قيمة إشغال العليقة منخفضة جداً: ${dietFillValue.toFixed(
        2
      )} UEL/kg MS`
    )

    recommendations.push(
      "تحقق من نسبة المركزات والمكملات وحافظ على كمية كافية من الأعلاف الخشنة"
    )
  }

  // ========================================
  // توازن الطاقة
  // ========================================

  const energyBalance =
    energyNeeds.total > 0
      ? (
          (
            totalUFL -
            energyNeeds.total
          ) /
          energyNeeds.total
        ) *
        100
      : 0

  if (
    energyNeeds.total > 0 &&
    energyBalance < -5
  ) {
    warnings.push(
      `⚠️ نقص في الطاقة ${Math.abs(
        energyBalance
      ).toFixed(
        1
      )}% (${totalUFL.toFixed(
        1
      )} مقابل ${energyNeeds.total.toFixed(
        1
      )} UFL)`
    )

    if (
      energyNeeds.maintenance > 0
    ) {
      warnings.push(
        `• الصيانة: ${energyNeeds.maintenance.toFixed(
          1
        )} UFL`
      )
    }

    if (
      energyNeeds.production > 0
    ) {
      warnings.push(
        `• إنتاج الحليب: ${energyNeeds.production.toFixed(
          1
        )} UFL`
      )
    }

    if (
      energyNeeds.pregnancy > 0
    ) {
      warnings.push(
        `• الحمل: ${energyNeeds.pregnancy.toFixed(
          1
        )} UFL`
      )
    }

    if (energyNeeds.growth > 0) {
      warnings.push(
        `• النمو: ${energyNeeds.growth.toFixed(
          1
        )} UFL`
      )
    }

    recommendations.push(
      "زد مصادر الطاقة تدريجياً مع الحفاظ على مستوى الألياف المناسب"
    )
  } else if (
    energyNeeds.total > 0 &&
    energyBalance > 10
  ) {
    warnings.push(
      `⚠️ فائض في الطاقة ${energyBalance.toFixed(
        1
      )}%`
    )

    recommendations.push(
      "قلل المركزات الطاقية الزائدة أو أعد توزيع مكونات العليقة"
    )
  }

  // ========================================
  // توازن البروتين
  // ========================================

  const proteinBalance =
    proteinNeeds.total > 0
      ? (
          (
            totalPDI -
            proteinNeeds.total
          ) /
          proteinNeeds.total
        ) *
        100
      : 0

  if (
    proteinNeeds.total > 0 &&
    proteinBalance < -5
  ) {
    warnings.push(
      `⚠️ نقص في البروتين ${Math.abs(
        proteinBalance
      ).toFixed(
        1
      )}% (${totalPDI.toFixed(
        0
      )} مقابل ${proteinNeeds.total.toFixed(
        0
      )} g PDI)`
    )

    if (
      proteinNeeds.maintenance > 0
    ) {
      warnings.push(
        `• الصيانة: ${proteinNeeds.maintenance.toFixed(
          0
        )} g PDI`
      )
    }

    if (
      proteinNeeds.production > 0
    ) {
      warnings.push(
        `• إنتاج الحليب: ${proteinNeeds.production.toFixed(
          0
        )} g PDI`
      )
    }

    if (
      proteinNeeds.pregnancy > 0
    ) {
      warnings.push(
        `• الحمل: ${proteinNeeds.pregnancy.toFixed(
          0
        )} g PDI`
      )
    }

    if (
      proteinNeeds.growth > 0
    ) {
      warnings.push(
        `• النمو: ${proteinNeeds.growth.toFixed(
          0
        )} g PDI`
      )
    }

    recommendations.push(
      "أضف مصدراً بروتينياً مناسباً مثل كسبة الصويا أو البرسيم وفق العجز"
    )
  } else if (
    proteinNeeds.total > 0 &&
    proteinBalance > 15
  ) {
    warnings.push(
      `⚠️ فائض في البروتين ${proteinBalance.toFixed(
        1
      )}%`
    )

    recommendations.push(
      "قلل مصادر البروتين الزائدة لتقليل التكلفة والفائض الغذائي"
    )
  }

  // ========================================
  // فحص الألياف NDF
  // ========================================

  if (totalDM > 0) {
    if (
      ndfPercent <
      INRA_STANDARDS
        .FIBER.NDF_MIN
    ) {
      warnings.push(
        `⚠️ NDF منخفض: ${ndfPercent.toFixed(
          1
        )}% مقابل الحد الأدنى ${
          INRA_STANDARDS
            .FIBER.NDF_MIN
        }%`
      )

      recommendations.push(
        "زد الأعلاف الخشنة الليفية تدريجياً للمساعدة في حماية الكرش"
      )
    } else if (
      ndfPercent >
      INRA_STANDARDS
        .FIBER.NDF_MAX
    ) {
      warnings.push(
        `⚠️ NDF مرتفع: ${ndfPercent.toFixed(
          1
        )}% مقابل الحد الأعلى ${
          INRA_STANDARDS
            .FIBER.NDF_MAX
        }%`
      )

      recommendations.push(
        "استبدل جزءاً من العلف شديد الألياف بمكونات أعلى هضماً"
      )
    }

    if (
      foragePercent <
      INRA_STANDARDS
        .FIBER.FORAGE_MIN
    ) {
      warnings.push(
        `⚠️ نسبة الأعلاف الخشنة منخفضة: ${foragePercent.toFixed(
          1
        )}% مقابل الحد الأدنى ${
          INRA_STANDARDS
            .FIBER.FORAGE_MIN
        }%`
      )

      recommendations.push(
        "زد نسبة الأعلاف الخشنة في المادة الجافة للعليقة"
      )
    }
  }

  // ========================================
  // فحص الكالسيوم
  // ========================================

  const calciumBalance =
    mineralNeeds.calcium > 0
      ? (
          (
            totalCalcium -
            mineralNeeds.calcium
          ) /
          mineralNeeds.calcium
        ) *
        100
      : 0

  if (
    mineralNeeds.calcium > 0 &&
    calciumBalance < -10
  ) {
    warnings.push(
      `⚠️ نقص في الكالسيوم (${totalCalcium.toFixed(
        1
      )} مقابل ${mineralNeeds.calcium.toFixed(
        1
      )} g)`
    )

    recommendations.push(
      "راجع مصدر الكالسيوم واختر مكملاً معدنياً مناسباً حسب العجز"
    )
  } else if (
    mineralNeeds.calcium > 0 &&
    calciumBalance > 30
  ) {
    warnings.push(
      `⚠️ فائض في الكالسيوم ${calciumBalance.toFixed(
        1
      )}%`
    )
  }

  // ========================================
  // فحص الفوسفور
  // ========================================

  const phosphorusBalance =
    mineralNeeds.phosphorus > 0
      ? (
          (
            totalPhosphorus -
            mineralNeeds.phosphorus
          ) /
          mineralNeeds.phosphorus
        ) *
        100
      : 0

  if (
    mineralNeeds.phosphorus > 0 &&
    phosphorusBalance < -10
  ) {
    warnings.push(
      `⚠️ نقص في الفوسفور (${totalPhosphorus.toFixed(
        1
      )} مقابل ${mineralNeeds.phosphorus.toFixed(
        1
      )} g)`
    )

    recommendations.push(
      "راجع مصدر الفوسفور واختر مكملاً معدنياً مناسباً حسب العجز"
    )
  } else if (
    mineralNeeds.phosphorus > 0 &&
    phosphorusBalance > 30
  ) {
    warnings.push(
      `⚠️ فائض في الفوسفور ${phosphorusBalance.toFixed(
        1
      )}%`
    )
  }

  // ========================================
  // فحص نسبة Ca:P
  // ========================================

  const calciumToPhosphorus =
    totalPhosphorus > 0
      ? totalCalcium /
        totalPhosphorus
      : 0

  const hasInvalidMineralRatio =
    totalPhosphorus > 0 &&
    (
      calciumToPhosphorus <
        INRA_STANDARDS
          .MINERALS.RATIOS
          .CA_TO_P_MIN ||
      calciumToPhosphorus >
        INRA_STANDARDS
          .MINERALS.RATIOS
          .CA_TO_P_MAX
    )

  if (hasInvalidMineralRatio) {
    warnings.push(
      `⚠️ نسبة Ca:P غير متوازنة (${calciumToPhosphorus.toFixed(
        2
      )} مقابل المثلى ${
        INRA_STANDARDS
          .MINERALS.RATIOS
          .CA_TO_P_OPTIMAL
      })`
    )

    recommendations.push(
      "اضبط مصادر الكالسيوم والفوسفور للوصول إلى نسبة أكثر توازناً"
    )
  }

  // ========================================
  // تحديد حالة التوازن
  // ========================================

  const isBalanced =
    safeTargetCows.length > 0 &&
    totalDM > 0 &&
    actualIntakeCapacity > 0 &&
    totalDM <=
      actualIntakeCapacity * 1.1 &&
    totalDM >=
      actualIntakeCapacity * 0.85 &&
    energyBalance >= -5 &&
    energyBalance <= 10 &&
    proteinBalance >= -5 &&
    proteinBalance <= 15 &&
    ndfPercent >=
      INRA_STANDARDS
        .FIBER.NDF_MIN &&
    ndfPercent <=
      INRA_STANDARDS
        .FIBER.NDF_MAX &&
    foragePercent >=
      INRA_STANDARDS
        .FIBER.FORAGE_MIN &&
    calciumBalance >= -10 &&
    phosphorusBalance >= -10 &&
    !hasInvalidMineralRatio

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
    mineralNeeds,

    intakeCapacity:
      actualIntakeCapacity,

    intakeCapacityUEL:
      theoreticalIntakeCapacity,

    dietFillValue,
    energyBalance,
    proteinBalance,
    calciumBalance,
    phosphorusBalance,
    calciumToPhosphorus,

    isBalanced,

    warnings:
      Array.from(
        new Set(warnings)
      ),

    recommendations:
      Array.from(
        new Set(recommendations)
      ),
  }
}

// ==========================================
// حساب تكلفة العليقة
// ==========================================

export function calculateRationCost(
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): number {
  if (
    !Array.isArray(components) ||
    !Array.isArray(feedLibrary)
  ) {
    return 0
  }

  return components.reduce(
    (
      totalCost,
      component
    ) => {
      const ingredient =
        feedLibrary.find(
          (feed) =>
            feed.id ===
            component.ingredientId
        )

      if (!ingredient) {
        return totalCost
      }

      const quantity =
        getSafeNonNegativeNumber(
          component.quantity
        )

      const price =
        getSafeNonNegativeNumber(
          ingredient.price
        )

      return (
        totalCost +
        quantity * price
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
    !isLactatingCowAnimal(cow)
  ) {
    return 0
  }

  const a = 15
  const b = 0.2
  const c = 0.004

  const daysInMilk =
    Math.max(
      1,
      getSafeNonNegativeNumber(
        cow.daysInMilk,
        1
      )
    )

  const woodCurve =
    a *
    Math.pow(daysInMilk, b) *
    Math.exp(
      -c * daysInMilk
    )

  const breedFactor =
    BREED_FACTORS[
      cow.breed as keyof typeof BREED_FACTORS
    ]?.milkPotential ?? 1

  const bodyConditionScore =
    Math.min(
      5,
      Math.max(
        1,
        getSafeNumber(
          cow.bodyConditionScore,
          2.75
        )
      )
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
    Math.min(
      100,
      getSafeNonNegativeNumber(
        rationQuality
      )
    )

  const rationCorrection =
    safeRationQuality / 100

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

  return Number.isFinite(prediction)
    ? Math.max(0, prediction)
    : 0
}
// ==========================================
// تحسين أولي للعليقة
// ==========================================

export function optimizeRation(
  targetCows: Cow[],
  feedLibrary: FeedIngredient[],
  maxCost: number = Infinity
): RationComponent[] {
  const safeTargetCows =
    Array.isArray(targetCows)
      ? targetCows
      : []

  const safeFeedLibrary =
    Array.isArray(feedLibrary)
      ? feedLibrary
      : []

  if (
    safeTargetCows.length === 0 ||
    safeFeedLibrary.length === 0
  ) {
    return []
  }

  const {
    energy: energyNeeds,
    protein: proteinNeeds,
    minerals: mineralNeeds,
    intakeCapacity,
  } = getAggregateNeeds(
    safeTargetCows
  )

  if (intakeCapacity <= 0) {
    return []
  }

  const availableFeeds =
    safeFeedLibrary.filter(
      (feed) =>
        getSafeNonNegativeNumber(
          feed.availability
        ) > 0 &&
        getSafeNumber(
          feed.price,
          -1
        ) >= 0
    )

  if (availableFeeds.length === 0) {
    return []
  }

  const optimized:
    RationComponent[] = []

  const getUsedQuantity = (
    ingredientId: string
  ): number => {
    return optimized
      .filter(
        (component) =>
          component.ingredientId ===
          ingredientId
      )
      .reduce(
        (total, component) =>
          total +
          getSafeNonNegativeNumber(
            component.quantity
          ),
        0
      )
  }

  const getRemainingAvailability = (
    ingredient: FeedIngredient
  ): number => {
    return Math.max(
      0,
      getSafeNonNegativeNumber(
        ingredient.availability
      ) -
      getUsedQuantity(ingredient.id)
    )
  }

  const addComponent = (
    ingredient: FeedIngredient,
    requestedQuantity: number
  ) => {
    const quantity = Math.min(
      getSafeNonNegativeNumber(
        requestedQuantity
      ),
      getRemainingAvailability(
        ingredient
      )
    )

    if (quantity <= 0) return

    const existingComponent =
      optimized.find(
        (component) =>
          component.ingredientId ===
          ingredient.id
      )

    if (existingComponent) {
      existingComponent.quantity +=
        quantity
    } else {
      optimized.push({
        ingredientId:
          ingredient.id,
        quantity,
      })
    }
  }

  const calculateTotals = () => {
    return optimized.reduce(
      (
        totals,
        component
      ) => {
        const ingredient =
          availableFeeds.find(
            (feed) =>
              feed.id ===
              component.ingredientId
          )

        if (!ingredient) {
          return totals
        }

        const quantity =
          getSafeNonNegativeNumber(
            component.quantity
          )

        totals.dryMatter += quantity

        totals.energy +=
          quantity *
          getSafeNonNegativeNumber(
            ingredient.ufl
          )

        totals.protein +=
          quantity *
          getSafeNonNegativeNumber(
            ingredient.digestibleProtein
          )

        totals.calcium +=
          quantity *
          getSafeNonNegativeNumber(
            ingredient.calcium
          )

        totals.phosphorus +=
          quantity *
          getSafeNonNegativeNumber(
            ingredient.phosphorus
          )

        totals.magnesium +=
          quantity *
          getSafeNonNegativeNumber(
            ingredient.magnesium
          )

        return totals
      },
      {
        dryMatter: 0,
        energy: 0,
        protein: 0,
        calcium: 0,
        phosphorus: 0,
        magnesium: 0,
      }
    )
  }

  // ========================================
  // 1. اختيار العلف الخشن الأساسي
  // ========================================

  const mainForage =
    availableFeeds
      .filter(
        (feed) =>
          feed.type === "forage" &&
          getSafeNonNegativeNumber(
            feed.ufl
          ) > 0
      )
      .sort(
        (first, second) => {
          const firstScore =
            getSafeNonNegativeNumber(
              first.ufl
            ) /
            Math.max(
              0.01,
              getSafeNonNegativeNumber(
                first.fillValue,
                1
              )
            )

          const secondScore =
            getSafeNonNegativeNumber(
              second.ufl
            ) /
            Math.max(
              0.01,
              getSafeNonNegativeNumber(
                second.fillValue,
                1
              )
            )

          return (
            secondScore -
            firstScore
          )
        }
      )[0]

  if (mainForage) {
    const forageTarget =
      intakeCapacity * 0.65

    addComponent(
      mainForage,
      forageTarget
    )
  }

  // ========================================
  // 2. إضافة مصدر بروتين
  // ========================================

  let currentTotals =
    calculateTotals()

  const proteinDeficit =
    Math.max(
      0,
      proteinNeeds.total -
      currentTotals.protein
    )

  if (proteinDeficit > 0) {
    const proteinSource =
      availableFeeds
        .filter(
          (feed) =>
            (
              feed.type ===
                "concentrate" ||
              feed.type ===
                "supplement"
            ) &&
            getSafeNonNegativeNumber(
              feed.digestibleProtein
            ) > 0
        )
        .sort(
          (first, second) => {
            const firstValue =
              getSafeNonNegativeNumber(
                first.digestibleProtein
              ) /
              Math.max(
                0.01,
                getSafeNonNegativeNumber(
                  first.price,
                  0.01
                )
              )

            const secondValue =
              getSafeNonNegativeNumber(
                second.digestibleProtein
              ) /
              Math.max(
                0.01,
                getSafeNonNegativeNumber(
                  second.price,
                  0.01
                )
              )

            return (
              secondValue -
              firstValue
            )
          }
        )[0]

    if (proteinSource) {
      const proteinDensity =
        getSafeNonNegativeNumber(
          proteinSource
            .digestibleProtein
        )

      const remainingCapacity =
        Math.max(
          0,
          intakeCapacity -
          currentTotals.dryMatter
        )

      const requiredQuantity =
        proteinDensity > 0
          ? proteinDeficit /
            proteinDensity
          : 0

      addComponent(
        proteinSource,
        Math.min(
          requiredQuantity,
          intakeCapacity * 0.2,
          remainingCapacity
        )
      )
    }
  }

  // ========================================
  // 3. إضافة مصدر طاقة
  // ========================================

  currentTotals =
    calculateTotals()

  const energyDeficit =
    Math.max(
      0,
      energyNeeds.total -
      currentTotals.energy
    )

  if (energyDeficit > 0) {
    const energySource =
      availableFeeds
        .filter(
          (feed) =>
            (
              feed.type ===
                "concentrate" ||
              feed.type ===
                "supplement"
            ) &&
            getSafeNonNegativeNumber(
              feed.ufl
            ) > 0
        )
        .sort(
          (first, second) => {
            const firstValue =
              getSafeNonNegativeNumber(
                first.ufl
              ) /
              Math.max(
                0.01,
                getSafeNonNegativeNumber(
                  first.price,
                  0.01
                )
              )

            const secondValue =
              getSafeNonNegativeNumber(
                second.ufl
              ) /
              Math.max(
                0.01,
                getSafeNonNegativeNumber(
                  second.price,
                  0.01
                )
              )

            return (
              secondValue -
              firstValue
            )
          }
        )[0]

    if (energySource) {
      const energyDensity =
        getSafeNonNegativeNumber(
          energySource.ufl
        )

      const remainingCapacity =
        Math.max(
          0,
          intakeCapacity -
          currentTotals.dryMatter
        )

      const requiredQuantity =
        energyDensity > 0
          ? energyDeficit /
            energyDensity
          : 0

      addComponent(
        energySource,
        Math.min(
          requiredQuantity,
          intakeCapacity * 0.15,
          remainingCapacity
        )
      )
    }
  }

  // ========================================
  // 4. اختيار المكمل المعدني حسب العجز
  // ========================================

  currentTotals =
    calculateTotals()

  const calciumDeficit =
    Math.max(
      0,
      mineralNeeds.calcium -
      currentTotals.calcium
    )

  const phosphorusDeficit =
    Math.max(
      0,
      mineralNeeds.phosphorus -
      currentTotals.phosphorus
    )

  const magnesiumDeficit =
    Math.max(
      0,
      mineralNeeds.magnesium -
      currentTotals.magnesium
    )

  const mineralFeeds =
    availableFeeds.filter(
      (feed) =>
        feed.type === "mineral"
    )

  if (
    mineralFeeds.length > 0 &&
    (
      calciumDeficit > 0 ||
      phosphorusDeficit > 0 ||
      magnesiumDeficit > 0
    )
  ) {
    const selectedMineral =
      [...mineralFeeds]
        .sort(
          (first, second) => {
            const getMineralScore = (
              feed: FeedIngredient
            ) => {
              const calciumScore =
                mineralNeeds.calcium > 0
                  ? (
                      calciumDeficit /
                      mineralNeeds.calcium
                    ) *
                    getSafeNonNegativeNumber(
                      feed.calcium
                    )
                  : 0

              const phosphorusScore =
                mineralNeeds.phosphorus > 0
                  ? (
                      phosphorusDeficit /
                      mineralNeeds.phosphorus
                    ) *
                    getSafeNonNegativeNumber(
                      feed.phosphorus
                    )
                  : 0

              const magnesiumScore =
                mineralNeeds.magnesium > 0
                  ? (
                      magnesiumDeficit /
                      mineralNeeds.magnesium
                    ) *
                    getSafeNonNegativeNumber(
                      feed.magnesium
                    )
                  : 0

              return (
                calciumScore +
                phosphorusScore +
                magnesiumScore
              )
            }

            return (
              getMineralScore(second) -
              getMineralScore(first)
            )
          }
        )[0]

    if (selectedMineral) {
      const calciumQuantity =
        calciumDeficit > 0 &&
        selectedMineral.calcium > 0
          ? calciumDeficit /
            selectedMineral.calcium
          : 0

      const phosphorusQuantity =
        phosphorusDeficit > 0 &&
        selectedMineral.phosphorus > 0
          ? phosphorusDeficit /
            selectedMineral.phosphorus
          : 0

      const magnesiumQuantity =
        magnesiumDeficit > 0 &&
        selectedMineral.magnesium > 0
          ? magnesiumDeficit /
            selectedMineral.magnesium
          : 0

      const requiredQuantity =
        Math.max(
          calciumQuantity,
          phosphorusQuantity,
          magnesiumQuantity
        )

      const maximumMineralQuantity =
        0.15 *
        safeTargetCows.length

      addComponent(
        selectedMineral,
        Math.min(
          requiredQuantity,
          maximumMineralQuantity
        )
      )
    }
  }

  // ========================================
  // 5. عدم تجاوز سعة الاستهلاك
  // ========================================

  const intakeValidation =
    validateRation(
      safeTargetCows,
      optimized,
      availableFeeds
    )

  if (
    intakeValidation.totalDM >
      intakeValidation.intakeCapacity &&
    intakeValidation.intakeCapacity > 0
  ) {
    const scaleFactor =
      intakeValidation
        .intakeCapacity /
      intakeValidation.totalDM

    optimized.forEach(
      (component) => {
        component.quantity =
          Math.max(
            0,
            component.quantity *
            scaleFactor
          )
      }
    )
  }

  // ========================================
  // 6. تطبيق حد التكلفة
  // ========================================

  const safeMaximumCost =
    Number.isFinite(maxCost)
      ? Math.max(0, maxCost)
      : Infinity

  const currentCost =
    calculateRationCost(
      optimized,
      availableFeeds
    )

  if (
    Number.isFinite(
      safeMaximumCost
    ) &&
    currentCost >
      safeMaximumCost &&
    currentCost > 0
  ) {
    const costScaleFactor =
      safeMaximumCost /
      currentCost

    optimized.forEach(
      (component) => {
        component.quantity =
          Math.max(
            0,
            component.quantity *
            costScaleFactor
          )
      }
    )
  }

  return optimized.filter(
    (component) =>
      component.quantity > 0
  )
}

// ==========================================
// حسابات العجول
// ==========================================

export function calculateCalfAgeInDays(
  birthDate: string
): number {
  if (!birthDate) return 0

  const birth = new Date(
    `${birthDate}T00:00:00`
  )

  if (
    Number.isNaN(
      birth.getTime()
    )
  ) {
    return 0
  }

  const currentDate = new Date()

  const today = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    currentDate.getDate()
  )

  const differenceInMilliseconds =
    today.getTime() -
    birth.getTime()

  if (
    differenceInMilliseconds < 0
  ) {
    return 0
  }

  return Math.floor(
    differenceInMilliseconds /
    86_400_000
  )
}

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
      return setting.target
    }
  }

  return 0.3
}

export function getTargetWeightByBreed(
  breed: string
): number {
  const targetWeights =
    DEFAULT_CALF_SETTINGS
      .TARGET_WEIGHT_365D

  const baseTarget =
    targetWeights[
      breed as keyof typeof targetWeights
    ]

  if (
    Number.isFinite(baseTarget) &&
    baseTarget > 0
  ) {
    return baseTarget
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
      breedFactors[breed],
      1
    )

  return (
    targetWeights.Holstein *
    breedFactor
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
    Math.pow(
      currentWeight,
      0.75
    )

  const maintenance =
    standard.ENERGY
      .MAINTENANCE_BASE *
    metabolicWeight

  const growth =
    standard.ENERGY
      .GROWTH_FACTOR *
    targetDailyGain

  return {
    maintenance,
    growth,
    total:
      maintenance + growth,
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
    Math.pow(
      currentWeight,
      0.75
    )

  const maintenance =
    standard.PROTEIN
      .MAINTENANCE_FACTOR *
    metabolicWeight

  const growth =
    standard.PROTEIN
      .GROWTH_FACTOR *
    targetDailyGain

  return {
    maintenance,
    growth,
    total:
      maintenance + growth,
  }
}

export function calculateCalfMineralNeeds(
  calf: Calf
) {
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
    Math.pow(
      currentWeight,
      0.75
    )

  const ageInDays =
    calculateCalfAgeInDays(
      calf.birthDate
    )

  const isColostrumPeriod =
    ageInDays <= 3

  const maintenanceCalcium =
    isColostrumPeriod
      ? standard.MINERALS
          .CALCIUM
          .COLOSTRUM_DAYS
      : standard.MINERALS
          .CALCIUM
          .MAINTENANCE *
        metabolicWeight

  const growthCalcium =
    isColostrumPeriod
      ? 0
      : standard.MINERALS
          .CALCIUM.GROWTH *
        targetDailyGain

  const maintenancePhosphorus =
    standard.MINERALS
      .PHOSPHORUS
      .MAINTENANCE *
    metabolicWeight

  const growthPhosphorus =
    standard.MINERALS
      .PHOSPHORUS.GROWTH *
    targetDailyGain

  const maintenanceMagnesium =
    standard.MINERALS
      .MAGNESIUM.BASE

  const growthMagnesium =
    standard.MINERALS
      .MAGNESIUM.GROWTH *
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

  const estimatedIntake =
    currentWeight *
    standard.INTAKE.DM_FACTOR

  return currentWeight > 0
    ? Math.max(
        estimatedIntake,
        0.1
      )
    : 0
}

export function calculateCurrentADG(
  calf: Calf
): number {
  const validHistory =
    (calf.weightHistory ?? [])
      .filter((record) => {
        const date =
          new Date(record.date)

        return (
          Number.isFinite(
            record.weight
          ) &&
          record.weight > 0 &&
          !Number.isNaN(
            date.getTime()
          )
        )
      })
      .sort(
        (first, second) =>
          new Date(
            first.date
          ).getTime() -
          new Date(
            second.date
          ).getTime()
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
      validHistory.length - 1
    ]

  const differenceInDays =
    (
      new Date(
        lastRecord.date
      ).getTime() -
      new Date(
        firstRecord.date
      ).getTime()
    ) /
    86_400_000

  if (differenceInDays <= 0) {
    return 0
  }

  return (
    lastRecord.weight -
    firstRecord.weight
  ) /
  differenceInDays
}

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
    calculateCurrentADG(calf)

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
      ? Math.min(
          100,
          currentWeight /
          targetWeight *
          100
        )
      : 0

  const expectedWeight =
    birthWeight +
    ageInDays *
    targetADG

  const alerts:
    CalfGrowthAnalysis["alerts"] = []

  const recommendations:
    string[] = []

  if (
    currentADG < 0
  ) {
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
      targetADG * 0.8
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
      expectedWeight * 0.95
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

  const lastValidRecord =
    [...(calf.weightHistory ?? [])]
      .filter((record) => {
        const date =
          new Date(record.date)

        return (
          Number.isFinite(
            record.weight
          ) &&
          record.weight > 0 &&
          !Number.isNaN(
            date.getTime()
          )
        )
      })
      .sort(
        (first, second) =>
          new Date(
            second.date
          ).getTime() -
          new Date(
            first.date
          ).getTime()
      )[0]

  const daysSinceLastRecord =
    lastValidRecord
      ? (
          Date.now() -
          new Date(
            lastValidRecord.date
          ).getTime()
        ) /
        86_400_000
      : Infinity

  if (
    !lastValidRecord ||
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
          .maintenance.calcium,

      phosphorus:
        mineralNeeds
          .maintenance.phosphorus,
    },

    growth: {
      energy:
        energyNeeds.growth,

      protein:
        proteinNeeds.growth,

      calcium:
        mineralNeeds
          .growth.calcium,

      phosphorus:
        mineralNeeds
          .growth.phosphorus,
    },

    totals: {
      energy:
        energyNeeds.total,

      protein:
        proteinNeeds.total,

      calcium:
        mineralNeeds
          .total.calcium,

      phosphorus:
        mineralNeeds
          .total.phosphorus,

      estimatedDMI:
        intakeCapacity,
    },

    alerts,

    recommendations:
      Array.from(
        new Set(recommendations)
      ),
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

    const currentDate =
      new Date()

    const today =
      new Date(
        currentDate.getFullYear(),
        currentDate.getMonth(),
        currentDate.getDate()
      )

    if (
      Number.isNaN(
        birthDate.getTime()
      )
    ) {
      errors.push(
        "La date de naissance est invalide"
      )
    } else if (
      birthDate > today
    ) {
      errors.push(
        "La date de naissance ne peut pas être dans le futur"
      )
    }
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

  return errors
}

export function getNutritionStandardLabel(
  standard: NutritionStandard
): string {
  return standard === "INRA2018"
    ? "INRA 2018"
    : "NRC 2001"
}
