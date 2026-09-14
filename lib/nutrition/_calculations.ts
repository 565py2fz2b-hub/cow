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
} from "@/data/nutrition"

// ==========================================
// أنواع تحليل إدارة المجموعات
// ==========================================

export interface AllotmentAnalysis {
  shouldWarn: boolean

  animalCount: number
  heiferCount: number
  dryCowCount: number
  lactatingCowCount: number
  closeUpCount: number

  minimumAgeMonths?: number
  maximumAgeMonths?: number
  ageGapMonths: number

  hasYoungHeifers: boolean
  hasOlderHeifers: boolean
  hasCloseUpAnimals: boolean
  hasMixedPhysiologicalStages: boolean

  warnings: string[]
  recommendations: string[]
}

// ==========================================
// ثوابت داخلية للحسابات
// ==========================================

const DAYS_IN_MILLISECOND =
  86_400_000

const DEFAULT_GESTATION_DAYS =
  285

const MAX_REPORTED_PREGNANCY_DAYS =
  300

const CLOSE_UP_DAYS_BEFORE_CALVING =
  30

const CLOSE_UP_PREGNANCY_DAY =
  DEFAULT_GESTATION_DAYS -
  CLOSE_UP_DAYS_BEFORE_CALVING

const YOUNG_HEIFER_MIN_MONTHS =
  8

const YOUNG_HEIFER_MAX_MONTHS =
  12

const OLDER_HEIFER_MIN_MONTHS =
  18

const MAX_RECOMMENDED_AGE_GAP_MONTHS =
  8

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

// ==========================================
// حماية القيم الرقمية
// ==========================================

function getSafeNumber(
  value: number | undefined | null,
  fallback = 0
): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return fallback
  }

  return value
}

function getSafeNonNegativeNumber(
  value: number | undefined | null,
  fallback = 0
): number {
  return Math.max(
    0,
    getSafeNumber(
      value,
      fallback
    )
  )
}

function clampNumber(
  value: number,
  minimum: number,
  maximum: number
): number {
  return Math.min(
    maximum,
    Math.max(
      minimum,
      value
    )
  )
}

function getSafeWeight(
  cow: Cow
): number {
  return getSafeNonNegativeNumber(
    cow.weight
  )
}

function getSafeMilkProduction(
  cow: Cow
): number {
  return getSafeNonNegativeNumber(
    cow.dailyMilkProduction
  )
}

function getSafeBodyConditionScore(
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
// معالجة التواريخ محليًا
// ==========================================

function parseLocalDate(
  dateValue?: string
): Date | null {
  if (!dateValue) {
    return null
  }

  const date =
    new Date(
      `${dateValue}T00:00:00`
    )

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return null
  }

  return date
}

function getTodayAtMidnight(): Date {
  const today =
    new Date()

  return new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  )
}

// ==========================================
// العمر بالأشهر
// ==========================================

export function calculateCowAgeInMonths(
  birthDate?: string
): number | undefined {
  const birth =
    parseLocalDate(
      birthDate
    )

  if (!birth) {
    return undefined
  }

  const today =
    getTodayAtMidnight()

  if (birth > today) {
    return undefined
  }

  let months =
    (
      today.getFullYear() -
      birth.getFullYear()
    ) *
    12

  months +=
    today.getMonth() -
    birth.getMonth()

  if (
    today.getDate() <
    birth.getDate()
  ) {
    months -= 1
  }

  return Math.max(
    0,
    months
  )
}

// ==========================================
// الأيام المتبقية حتى الولادة
// ==========================================

export function calculateDaysUntilCalving(
  calvingDate?: string
): number | undefined {
  const expectedCalvingDate =
    parseLocalDate(
      calvingDate
    )

  if (!expectedCalvingDate) {
    return undefined
  }

  const today =
    getTodayAtMidnight()

  const difference =
    Math.ceil(
      (
        expectedCalvingDate.getTime() -
        today.getTime()
      ) /
      DAYS_IN_MILLISECOND
    )

  if (
    !Number.isFinite(
      difference
    )
  ) {
    return undefined
  }

  return difference
}

// ==========================================
// أيام الحمل
// ==========================================

export function calculateDaysPregnant(
  calvingDate?: string
): number | undefined {
  const daysUntilCalving =
    calculateDaysUntilCalving(
      calvingDate
    )

  if (
    daysUntilCalving === undefined
  ) {
    return undefined
  }

  const daysPregnant =
    DEFAULT_GESTATION_DAYS -
    daysUntilCalving

  return clampNumber(
    daysPregnant,
    0,
    MAX_REPORTED_PREGNANCY_DAYS
  )
}

// ==========================================
// التعرف على العجلة
// ==========================================

export function isHeiferAnimal(
  cow: Cow
): boolean {
  if (
    cow.animalCategory ===
    "heifer"
  ) {
    return true
  }

  /*
   * نحافظ على دعم البيانات القديمة.
   * وجود isHeifer له الأولوية لمنع ظهور
   * العجلة العشار على أنها بقرة جافة.
   */
  return cow.isHeifer === true
}

// ==========================================
// التعرف على البقرة الجافة
// ==========================================

export function isDryCowAnimal(
  cow: Cow
): boolean {
  /*
   * العجلة لا تسمى Tarie علميًا،
   * حتى لو كانت بيانات قديمة تحمل
   * pregnancyStatus = dry أو
   * animalCategory = dryCow.
   */
  if (isHeiferAnimal(cow)) {
    return false
  }

  if (
    cow.animalCategory ===
    "dryCow"
  ) {
    return true
  }

  return (
    cow.pregnancyStatus ===
    "dry"
  )
}

// ==========================================
// التعرف على البقرة الحلوب
// ==========================================

export function isLactatingCowAnimal(
  cow: Cow
): boolean {
  if (
    isHeiferAnimal(cow) ||
    isDryCowAnimal(cow)
  ) {
    return false
  }

  if (
    cow.animalCategory
  ) {
    return (
      cow.animalCategory ===
      "lactatingCow"
    )
  }

  return true
}

// ==========================================
// التحقق من وجود حمل
// ==========================================

export function isPregnantAnimal(
  cow: Cow
): boolean {
  if (
    cow.pregnancyStatus ===
    "pregnant"
  ) {
    return true
  }

  /*
   * البقرة الجافة تعامل كحيوان حامل
   * في منطق التحضير للولادة فقط إذا
   * وُجد تاريخ ولادة متوقع أو أيام حمل.
   */
  if (
    isDryCowAnimal(cow)
  ) {
    return Boolean(
      cow.calvingDate
    ) ||
      (
        typeof cow.daysPregnant ===
          "number" &&
        Number.isFinite(
          cow.daysPregnant
        ) &&
        cow.daysPregnant > 0
      )
  }

  return false
}

// ==========================================
// أيام الحمل الفعلية
// ==========================================

export function getEffectiveDaysPregnant(
  cow: Cow
): number | undefined {
  if (
    !isPregnantAnimal(cow)
  ) {
    return undefined
  }

  const calculatedDays =
    calculateDaysPregnant(
      cow.calvingDate
    )

  if (
    calculatedDays !== undefined
  ) {
    return calculatedDays
  }

  if (
    cow.daysPregnant === undefined ||
    !Number.isFinite(
      cow.daysPregnant
    )
  ) {
    return undefined
  }

  return clampNumber(
    cow.daysPregnant,
    0,
    MAX_REPORTED_PREGNANCY_DAYS
  )
}

// ==========================================
// التحضير للولادة
// Préparation au vêlage
// ==========================================

export function isCloseUpAnimal(
  cow: Cow
): boolean {
  /*
   * التحكم اليدوي close-up مسموح فقط
   * للأبقار الجافة، وليس لتغيير تسمية
   * العجلة إلى Tarie.
   */
  if (
    !isHeiferAnimal(cow) &&
    isDryCowAnimal(cow) &&
    cow.dryPhaseOverride ===
      "close-up"
  ) {
    return true
  }

  if (
    !isHeiferAnimal(cow) &&
    isDryCowAnimal(cow) &&
    cow.dryPhaseOverride ===
      "far-off"
  ) {
    return false
  }

  const eligibleAnimal =
    (
      isHeiferAnimal(cow) &&
      cow.pregnancyStatus ===
        "pregnant"
    ) ||
    isDryCowAnimal(cow)

  if (!eligibleAnimal) {
    return false
  }

  const daysUntilCalving =
    calculateDaysUntilCalving(
      cow.calvingDate
    )

  if (
    daysUntilCalving !== undefined
  ) {
    return (
      daysUntilCalving >= 0 &&
      daysUntilCalving <=
        CLOSE_UP_DAYS_BEFORE_CALVING
    )
  }

  const effectiveDaysPregnant =
    getEffectiveDaysPregnant(
      cow
    )

  return (
    effectiveDaysPregnant !==
      undefined &&
    effectiveDaysPregnant >=
      CLOSE_UP_PREGNANCY_DAY &&
    effectiveDaysPregnant <=
      MAX_REPORTED_PREGNANCY_DAYS
  )
}

// ==========================================
// تسمية المرحلة الفسيولوجية
// ==========================================

export function getAnimalStageLabel(
  cow: Cow
): string {
  if (isCloseUpAnimal(cow)) {
    return (
      "تحضير للولادة / " +
      "Préparation au vêlage"
    )
  }

  if (isHeiferAnimal(cow)) {
    if (
      cow.pregnancyStatus ===
      "pregnant"
    ) {
      return (
        "عجلة عشار / " +
        "Génisse gestante"
      )
    }

    return (
      "عجلة نامية / " +
      "Génisse en croissance"
    )
  }

  if (isDryCowAnimal(cow)) {
    return (
      "بقرة جافة / " +
      "Vache tarie"
    )
  }

  if (
    isLactatingCowAnimal(cow)
  ) {
    return (
      "بقرة حلوب / " +
      "Vache laitière"
    )
  }

  return "غير مصنف"
}
// ==========================================
// تحليل إدارة المجموعات Allotement
// ==========================================

export function analyzeGroupAllotment(
  cows: Cow[]
): AllotmentAnalysis {
  const safeCows =
    Array.isArray(cows)
      ? cows.filter(Boolean)
      : []

  const warnings: string[] = []
  const recommendations: string[] = []

  const animalCount =
    safeCows.length

  const heifers =
    safeCows.filter(
      isHeiferAnimal
    )

  const dryCows =
    safeCows.filter(
      isDryCowAnimal
    )

  const lactatingCows =
    safeCows.filter(
      isLactatingCowAnimal
    )

  const closeUpAnimals =
    safeCows.filter(
      isCloseUpAnimal
    )

  const agesInMonths =
    safeCows
      .map((cow) =>
        calculateCowAgeInMonths(
          cow.birthDate
        )
      )
      .filter(
        (
          age
        ): age is number =>
          age !== undefined &&
          Number.isFinite(age)
      )

  const minimumAgeMonths =
    agesInMonths.length > 0
      ? Math.min(
          ...agesInMonths
        )
      : undefined

  const maximumAgeMonths =
    agesInMonths.length > 0
      ? Math.max(
          ...agesInMonths
        )
      : undefined

  const ageGapMonths =
    minimumAgeMonths !==
      undefined &&
    maximumAgeMonths !==
      undefined
      ? Math.max(
          0,
          maximumAgeMonths -
            minimumAgeMonths
        )
      : 0

  const youngHeifers =
    heifers.filter((cow) => {
      const age =
        calculateCowAgeInMonths(
          cow.birthDate
        )

      return (
        age !== undefined &&
        age >=
          YOUNG_HEIFER_MIN_MONTHS &&
        age <=
          YOUNG_HEIFER_MAX_MONTHS
      )
    })

  const olderHeifers =
    heifers.filter((cow) => {
      const age =
        calculateCowAgeInMonths(
          cow.birthDate
        )

      return (
        age !== undefined &&
        age >=
          OLDER_HEIFER_MIN_MONTHS
      )
    })

  const pregnantHeifers =
    heifers.filter(
      (cow) =>
        cow.pregnancyStatus ===
        "pregnant"
    )

  const closeUpHeifers =
    heifers.filter(
      isCloseUpAnimal
    )

  const closeUpDryCows =
    dryCows.filter(
      isCloseUpAnimal
    )

  const farOffDryCows =
    dryCows.filter(
      (cow) =>
        !isCloseUpAnimal(cow)
    )

  const hasYoungHeifers =
    youngHeifers.length > 0

  const hasOlderHeifers =
    olderHeifers.length > 0

  const hasCloseUpAnimals =
    closeUpAnimals.length > 0

  const hasWideAgeGap =
    ageGapMonths >
    MAX_RECOMMENDED_AGE_GAP_MONTHS

  const hasYoungAndOlderHeifers =
    hasYoungHeifers &&
    hasOlderHeifers

  const hasGrowthAndCloseUpHeifers =
    heifers.some(
      (cow) =>
        !isCloseUpAnimal(cow)
    ) &&
    closeUpHeifers.length > 0

  const hasFarOffAndCloseUpDryCows =
    farOffDryCows.length > 0 &&
    closeUpDryCows.length > 0

  const physiologicalStageCount =
    [
      heifers.some(
        (cow) =>
          !isCloseUpAnimal(cow)
      ),
      dryCows.some(
        (cow) =>
          !isCloseUpAnimal(cow)
      ),
      lactatingCows.length > 0,
      closeUpAnimals.length > 0,
    ].filter(Boolean).length

  const hasMixedPhysiologicalStages =
    physiologicalStageCount > 1

  if (
    animalCount === 0
  ) {
    warnings.push(
      "⚠️ المجموعة فارغة ولا يمكن تحليل إدارة الحيوانات"
    )

    recommendations.push(
      "أضف حيوانات إلى المجموعة قبل إعداد عليقة جماعية"
    )
  }

  if (hasWideAgeGap) {
    warnings.push(
      `⚠️ تنبيه Allotement: الفارق العمري داخل المجموعة هو ${ageGapMonths} شهرًا`
    )

    recommendations.push(
      "قلل التباين العمري داخل المجموعة لتحسين تجانس الاستهلاك وتقليل المنافسة على المعلف"
    )
  }

  if (
    hasYoungAndOlderHeifers
  ) {
    warnings.push(
      "⚠️ المجموعة تجمع عجلات النمو الأولي مع عجلات أكبر سنًا"
    )

    recommendations.push(
      "افصل عجلات النمو من 8 إلى 12 شهرًا عن العجلات الأكبر سنًا"
    )
  }

  if (
    hasGrowthAndCloseUpHeifers
  ) {
    warnings.push(
      "⚠️ المجموعة تجمع عجلات نامية مع عجلات عشار قريبة من الولادة"
    )

    recommendations.push(
      "انقل العجلات الموجودة في آخر 30 يومًا قبل الولادة إلى مجموعة تحضير للولادة / Préparation au vêlage"
    )
  }

  if (
    hasFarOffAndCloseUpDryCows
  ) {
    warnings.push(
      "⚠️ المجموعة تجمع أبقار الجفاف المبكر مع أبقار قريبة من الولادة"
    )

    recommendations.push(
      "افصل مرحلة Far-off عن مرحلة Close-up لتخصيص العليقة الانتقالية"
    )
  }

  if (
    lactatingCows.length > 0 &&
    (
      heifers.length > 0 ||
      dryCows.length > 0 ||
      closeUpAnimals.length > 0
    )
  ) {
    warnings.push(
      "⚠️ المجموعة تجمع أبقارًا حلوبًا مع حيوانات غير حلوب"
    )

    recommendations.push(
      "خصص مجموعات مستقلة للحلوب والجافة والعجلات والتحضير للولادة"
    )
  }

  if (
    pregnantHeifers.length > 0 &&
    pregnantHeifers.some(
      (cow) =>
        cow.pregnancyStatus ===
        "dry"
    )
  ) {
    warnings.push(
      "⚠️ توجد عجلة مسجلة بحالة جفاف غير دقيقة علميًا"
    )

    recommendations.push(
      "استخدم حالة عجلة عشار / Génisse gestante بدل Tarie"
    )
  }

  if (
    closeUpHeifers.length > 0 &&
    closeUpDryCows.length > 0
  ) {
    recommendations.push(
      "يمكن جمع الأبقار الجافة المتأخرة والعجلات العشار في آخر شهر ضمن مجموعة تحضير للولادة عند استخدام عليقة انتقالية مناسبة"
    )
  }

  const shouldWarn =
    warnings.length > 0

  return {
    shouldWarn,

    animalCount,

    heiferCount:
      heifers.length,

    dryCowCount:
      dryCows.length,

    lactatingCowCount:
      lactatingCows.length,

    closeUpCount:
      closeUpAnimals.length,

    minimumAgeMonths,
    maximumAgeMonths,
    ageGapMonths,

    hasYoungHeifers,
    hasOlderHeifers,
    hasCloseUpAnimals,
    hasMixedPhysiologicalStages,

    warnings:
      Array.from(
        new Set(warnings)
      ),

    recommendations:
      Array.from(
        new Set(
          recommendations
        )
      ),
  }
}

// ==========================================
// توافق الحيوان مع مجموعة التحضير للولادة
// ==========================================

export function canJoinCloseUpGroup(
  cow: Cow
): boolean {
  return isCloseUpAnimal(cow)
}

// ==========================================
// توافق الحيوان مع مجموعة الأبقار الجافة
// ==========================================

export function canJoinDryCowGroup(
  cow: Cow
): boolean {
  return (
    isDryCowAnimal(cow) &&
    !isCloseUpAnimal(cow)
  )
}

// ==========================================
// توافق الحيوان مع مجموعة عجلات النمو
// ==========================================

export function canJoinGrowingHeiferGroup(
  cow: Cow
): boolean {
  return (
    isHeiferAnimal(cow) &&
    !isCloseUpAnimal(cow)
  )
}

// ==========================================
// الزيادة اليومية المستهدفة للعجلة
// ==========================================

function getHeiferTargetDailyGain(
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

  const maintenance =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .ENERGY_MAINTENANCE
        .BASE
    ) +
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .ENERGY_MAINTENANCE
        .WEIGHT_FACTOR
    ) *
      weight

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
      Math.max(
        0,
        milkFat - 4
      ) *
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

  if (
    effectiveDaysPregnant !==
      undefined &&
    effectiveDaysPregnant > 190
  ) {
    pregnancy =
      getSafeNonNegativeNumber(
        INRA_STANDARDS
          .ENERGY_PREGNANCY
          .LAST_2_MONTHS
      )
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
      getSafeNonNegativeNumber(
        INRA_STANDARDS
          .ENERGY_PREGNANCY
          .LAST_2_MONTHS
      )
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

  const maintenance =
    weight > 0
      ? maintenanceFactor *
        Math.pow(
          weight,
          maintenanceExponent
        )
      : 0

  const production =
    isLactating &&
    !isHeifer &&
    !isDryCow
      ? getSafeMilkProduction(
          cow
        ) *
        getSafeNonNegativeNumber(
          INRA_STANDARDS
            .PROTEIN_PRODUCTION
            .PER_KG_MILK
        )
      : 0

  let pregnancy = 0

  if (
    effectiveDaysPregnant !==
      undefined &&
    effectiveDaysPregnant > 190
  ) {
    pregnancy =
      getSafeNonNegativeNumber(
        INRA_STANDARDS
          .PROTEIN_PREGNANCY
          .LAST_2_MONTHS
      )
  }

  if (
    isCloseUp &&
    pregnancy <= 0
  ) {
    pregnancy =
      getSafeNonNegativeNumber(
        INRA_STANDARDS
          .PROTEIN_PREGNANCY
          .LAST_2_MONTHS
      )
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

// ==========================================
// تجميع احتياجات المجموعة
// ==========================================

export function getAggregateNeeds(
  cows: Cow[]
): {
  energy: NutritionNeeds
  protein: NutritionNeeds

  minerals: {
    calcium: number
    phosphorus: number
    magnesium: number
  }

  intakeCapacity: number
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
  })

  return {
    energy,
    protein,
    minerals,
    intakeCapacity,
  }
}

// ==========================================
// ملخص مراحل حيوانات المجموعة
// ==========================================

export function getGroupStageSummary(
  cows: Cow[]
): {
  total: number
  growingHeifers: number
  pregnantHeifers: number
  dryCows: number
  lactatingCows: number
  closeUpAnimals: number
} {
  const safeCows =
    Array.isArray(cows)
      ? cows
      : []

  let growingHeifers = 0
  let pregnantHeifers = 0
  let dryCows = 0
  let lactatingCows = 0
  let closeUpAnimals = 0

  safeCows.forEach((cow) => {
    if (
      isCloseUpAnimal(cow)
    ) {
      closeUpAnimals += 1
      return
    }

    if (
      isHeiferAnimal(cow)
    ) {
      if (
        cow.pregnancyStatus ===
        "pregnant"
      ) {
        pregnantHeifers += 1
      } else {
        growingHeifers += 1
      }

      return
    }

    if (
      isDryCowAnimal(cow)
    ) {
      dryCows += 1
      return
    }

    if (
      isLactatingCowAnimal(cow)
    ) {
      lactatingCows += 1
    }
  })

  return {
    total:
      safeCows.length,

    growingHeifers,
    pregnantHeifers,
    dryCows,
    lactatingCows,
    closeUpAnimals,
  }
}

// ==========================================
// قيمة إشغال العليقة
// ==========================================

export function calculateDietFillValue(
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): number {
  if (
    !Array.isArray(components) ||
    !Array.isArray(feedLibrary) ||
    components.length === 0
  ) {
    return 1
  }

  let totalDryMatter = 0
  let totalFillUnits = 0

  components.forEach(
    (component) => {
      const ingredient =
        feedLibrary.find(
          (feed) =>
            feed.id ===
            component.ingredientId
        )

      if (!ingredient) {
        return
      }

      const quantity =
        getSafeNonNegativeNumber(
          component.quantity
        )

      if (quantity <= 0) {
        return
      }

      let fallbackFillValue = 1

      if (
        ingredient.type ===
        "concentrate"
      ) {
        fallbackFillValue =
          0.85
      } else if (
        ingredient.type ===
          "mineral" ||
        ingredient.type ===
          "supplement"
      ) {
        fallbackFillValue =
          0.05
      }

      const fillValue =
        Math.max(
          0.01,
          getSafeNumber(
            ingredient.fillValue,
            fallbackFillValue
          )
        )

      totalDryMatter +=
        quantity

      totalFillUnits +=
        quantity *
        fillValue
    }
  )

  if (
    totalDryMatter <= 0
  ) {
    return 1
  }

  const averageFillValue =
    totalFillUnits /
    totalDryMatter

  return Number.isFinite(
    averageFillValue
  )
    ? Math.max(
        0.01,
        averageFillValue
      )
    : 1
}

// ==========================================
// سعة الاستهلاك الفعلية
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

  if (
    theoreticalCapacity <= 0
  ) {
    return {
      actualCapacityKg: 0,
      dietFillValue,
    }
  }

  const actualCapacityKg =
    theoreticalCapacity /
    Math.max(
      0.01,
      dietFillValue
    )

  return {
    actualCapacityKg:
      Number.isFinite(
        actualCapacityKg
      )
        ? Math.max(
            0,
            actualCapacityKg
          )
        : theoreticalCapacity,

    dietFillValue,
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
        quantity *
        price
      )
    },
    0
  )
}
// ==========================================
// التحقق من توازن العليقة
// ==========================================

export function validateRation(
  targetCows: Cow[],
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
) {
  const warnings: string[] = []
  const recommendations: string[] = []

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

  let totalDM = 0
  let totalUFL = 0
  let totalPDI = 0
  let totalNDFKg = 0
  let totalCalcium = 0
  let totalPhosphorus = 0
  let forageDryMatter = 0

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

      const quantity =
        getSafeNonNegativeNumber(
          component.quantity
        )

      if (quantity <= 0) {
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

      const ndfPercent =
        clampNumber(
          getSafeNonNegativeNumber(
            ingredient.ndf
          ),
          0,
          100
        )

      const calcium =
        getSafeNonNegativeNumber(
          ingredient.calcium
        )

      const phosphorus =
        getSafeNonNegativeNumber(
          ingredient.phosphorus
        )

      totalDM += quantity

      totalUFL +=
        quantity *
        ufl

      totalPDI +=
        quantity *
        digestibleProtein

      totalNDFKg +=
        quantity *
        (
          ndfPercent /
          100
        )

      totalCalcium +=
        quantity *
        calcium

      totalPhosphorus +=
        quantity *
        phosphorus

      if (
        ingredient.type ===
        "forage"
      ) {
        forageDryMatter +=
          quantity
      }
    }
  )

  const foragePercent =
    totalDM > 0
      ? (
          forageDryMatter /
          totalDM
        ) *
        100
      : 0

  const ndfPercent =
    totalDM > 0
      ? (
          totalNDFKg /
          totalDM
        ) *
        100
      : 0

  const energyDensity =
    totalDM > 0
      ? totalUFL /
        totalDM
      : 0

  const proteinDensity =
    totalDM > 0
      ? totalPDI /
        totalDM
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
  // تحليل إدارة المجموعة Allotement
  // ========================================

  const allotmentAnalysis =
    analyzeGroupAllotment(
      safeTargetCows
    )

  /*
   * نعرض تحذيرات Allotement فقط
   * عند تحليل مجموعة حقيقية.
   * الحيوان الفردي لا يحتاج تنبيه
   * بخصوص تجانس المجموعة.
   */
  if (
    safeTargetCows.length > 1
  ) {
    warnings.push(
      ...allotmentAnalysis.warnings
    )

    recommendations.push(
      ...allotmentAnalysis
        .recommendations
    )
  }

  const closeUpAnimals =
    safeTargetCows.filter(
      isCloseUpAnimal
    )

  const nonCloseUpAnimals =
    safeTargetCows.filter(
      (cow) =>
        !isCloseUpAnimal(cow)
    )

  const hasMixedCloseUpGroup =
    closeUpAnimals.length > 0 &&
    nonCloseUpAnimals.length > 0

  if (
    safeTargetCows.length > 1 &&
    hasMixedCloseUpGroup
  ) {
    warnings.push(
      "⚠️ المجموعة تجمع حيوانات في مرحلة التحضير للولادة مع حيوانات خارج المرحلة الانتقالية"
    )

    recommendations.push(
      "خصص مجموعة تحضير للولادة / Préparation au vêlage للأبقار الجافة المتأخرة والعجلات العشار في آخر 30 يومًا"
    )
  }

  // ========================================
  // التحقق من بيانات الهدف والعليقة
  // ========================================

  if (
    safeTargetCows.length === 0
  ) {
    warnings.push(
      "⚠️ لم يتم اختيار أي حيوان أو مجموعة"
    )

    recommendations.push(
      "اختر حيوانًا أو مجموعة قبل تحليل العليقة"
    )
  }

  if (totalDM <= 0) {
    warnings.push(
      "⚠️ العليقة فارغة أو جميع الكميات تساوي صفرًا"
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
      actualIntakeCapacity *
        1.1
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
        "قلل الأعلاف مرتفعة الإشغال أو ارفع الكثافة الغذائية تدريجيًا"
      )
    } else if (
      totalDM <
      actualIntakeCapacity *
        0.85
    ) {
      const unusedCapacity =
        actualIntakeCapacity -
        totalDM

      warnings.push(
        `⚠️ سعة استهلاك غير مستغلة: ${unusedCapacity.toFixed(
          1
        )} كغ MS تقريبًا`
      )

      recommendations.push(
        "راجع كميات العليقة لاستغلال سعة الاستهلاك دون تجاوز الاحتياجات"
      )
    }
  }

  if (
    dietFillValue > 1.15
  ) {
    warnings.push(
      `⚠️ قيمة إشغال العليقة مرتفعة: ${dietFillValue.toFixed(
        2
      )} UEL/kg MS`
    )

    recommendations.push(
      "قلل الأعلاف منخفضة الهضم أو استبدل جزءًا منها بعلف أفضل جودة"
    )
  }

  if (
    totalDM > 0 &&
    dietFillValue < 0.65
  ) {
    warnings.push(
      `⚠️ قيمة إشغال العليقة منخفضة جدًا: ${dietFillValue.toFixed(
        2
      )} UEL/kg MS`
    )

    recommendations.push(
      "تحقق من نسبة المركزات وحافظ على كمية كافية من الأعلاف الخشنة"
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

    recommendations.push(
      "زد مصادر الطاقة تدريجيًا مع الحفاظ على مستوى الألياف"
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
      "قلل مصادر الطاقة الزائدة أو أعد توزيع مكونات العليقة"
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

    recommendations.push(
      "أضف مصدرًا بروتينيًا مناسبًا حسب مقدار العجز"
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
      "قلل مصادر البروتين الزائدة لخفض التكلفة"
    )
  }

  // ========================================
  // الألياف ونسبة الأعلاف الخشنة
  // ========================================

  const minimumNDF =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .FIBER.NDF_MIN
    )

  const maximumNDF =
    Math.max(
      minimumNDF,
      getSafeNonNegativeNumber(
        INRA_STANDARDS
          .FIBER.NDF_MAX,
        minimumNDF
      )
    )

  const minimumForage =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .FIBER.FORAGE_MIN
    )

  if (totalDM > 0) {
    if (
      ndfPercent <
      minimumNDF
    ) {
      warnings.push(
        `⚠️ NDF منخفض: ${ndfPercent.toFixed(
          1
        )}% مقابل الحد الأدنى ${minimumNDF}%`
      )

      recommendations.push(
        "زد الأعلاف الخشنة الليفية تدريجيًا"
      )
    } else if (
      ndfPercent >
      maximumNDF
    ) {
      warnings.push(
        `⚠️ NDF مرتفع: ${ndfPercent.toFixed(
          1
        )}% مقابل الحد الأعلى ${maximumNDF}%`
      )

      recommendations.push(
        "استبدل جزءًا من العلف شديد الألياف بمكونات أعلى هضمًا"
      )
    }

    if (
      foragePercent <
      minimumForage
    ) {
      warnings.push(
        `⚠️ نسبة الأعلاف الخشنة منخفضة: ${foragePercent.toFixed(
          1
        )}% مقابل الحد الأدنى ${minimumForage}%`
      )

      recommendations.push(
        "زد نسبة الأعلاف الخشنة في المادة الجافة للعليقة"
      )
    }
  }
// ========================================
  // الكالسيوم والفوسفور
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
      "اختر مكملًا معدنيًا يوفر الكالسيوم حسب مقدار العجز"
    )
  } else if (
    mineralNeeds.calcium > 0 &&
    calciumBalance > 30
  ) {
    warnings.push(
      `⚠️ فائض في الكالسيوم ${calciumBalance.toFixed(
        1
      )}% (${totalCalcium.toFixed(
        1
      )} مقابل ${mineralNeeds.calcium.toFixed(
        1
      )} g)`
    )

    recommendations.push(
      "راجع مصادر الكالسيوم المرتفعة قبل إضافة مكمل معدني جديد"
    )
  }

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
      "اختر مكملًا معدنيًا يوفر الفوسفور حسب مقدار العجز"
    )
  } else if (
    mineralNeeds.phosphorus > 0 &&
    phosphorusBalance > 30
  ) {
    warnings.push(
      `⚠️ فائض في الفوسفور ${phosphorusBalance.toFixed(
        1
      )}% (${totalPhosphorus.toFixed(
        1
      )} مقابل ${mineralNeeds.phosphorus.toFixed(
        1
      )} g)`
    )

    recommendations.push(
      "راجع مصادر الفوسفور المرتفعة لتجنب التكلفة والإفراز المعدني الزائد"
    )
  }

  const calciumToPhosphorus =
    totalPhosphorus > 0
      ? totalCalcium /
        totalPhosphorus
      : 0

  const minimumCaToP =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .MINERALS.RATIOS
        .CA_TO_P_MIN
    )

  const maximumCaToP =
    Math.max(
      minimumCaToP,
      getSafeNonNegativeNumber(
        INRA_STANDARDS
          .MINERALS.RATIOS
          .CA_TO_P_MAX,
        minimumCaToP
      )
    )

  const optimalCaToP =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .MINERALS.RATIOS
        .CA_TO_P_OPTIMAL
    )

  const hasInvalidMineralRatio =
    totalPhosphorus > 0 &&
    (
      calciumToPhosphorus <
        minimumCaToP ||
      calciumToPhosphorus >
        maximumCaToP
    )

  if (
    hasInvalidMineralRatio
  ) {
    warnings.push(
      `⚠️ نسبة Ca:P غير متوازنة (${calciumToPhosphorus.toFixed(
        2
      )} مقابل المثلى ${optimalCaToP})`
    )

    if (
      calciumToPhosphorus <
      minimumCaToP
    ) {
      recommendations.push(
        "ارفع الكالسيوم أو خفّض مصادر الفوسفور للوصول إلى نسبة Ca:P متوازنة"
      )
    } else {
      recommendations.push(
        "راجع مصادر الكالسيوم المرتفعة أو مقدار الفوسفور قبل تعديل المكمل المعدني"
      )
    }
  }

  // ========================================
  // تنبيه خاص بمجموعة التحضير للولادة
  // ========================================

  const targetContainsOnlyCloseUpAnimals =
    safeTargetCows.length > 0 &&
    safeTargetCows.every(
      isCloseUpAnimal
    )

  if (
    targetContainsOnlyCloseUpAnimals
  ) {
    recommendations.push(
      "هذه مجموعة تحضير للولادة / Préparation au vêlage: استخدم عليقة انتقالية مناسبة وراجع توازن المعادن بعناية"
    )
  }

  // ========================================
  // حالة التوازن النهائية
  // ========================================

  const intakeIsBalanced =
    actualIntakeCapacity > 0 &&
    totalDM >=
      actualIntakeCapacity *
        0.85 &&
    totalDM <=
      actualIntakeCapacity *
        1.1

  const energyIsBalanced =
    energyNeeds.total > 0 &&
    energyBalance >= -5 &&
    energyBalance <= 10

  const proteinIsBalanced =
    proteinNeeds.total > 0 &&
    proteinBalance >= -5 &&
    proteinBalance <= 15

  const fiberIsBalanced =
    totalDM > 0 &&
    ndfPercent >=
      minimumNDF &&
    ndfPercent <=
      maximumNDF &&
    foragePercent >=
      minimumForage

  const mineralsAreBalanced =
    calciumBalance >= -10 &&
    phosphorusBalance >= -10 &&
    !hasInvalidMineralRatio

  const allotmentIsAcceptable =
    safeTargetCows.length <= 1 ||
    !allotmentAnalysis
      .hasMixedPhysiologicalStages

  const isBalanced =
    safeTargetCows.length > 0 &&
    totalDM > 0 &&
    intakeIsBalanced &&
    energyIsBalanced &&
    proteinIsBalanced &&
    fiberIsBalanced &&
    mineralsAreBalanced &&
    allotmentIsAcceptable

  // ========================================
  // متوسط الرأس الواحد
  // ========================================

  const headCount =
    safeTargetCows.length

  const safeHeadCount =
    Math.max(
      1,
      headCount
    )

  const averagePerHead = {
    dryMatter:
      totalDM /
      safeHeadCount,

    energy:
      totalUFL /
      safeHeadCount,

    protein:
      totalPDI /
      safeHeadCount,

    calcium:
      totalCalcium /
      safeHeadCount,

    phosphorus:
      totalPhosphorus /
      safeHeadCount,

    intakeCapacity:
      actualIntakeCapacity /
      safeHeadCount,

    rationCost:
      calculateRationCost(
        safeComponents,
        safeFeedLibrary
      ) /
      safeHeadCount,
  }

  // ========================================
  // نتيجة التحليل
  // ========================================

  return {
    totalDM,
    totalUFL,
    totalPDI,

    totalNDF:
      ndfPercent,

    totalCalcium,
    totalPhosphorus,
    foragePercent,

    energyDensity,
    proteinDensity,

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

    headCount,
    averagePerHead,

    allotmentAnalysis,

    targetContainsOnlyCloseUpAnimals,

    rationCost:
      calculateRationCost(
        safeComponents,
        safeFeedLibrary
      ),

    isBalanced,

    warnings:
      Array.from(
        new Set(
          warnings
        )
      ),

    recommendations:
      Array.from(
        new Set(
          recommendations
        )
      ),
  }
}

// ==========================================
// تحسين العليقة حسب نوع الحيوان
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

  if (
    availableFeeds.length === 0
  ) {
    return []
  }

  const {
    energy: energyNeeds,
    protein: proteinNeeds,
    minerals: mineralNeeds,
    intakeCapacity:
      theoreticalIntakeCapacity,
  } = getAggregateNeeds(
    safeTargetCows
  )

  if (
    theoreticalIntakeCapacity <= 0
  ) {
    return []
  }

  const allHeifers =
    safeTargetCows.every(
      isHeiferAnimal
    )

  const allDryCows =
    safeTargetCows.every(
      isDryCowAnimal
    )

  const allLactatingCows =
    safeTargetCows.every(
      isLactatingCowAnimal
    )

  const allCloseUpAnimals =
    safeTargetCows.every(
      isCloseUpAnimal
    )

  const groupHasMixedStages =
    analyzeGroupAllotment(
      safeTargetCows
    ).hasMixedPhysiologicalStages

  /*
   * لا ننشئ عليقة تلقائية واحدة لمجموعة
   * تحتوي مراحل فسيولوجية مختلفة.
   * مجموعة التحضير للولادة مستثناة لأن
   * الأبقار الجافة المتأخرة والعجلات
   * العشار المقربة تشترك في المرحلة.
   */
  if (
    safeTargetCows.length > 1 &&
    groupHasMixedStages &&
    !allCloseUpAnimals
  ) {
    return []
  }

  const optimized:
    RationComponent[] = []

  // ========================================
  // دوال داخلية لإدارة المكونات
  // ========================================

  const getIngredient = (
    ingredientId: string
  ): FeedIngredient | undefined =>
    availableFeeds.find(
      (feed) =>
        feed.id ===
        ingredientId
    )

  const getUsedQuantity = (
    ingredientId: string
  ): number =>
    optimized
      .filter(
        (component) =>
          component.ingredientId ===
          ingredientId
      )
      .reduce(
        (
          total,
          component
        ) =>
          total +
          getSafeNonNegativeNumber(
            component.quantity
          ),
        0
      )

  const getRemainingAvailability = (
    ingredient: FeedIngredient
  ): number =>
    Math.max(
      0,
      getSafeNonNegativeNumber(
        ingredient.availability
      ) -
        getUsedQuantity(
          ingredient.id
        )
    )

  const addComponent = (
    ingredient:
      FeedIngredient | undefined,
    requestedQuantity: number
  ): number => {
    if (!ingredient) {
      return 0
    }

    const quantity =
      Math.min(
        getSafeNonNegativeNumber(
          requestedQuantity
        ),
        getRemainingAvailability(
          ingredient
        )
      )

    if (
      !Number.isFinite(
        quantity
      ) ||
      quantity <= 0
    ) {
      return 0
    }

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

    return quantity
  }

  const calculateTotals =
    () =>
      optimized.reduce(
        (
          totals,
          component
        ) => {
          const ingredient =
            getIngredient(
              component.ingredientId
            )

          if (!ingredient) {
            return totals
          }

          const quantity =
            getSafeNonNegativeNumber(
              component.quantity
            )

          totals.dryMatter +=
            quantity

          totals.energy +=
            quantity *
            getSafeNonNegativeNumber(
              ingredient.ufl
            )

          totals.protein +=
            quantity *
            getSafeNonNegativeNumber(
              ingredient
                .digestibleProtein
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

          if (
            ingredient.type ===
            "forage"
          ) {
            totals.forage +=
              quantity
          }

          return totals
        },
        {
          dryMatter: 0,
          energy: 0,
          protein: 0,
          calcium: 0,
          phosphorus: 0,
          magnesium: 0,
          forage: 0,
        }
      )

  const getPriceDenominator = (
    feed: FeedIngredient
  ): number =>
    Math.max(
      0.01,
      getSafeNonNegativeNumber(
        feed.price,
        0.01
      )
    )

  const getFillValue = (
    feed: FeedIngredient
  ): number => {
    const fallback =
      feed.type ===
      "forage"
        ? 1
        : feed.type ===
            "concentrate"
          ? 0.85
          : 0.05

    return Math.max(
      0.01,
      getSafeNumber(
        feed.fillValue,
        fallback
      )
    )
  }
// ========================================
  // تحديد نسب العليقة حسب نوع الهدف
  // ========================================

  let forageShare = 0.65
  let proteinShareLimit = 0.2
  let energyShareLimit = 0.15

  if (allCloseUpAnimals) {
    /*
     * مجموعة التحضير للولادة قد تضم
     * أبقارًا جافة متأخرة وعجلات عشار.
     * هذه القيم حدود برمجية محافظة
     * وليست بديلًا عن مراجعة المختص.
     */
    forageShare = 0.7
    proteinShareLimit = 0.17
    energyShareLimit = 0.13
  } else if (allHeifers) {
    forageShare = 0.7
    proteinShareLimit = 0.2
    energyShareLimit = 0.1
  } else if (allDryCows) {
    forageShare = 0.8
    proteinShareLimit = 0.12
    energyShareLimit = 0.08
  } else if (
    allLactatingCows
  ) {
    forageShare = 0.6
    proteinShareLimit = 0.2
    energyShareLimit = 0.2
  }

  // ========================================
  // اختيار العلف الخشن الأساسي
  // ========================================

  const forageFeeds =
    availableFeeds
      .filter(
        (feed) =>
          feed.type ===
            "forage" &&
          getSafeNonNegativeNumber(
            feed.ufl
          ) > 0
      )
      .sort(
        (
          first,
          second
        ) => {
          const firstScore =
            (
              getSafeNonNegativeNumber(
                first.ufl
              ) *
              100
            ) /
            (
              getFillValue(
                first
              ) *
              getPriceDenominator(
                first
              )
            )

          const secondScore =
            (
              getSafeNonNegativeNumber(
                second.ufl
              ) *
              100
            ) /
            (
              getFillValue(
                second
              ) *
              getPriceDenominator(
                second
              )
            )

          return (
            secondScore -
            firstScore
          )
        }
      )

  const primaryForage =
    forageFeeds[0]

  const secondaryForage =
    forageFeeds[1]

  const forageTarget =
    theoreticalIntakeCapacity *
    forageShare

  if (primaryForage) {
    const primaryTarget =
      secondaryForage
        ? forageTarget * 0.75
        : forageTarget

    const addedPrimary =
      addComponent(
        primaryForage,
        primaryTarget
      )

    const remainingForageTarget =
      Math.max(
        0,
        forageTarget -
          addedPrimary
      )

    if (
      secondaryForage &&
      remainingForageTarget > 0
    ) {
      addComponent(
        secondaryForage,
        remainingForageTarget
      )
    }
  }

  // ========================================
  // إضافة مصدر البروتين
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
    const proteinSources =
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
          (
            first,
            second
          ) => {
            const firstScore =
              getSafeNonNegativeNumber(
                first.digestibleProtein
              ) /
              getPriceDenominator(
                first
              )

            const secondScore =
              getSafeNonNegativeNumber(
                second.digestibleProtein
              ) /
              getPriceDenominator(
                second
              )

            return (
              secondScore -
              firstScore
            )
          }
        )

    const proteinSource =
      proteinSources[0]

    if (proteinSource) {
      const proteinDensity =
        getSafeNonNegativeNumber(
          proteinSource
            .digestibleProtein
        )

      const remainingCapacity =
        Math.max(
          0,
          theoreticalIntakeCapacity -
            currentTotals.dryMatter
        )

      const requiredQuantity =
        proteinDensity > 0
          ? proteinDeficit /
            proteinDensity
          : 0

      const maximumQuantity =
        theoreticalIntakeCapacity *
        proteinShareLimit

      addComponent(
        proteinSource,
        Math.min(
          requiredQuantity,
          maximumQuantity,
          remainingCapacity
        )
      )
    }
  }

  // ========================================
  // إضافة مصدر الطاقة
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
    const energySources =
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
          (
            first,
            second
          ) => {
            const firstScore =
              getSafeNonNegativeNumber(
                first.ufl
              ) /
              getPriceDenominator(
                first
              )

            const secondScore =
              getSafeNonNegativeNumber(
                second.ufl
              ) /
              getPriceDenominator(
                second
              )

            return (
              secondScore -
              firstScore
            )
          }
        )

    const energySource =
      energySources[0]

    if (energySource) {
      const sourceEnergyDensity =
        getSafeNonNegativeNumber(
          energySource.ufl
        )

      const remainingCapacity =
        Math.max(
          0,
          theoreticalIntakeCapacity -
            currentTotals.dryMatter
        )

      const requiredQuantity =
        sourceEnergyDensity > 0
          ? energyDeficit /
            sourceEnergyDensity
          : 0

      const maximumQuantity =
        theoreticalIntakeCapacity *
        energyShareLimit

      addComponent(
        energySource,
        Math.min(
          requiredQuantity,
          maximumQuantity,
          remainingCapacity
        )
      )
    }
  }

  // ========================================
  // اختيار المكمل المعدني حسب العجز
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
        feed.type ===
        "mineral"
    )

  if (
    mineralFeeds.length > 0 &&
    (
      calciumDeficit > 0 ||
      phosphorusDeficit > 0 ||
      magnesiumDeficit > 0
    )
  ) {
    const getMineralScore = (
      feed: FeedIngredient
    ): number => {
      const calciumContribution =
        mineralNeeds.calcium > 0
          ? (
              calciumDeficit /
              mineralNeeds.calcium
            ) *
            getSafeNonNegativeNumber(
              feed.calcium
            )
          : 0

      const phosphorusContribution =
        mineralNeeds.phosphorus > 0
          ? (
              phosphorusDeficit /
              mineralNeeds.phosphorus
            ) *
            getSafeNonNegativeNumber(
              feed.phosphorus
            )
          : 0

      const magnesiumContribution =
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
        calciumContribution +
        phosphorusContribution +
        magnesiumContribution
      ) /
      getPriceDenominator(
        feed
      )
    }

    const selectedMineral =
      [...mineralFeeds]
        .sort(
          (
            first,
            second
          ) =>
            getMineralScore(
              second
            ) -
            getMineralScore(
              first
            )
        )[0]

    if (selectedMineral) {
      const selectedCalcium =
        getSafeNonNegativeNumber(
          selectedMineral.calcium
        )

      const selectedPhosphorus =
        getSafeNonNegativeNumber(
          selectedMineral.phosphorus
        )

      const selectedMagnesium =
        getSafeNonNegativeNumber(
          selectedMineral.magnesium
        )

      const calciumQuantity =
        calciumDeficit > 0 &&
        selectedCalcium > 0
          ? calciumDeficit /
            selectedCalcium
          : 0

      const phosphorusQuantity =
        phosphorusDeficit > 0 &&
        selectedPhosphorus > 0
          ? phosphorusDeficit /
            selectedPhosphorus
          : 0

      const magnesiumQuantity =
        magnesiumDeficit > 0 &&
        selectedMagnesium > 0
          ? magnesiumDeficit /
            selectedMagnesium
          : 0

      const requiredMineralQuantity =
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
          requiredMineralQuantity,
          maximumMineralQuantity
        )
      )
    }
  }

  // ========================================
  // تصحيح تجاوز سعة الاستهلاك
  // ========================================

  let validation =
    validateRation(
      safeTargetCows,
      optimized,
      availableFeeds
    )

  if (
    validation.totalDM >
      validation.intakeCapacity &&
    validation.intakeCapacity > 0
  ) {
    const scaleFactor =
      validation.intakeCapacity /
      validation.totalDM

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

    validation =
      validateRation(
        safeTargetCows,
        optimized,
        availableFeeds
      )
  }

  // ========================================
  // تطبيق حد التكلفة
  // ========================================

  const safeMaximumCost =
    Number.isFinite(maxCost)
      ? Math.max(
          0,
          maxCost
        )
      : Infinity

  if (
    Number.isFinite(
      safeMaximumCost
    )
  ) {
    const currentCost =
      calculateRationCost(
        optimized,
        availableFeeds
      )

    if (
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

      validation =
        validateRation(
          safeTargetCows,
          optimized,
          availableFeeds
        )
    }
  }

  // ========================================
  // الاحتفاظ بالمكونات الصحيحة
  // ========================================

  return optimized
    .filter(
      (component) =>
        Number.isFinite(
          component.quantity
        ) &&
        component.quantity > 0
    )
    .map(
      (component) => ({
        ...component,

        quantity:
          Math.round(
            component.quantity *
              1000
          ) /
          1000,
      })
    )
}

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
// حسابات العجول
// ==========================================

export function calculateCalfAgeInDays(
  birthDate: string
): number {
  const birth =
    parseLocalDate(
      birthDate
    )

  if (!birth) {
    return 0
  }

  const today =
    getTodayAtMidnight()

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
    DAYS_IN_MILLISECOND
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

