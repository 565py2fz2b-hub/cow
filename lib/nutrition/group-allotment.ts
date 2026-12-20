import type { Cow } from "@/types"
import { INRA_STANDARDS } from "@/data/nutrition"

import { calculateCowAgeInMonths } from "./dates"
import {
  isHeiferAnimal,
  isDryCowAnimal,
  isLactatingCowAnimal,
  isCloseUpAnimal,
  getEffectiveDaysPregnant,
} from "./animal-classification"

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


const YOUNG_HEIFER_MIN_MONTHS =
  8

const YOUNG_HEIFER_MAX_MONTHS =
  12

const OLDER_HEIFER_MIN_MONTHS =
  18

const MAX_RECOMMENDED_AGE_GAP_MONTHS =
  8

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

  // عجلة مسجلة "جافة" (Tarie) خطأ إدخال: العجلة عشار أو نامية، لا جافة
  const dryHeifers =
    heifers.filter(
      (cow) =>
        cow.pregnancyStatus ===
        "dry"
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

  // دمج حديثات ولادة (DIM≤40) مع ذروة/وسط في مجموعة
  // واحدة: سعة ابتلاع الحديثات منخفضة (عامل IL) واحتياج
  // الذروة أعلى، فعليقة المتوسط/القيادة تفرط في إطعام
  // الحديثات أو تجوّع القمة (سارة DIM18 وندى DIM24 على
  // عليقة بداية إدرار 22.2كغ MS مع ذروة DIM65).
  const freshCows = lactatingCows.filter(
    (cow) =>
      (cow.daysInMilk ?? Number.POSITIVE_INFINITY) <=
        INRA_STANDARDS.RATION_CONSTRAINTS
          .ALLOTMENT_FRESH_COW_MAX_DIM &&
      (cow.dailyMilkProduction ?? 0) > 0
  )
  const peakCows = lactatingCows.filter(
    (cow) =>
      (cow.daysInMilk ?? 0) >
      INRA_STANDARDS.RATION_CONSTRAINTS
        .ALLOTMENT_FRESH_COW_MAX_DIM
  )
  if (freshCows.length > 0 && peakCows.length > 0) {
    warnings.push(
      `⚠️ تنبيه Allotment: المجموعة تدمج حديثات ولادة (DIM ≤${INRA_STANDARDS.RATION_CONSTRAINTS.ALLOTMENT_FRESH_COW_MAX_DIM}: ${freshCows.length} رأس) مع ذروة/وسط إدرار (${peakCows.length} رأس)`
    )
    recommendations.push(
      "افصل حديثات الولادة (DIM ≤30–40) مجموعة مستقلة عن ذروة الإدرار، أو استثنها من دمجها معها حتى تستقر سعة ابتلاعها"
    )
  }

  // انتشار FCM واسع داخل مجموعة حلوب: التجميع بالسلالة/
  // المرحلة وحدها غير عادل (تالا جيرسي FCM أعلى ~26%
  // من ورد فجاءت −6% مقابل +7.5% على حصة واحدة)؛
  // يُفضّل التجميع حسب FCM/الكثافة الطاقية.
  const fcmValues = lactatingCows
    .map((cow) => {
      const milk = cow.dailyMilkProduction ?? 0
      const fatPercent = cow.milkFat ?? 0
      return milk > 0 && fatPercent > 0
        ? 0.4 * milk + 15 * ((milk * fatPercent) / 100)
        : 0
    })
    .filter((value) => value > 0)
  if (fcmValues.length > 1) {
    const spread =
      Math.max(...fcmValues) / Math.min(...fcmValues)
    if (
      spread >
      INRA_STANDARDS.RATION_CONSTRAINTS
        .ALLOTMENT_FCM_SPREAD_RATIO
    ) {
      warnings.push(
        `⚠️ تنبيه Allotment: انتشار FCM داخل المجموعة واسع (أعلى/أدنى = ${spread.toFixed(2)}×، العتبة ${INRA_STANDARDS.RATION_CONSTRAINTS.ALLOTMENT_FCM_SPREAD_RATIO}×)`
      )
      recommendations.push(
        "جمّع الحلوب حسب FCM أو الكثافة الطاقية بدل السلالة/مرحلة الإدرار وحدها، خصوصًا عند قلة عدد الجيرسي"
      )
    }
  }

  // مستحقة تجفيف فوري داخل مجموعة حلوب (X18: حامل 230
  // وحليب 1كغ شوّهت توزيع المتأخرات +74%/−15%): وسم
  // صريح واستبعاد من مجموعة الحلوب لا دمجها فيها
  const dryOffDue = lactatingCows.filter((cow) => {
    const daysPregnant = getEffectiveDaysPregnant(cow)
    return (
      (cow.dailyMilkProduction ?? 0) > 0 &&
      daysPregnant !== undefined &&
      daysPregnant >=
        INRA_STANDARDS.CLINICAL_ALERTS.DRY_OFF_LATE_PREGNANT_DAYS
    )
  })
  if (dryOffDue.length > 0 && lactatingCows.length > 1) {
    const labels = dryOffDue
      .map((cow) => cow.name || cow.earTag || "بقرة")
      .join("، ")
    warnings.push(
      `🔴 مستحقة للتجفيف الفوري داخل مجموعة الحلوب: ${labels} (حمل ≥${INRA_STANDARDS.CLINICAL_ALERTS.DRY_OFF_LATE_PREGNANT_DAYS} يومًا وما زالت تحلب) — استبعدها من مجموعة الحلوب وجفّفها الآن حتى لا تشوّه توزيع العليقة`
    )
    recommendations.push(
      "جفّف المستحقة فورًا وانقلها لمجموعة الجافة؛ لا تُبقَ في عليقة الحلوب المتأخرات"
    )
  }

  if (
    dryHeifers.length > 0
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
      ? cows.filter(Boolean)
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
