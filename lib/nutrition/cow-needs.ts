import type { Cow, NutritionNeeds } from "@/types"

import { INRA_STANDARDS } from "@/data/nutrition"

import { getSafeNumber, getSafeNonNegativeNumber, clampNumber } from "./numeric"
import { calculateCowAgeInMonths, parseLocalDate } from "./dates"
import { isHeiferAnimal, isDryCowAnimal, isLactatingCowAnimal, isCloseUpAnimal, getEffectiveDaysPregnant } from "./animal-classification"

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


export function getSafeWeight(
  cow: Cow
): number {
  return getSafeNonNegativeNumber(
    cow.weight
  )
}

export function getSafeMilkProduction(
  cow: Cow
): number {
  return getSafeNonNegativeNumber(
    cow.dailyMilkProduction
  )
}

export function getSafeBodyConditionScore(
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
// احتياجات الحمل حسب شهر الحمل (INRA 1988)
// الشهر 7: 0.9 UFL | الشهر 8: 1.6 UFL | الشهر 9: 2.6 UFL
// ==========================================

type PregnancyStage =
  (typeof INRA_STANDARDS.PREGNANCY_STAGES)[number]

export function getPregnancyStage(
  daysPregnant?: number
): PregnancyStage | undefined {
  if (
    daysPregnant === undefined ||
    !Number.isFinite(daysPregnant)
  ) {
    return undefined
  }

  let current: PregnancyStage | undefined

  for (const stage of INRA_STANDARDS.PREGNANCY_STAGES) {
    if (daysPregnant > stage.fromDay) {
      current = stage
    }
  }

  return current
}

function resolvePregnancyStage(
  cow: Cow
): PregnancyStage | undefined {
  const stage =
    getPregnancyStage(
      getEffectiveDaysPregnant(cow)
    )

  if (stage) {
    return stage
  }

  /*
   * التحضير للولادة بدون أيام حمل معروفة:
   * نستعمل قيمة الشهر الأخير (الشهر 9).
   * أما إذا كانت أيام الحمل معروفة ومبكرة، فلا يفرض التجاوز اليدوي
   * احتياجات الشهر التاسع.
   */
  if (
    isCloseUpAnimal(cow) &&
    getEffectiveDaysPregnant(cow) === undefined
  ) {
    const stages =
      INRA_STANDARDS.PREGNANCY_STAGES

    return stages[stages.length - 1]
  }

  return undefined
}

// ==========================================
// نمو البقرة في الحلب الأول (INRA 1988)
// أول ولادة قبل 28 شهراً: 0.7 UFL / 55 PDI
// أول ولادة بعد 28 شهراً: 0.35 UFL / 25 PDI
// العجلات لها حساب نمو منفصل (حسب الزيادة اليومية)
// ==========================================

type FirstLactationGrowth = {
  ufl: number
  pdi: number
  ca: number
  p: number
}

const NO_GROWTH: FirstLactationGrowth = {
  ufl: 0,
  pdi: 0,
  ca: 0,
  p: 0,
}

function monthsBetween(
  from: Date,
  to: Date
): number {
  let months =
    (to.getFullYear() - from.getFullYear()) * 12 +
    (to.getMonth() - from.getMonth())

  if (to.getDate() < from.getDate()) {
    months -= 1
  }

  return Math.max(0, months)
}

export function getFirstLactationGrowth(
  cow: Cow
): FirstLactationGrowth {
  if (isHeiferAnimal(cow)) {
    return NO_GROWTH
  }

  if (
    getSafeNumber(cow.lactationNumber, 0) !== 1
  ) {
    return NO_GROWTH
  }

  const standard =
    INRA_STANDARDS.FIRST_LACTATION_GROWTH

  const birth = parseLocalDate(cow.birthDate)
  const firstCalving = parseLocalDate(cow.lastCalvingDate)

  /*
   * العمر عند أول ولادة إن توفر تاريخ الولادة،
   * وإلا نستعمل العمر الحالي. إذا لم يتوفر أي منهما
   * نستعمل القيمة الأقل (الأكثر تحفظاً).
   */
  const ageMonths =
    birth && firstCalving && firstCalving > birth
      ? monthsBetween(birth, firstCalving)
      : calculateCowAgeInMonths(cow.birthDate)

  if (
    ageMonths !== undefined &&
    ageMonths > 0 &&
    ageMonths < standard.AGE_LIMIT_MONTHS
  ) {
    return standard.YOUNG
  }

  return standard.OLDER
}

// ==========================================
// الزيادة اليومية المستهدفة للعجلة
// ==========================================

export function getHeiferTargetDailyGain(
  cow: Cow
): number {
  const enteredDailyGain = Math.min(
    2,
    getSafeNonNegativeNumber(
      cow.targetDailyGain
    )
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

  const weight =
    getSafeWeight(cow)

  const maintenance =
    weight > 0
      ? getSafeNonNegativeNumber(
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
      : 0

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

    const milkFat = Math.min(
      10,
      getSafeNonNegativeNumber(
        cow.milkFat,
        4
      )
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

  // احتياج الحمل حسب شهر الحمل (جدول INRA)
  const pregnancy =
    resolvePregnancyStage(cow)?.ufl ?? 0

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
      : getFirstLactationGrowth(cow).ufl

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

  const weight =
    getSafeWeight(cow)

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

  // احتياج الحمل حسب شهر الحمل (جدول INRA)
  const pregnancy =
    resolvePregnancyStage(cow)?.pdi ?? 0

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
      : getFirstLactationGrowth(cow).pdi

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
// سعة استهلاك المادة الجافة المتوقعة (kg DM/day)
// معادلة NRC 2001 للحلوب — هذه كمية كغ، وليست وحدات إشغال UEL.
// تُستعمل للمحسّن/الفجوات/العرض. لسعة الإشغال INRA انظر
// calculateIntakeCapacityUEL أدناه؛ لا تخلط الكميتين.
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
      Math.min(minimumDMI, calculatedIntake),
      Math.min(
        DRY_COW_MAX_DMI,
        maximumDMI
      )
    )
  }

  // ========================================
  // 3. الأبقار الحلوب
  // معادلة NRC 2001:
  // DMI = (0.372 × FCM + 0.0968 × PV^0.75) × (1 − e^(−0.192 × (WOL + 3.67)))
  // WOL = أسابيع الحلابة، FCM = حليب مصحح على 4% دهن
  // ========================================

  const milkProduction =
    getSafeMilkProduction(cow)

  const milkFat = Math.min(
    10,
    getSafeNonNegativeNumber(
      cow.milkFat,
      4
    )
  )

  const daysInMilk =
    getSafeNonNegativeNumber(
      cow.daysInMilk
    )

  const fatCorrectedMilk =
    0.4 * milkProduction +
    15 * milkProduction * (milkFat / 100)

  const weeksInMilk =
    daysInMilk / 7

  const lactationCurve =
    1 -
    Math.exp(
      -standard.NRC_LACTATION_RATE *
        (
          weeksInMilk +
          standard.NRC_LACTATION_OFFSET
        )
    )

  const rawDryMatterIntake =
    (
      standard.NRC_FCM_FACTOR *
        fatCorrectedMilk +
      standard.NRC_METABOLIC_WEIGHT_FACTOR *
        Math.pow(weight, 0.75)
    ) *
    lactationCurve

  const bodyConditionCorrection =
    (
      DEFAULT_BODY_CONDITION_SCORE -
      bodyConditionScore
    ) *
    bodyConditionFactor

  const estimatedIntake =
    rawDryMatterIntake + bodyConditionCorrection
  return clampNumber(
    estimatedIntake,
    Math.min(minimumDMI, Math.max(0, estimatedIntake)),
    maximumDMI
  )
}

// ==========================================
// احتياجات المعادن
// ==========================================
// سعة الاستهلاك بوحدات الإشغال UEL (INRA / Agabriel et al. 2007)
// CI (UEL/day) =
//   [13.9 + 0.015×(PV−600) + 0.15×PLpot + 1.5×(3−NEC)]
//   × IL × IG × IM
// - PV: الوزن الحي (kg)، NEC: حالة الجسم BCS.
// - PLpot: إنتاج الحليب الكامن؛ لا يتوفر في البيانات، فنقرّبه
//   بإنتاج الحليب اليومي الحالي dailyMilkProduction (تقريب موثّق:
//   يقلّل CI قليلًا في أول الحلابة حيث PLpot > الإنتاج الفعلي).
// - IL: مؤشر الحلابة = a + (1−a)(1−exp(−0.16×أسابيع الحلابة))،
//   a=0.6 للبكرية (lactationNumber=1) و0.7 لغيرها — اختيار موثّق
//   لغياب معامل في الكود الحالي.
// - IG: مؤشر الحمل = 0.8 + 0.2(1−exp(−0.25×(40−أسبوع الحمل)))
//   عند الحمل، وإلا 1. إن كان الحيوان Close-up دون أيام حمل
//   معروفة نفترض الأسبوع 37.
// - IM: مؤشر النضج = −0.1 + 1.1(1−exp(−0.08×العمر بالأشهر))،
//   مقصوصًا في [0.7, 1]؛ عمر غير معروف = 1 (بالغ).
// الجافة: PLpot=0 وIL=1 مع بقاء IG.
// العجلة: CI ≈ 0.022×BW UEL (جدول INRA: 300 kg ← 6.6 UEB).
// هذه الكمية UEL/day، وسعة الكغ الفعلية = CI ÷ قيمة إشغال العليقة.
// ==========================================

export function calculateIntakeCapacityUEL(
  cow: Cow
): number {
  const weight = getSafeWeight(cow)

  if (weight <= 0) {
    return 0
  }

  if (isHeiferAnimal(cow)) {
    return 0.022 * weight
  }

  const isDryCow = isDryCowAnimal(cow)

  const bodyConditionScore =
    getSafeBodyConditionScore(cow)

  // PLpot ≈ الإنتاج اليومي الحالي (تقريب موثّق أعلاه)
  const potentialMilk = isDryCow
    ? 0
    : getSafeMilkProduction(cow)

  const baseCapacity =
    13.9 +
    0.015 * (weight - 600) +
    0.15 * potentialMilk +
    1.5 * (3 - bodyConditionScore)

  // IL — مؤشر الحلابة
  let lactationIndex = 1

  if (!isDryCow) {
    const isPrimiparous =
      getSafeNumber(cow.lactationNumber, 0) === 1

    const a = isPrimiparous ? 0.6 : 0.7

    const weeksInMilk =
      getSafeNonNegativeNumber(cow.daysInMilk) / 7

    lactationIndex =
      a +
      (1 - a) *
        (1 - Math.exp(-0.16 * weeksInMilk))
  }

  // IG — مؤشر الحمل
  let gestationIndex = 1

  const daysPregnant =
    getEffectiveDaysPregnant(cow)

  if (daysPregnant !== undefined) {
    const gestationWeek = daysPregnant / 7

    gestationIndex =
      0.8 +
      0.2 *
        (1 -
          Math.exp(
            -0.25 * (40 - gestationWeek)
          ))
  } else if (isCloseUpAnimal(cow)) {
    // Close-up دون أيام حمل معروفة: نفترض الأسبوع 37
    gestationIndex =
      0.8 +
      0.2 * (1 - Math.exp(-0.25 * (40 - 37)))
  }

  // IM — مؤشر النضج
  const ageInMonths =
    calculateCowAgeInMonths(cow.birthDate)

  const maturityIndex =
    ageInMonths === undefined
      ? 1
      : clampNumber(
          -0.1 +
            1.1 *
              (1 -
                Math.exp(-0.08 * ageInMonths)),
          0.7,
          1
        )

  const capacity =
    baseCapacity *
    lactationIndex *
    gestationIndex *
    maturityIndex

  return Number.isFinite(capacity)
    ? Math.max(0, capacity)
    : 0
}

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
    const pregnancyStage =
      resolvePregnancyStage(cow)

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
      calcium:
        calcium +
        (pregnancyStage?.ca ?? 0),
      phosphorus:
        phosphorus +
        (pregnancyStage?.p ?? 0),
      magnesium,
    }
  }

  // ========================================
  // احتياجات الأبقار الحلوب والجافة
  // صيانة + إنتاج + حمل (حسب شهر الحمل) + نمو (الحلب الأول)
  // ========================================

  const milkProduction =
    isDryCow
      ? 0
      : getSafeMilkProduction(
          cow
        )

  const pregnancyStage =
    resolvePregnancyStage(cow)

  const growth =
    getFirstLactationGrowth(cow)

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
      calciumProduction +
      (pregnancyStage?.ca ?? 0) +
      growth.ca,

    phosphorus:
      phosphorusMaintenance +
      phosphorusProduction +
      (pregnancyStage?.p ?? 0) +
      growth.p,

    magnesium:
      magnesiumMinimum +
      magnesiumProduction,
  }
}
