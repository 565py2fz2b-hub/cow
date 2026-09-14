import type { Cow } from "@/types"

import { calculateCowAgeInMonths } from "./dates"
import {
  isHeiferAnimal,
  isDryCowAnimal,
  isLactatingCowAnimal,
  isCloseUpAnimal,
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
