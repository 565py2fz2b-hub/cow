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
// تركيب الحليب: TB (دهن) وTP (بروتين حقيقي) بالغرام/كغ
// الحقول المدخلة نسب مئوية (milkFat / milkProtein).
// غياب القيمة أو فسادها (≤0 أو متطرفة) يرجع للافتراضي
// المرجعي TB=40 وTP=31 غ/كغ بدل معاملتها كصفر.
// ==========================================

export function getMilkFatGPerKg(
  cow: Cow
): number {
  const percent = getSafeNumber(
    cow.milkFat,
    Number.NaN
  )

  if (
    !Number.isFinite(percent) ||
    percent <= 0 ||
    percent > 10
  ) {
    return (
      INRA_STANDARDS.ENERGY_PRODUCTION
        .DEFAULT_MILK_FAT_PERCENT * 10
    )
  }

  return percent * 10
}

export function getMilkProteinGPerKg(
  cow: Cow
): number {
  const percent = getSafeNumber(
    cow.milkProtein,
    Number.NaN
  )

  if (
    !Number.isFinite(percent) ||
    percent <= 0 ||
    percent > 8
  ) {
    return (
      INRA_STANDARDS.PROTEIN_PRODUCTION
        .DEFAULT_MILK_PROTEIN_PERCENT * 10
    )
  }

  return clampNumber(
    percent * 10,
    INRA_STANDARDS.PROTEIN_PRODUCTION
      .MIN_TP_G_PER_KG,
    INRA_STANDARDS.PROTEIN_PRODUCTION
      .MAX_TP_G_PER_KG
  )
}

// ==========================================
// احتياجات الحمل حسب شهر الحمل (INRA 1988)
// الشهر 7: 0.9 UFL | الشهر 8: 1.6 UFL | الشهر 9: 2.6 UFL
// ==========================================

type PregnancyStage =
  (typeof INRA_STANDARDS.PREGNANCY_STAGES)[number]

export type PregnancyTier = "light" | "standard" | "heavy"

/**
 * شريحة وزن المولود للحمل (PR #27): Jersey أو وزن
 * ≤480كغ خفيف، سلالة ثقيلة أو وزن ≥780كغ ثقيل، غير
 * ذلك قياسي. وسيط سلالة/وزن موثق لغياب حقل وزن مولود
 * متوقع؛ يزيل تساوي Jersey ‏340كغ مع Holstein ‏700كغ.
 */
export function getPregnancyTier(cow?: Cow): PregnancyTier {
  if (!cow) return "standard"
  const breed = (cow.breed ?? "").toLowerCase()
  const weight = getSafeWeight(cow)
  if (
    breed.includes("jersey") ||
    (weight > 0 && weight <= 480)
  ) {
    return "light"
  }
  if (
    breed.includes("simmental") ||
    breed.includes("fleckvieh") ||
    breed.includes("charolais") ||
    weight >= 780
  ) {
    return "heavy"
  }
  return "standard"
}

export function getPregnancyStage(
  daysPregnant?: number,
  cow?: Cow
): PregnancyStage | undefined {
  if (
    daysPregnant === undefined ||
    !Number.isFinite(daysPregnant)
  ) {
    return undefined
  }

  const stages =
    INRA_STANDARDS.PREGNANCY_TIERS[getPregnancyTier(cow)]
  const halfWindow =
    INRA_STANDARDS.GESTATION.STAGE_SMOOTHING_HALF_WINDOW_DAYS

  // تنعيم خطي بعد حدود الأشهر (14 يومًا): قيم الجدول
  // متوسطات شهرية، فقفزة 210→211 (+0.7 UFL) و240→241
  // (+1.0 UFL) بيوم واحد مصطنعة. الاستيفاء من قيمة
  // الشهر السابق عند الحد إلى قيمة الشهر الجديد بعد
  // 14 يومًا يحفظ قيم ما قبل الحد ومنتصف الشهر كما هي
  // ويجعل التغير اليومي ≤0.08 UFL.
  const zeroStage: PregnancyStage = {
    month: 6,
    fromDay: stages[0].fromDay - 30,
    ufl: 0,
    pdi: 0,
    ca: 0,
    p: 0,
    caAbs: 0,
    pAbs: 0,
  }
  const points = [zeroStage, ...stages]

  for (let i = 1; i < points.length; i++) {
    const boundary = points[i].fromDay
    if (
      daysPregnant > boundary &&
      daysPregnant < boundary + 2 * halfWindow
    ) {
      const prev = points[i - 1]
      const next = points[i]
      const t = (daysPregnant - boundary) / (2 * halfWindow)
      const mix = (a: number, b: number) => a + (b - a) * t
      return {
        month: t < 0.5 ? prev.month : next.month,
        fromDay: boundary,
        ufl: mix(prev.ufl, next.ufl),
        pdi: mix(prev.pdi, next.pdi),
        ca: mix(prev.ca, next.ca),
        p: mix(prev.p, next.p),
        caAbs: mix(prev.caAbs, next.caAbs),
        pAbs: mix(prev.pAbs, next.pAbs),
      }
    }
  }

  let current: PregnancyStage | undefined
  for (const stage of stages) {
    if (daysPregnant > stage.fromDay) {
      current = stage
    }
  }
  return current
}

function resolvePregnancyStage(
  cow: Cow
): PregnancyStage | undefined {
  const stage = getPregnancyStage(
    getEffectiveDaysPregnant(cow),
    cow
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
      INRA_STANDARDS.PREGNANCY_TIERS[getPregnancyTier(cow)]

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

/**
 * الزيادة اليومية الفعلية المستعملة في نمو العجلة (طاقة/
 * بروتين/Ca_abs/P_abs): في آخر الحمل (≥250 يومًا) تُقصّ
 * عند هدف النمو الأمومي الهيكلي 0.25 كغ/يوم، لأن زيادة
 * الوزن عندها جنين/مشيمة/سوائل محسوبة في بند الحمل —
 * تكديس النمو الكامل 0.6 فوق حمل الشهر التاسع عدّ مزدوج
 * (Nora-G: 10.06 UFL لعجلة 550كغ مقابل 7.9 لجافة 650كغ).
 * خارج آخر الحمل الهدف الكامل كما هو، ولو أدخل المستخدم
 * targetDailyGain أكبر يُقصّ أيضًا في هذه الفترة.
 */
export function getHeiferEffectiveDailyGain(
  cow: Cow
): number {
  const targetGain = getHeiferTargetDailyGain(cow)

  if (!isHeiferAnimal(cow)) {
    return targetGain
  }

  const daysPregnant = getEffectiveDaysPregnant(cow)
  const standard = INRA_STANDARDS.ENERGY_GROWTH

  if (
    daysPregnant !== undefined &&
    daysPregnant >= standard.LATE_GESTATION_FROM_DAY
  ) {
    return Math.min(
      targetGain,
      standard.LATE_GESTATION_TARGET_DAILY_GAIN
    )
  }

  return targetGain
}

// ==========================================
// منهجية الدروس (Agabriel 2007): إسكان/نشاط، تعبئة احتياطي،
// تصحيح طاقي E — الثوابت والمصادر في inra-standards.ts
// ==========================================

export function getHousingActivityFactor(cow: Cow): number {
  const factors = INRA_STANDARDS.HOUSING_ACTIVITY
  return cow.housingSystem === "A2"
    ? factors.A2
    : cow.housingSystem === "A3"
      ? factors.A3
      : factors.A1
}

/**
 * تعبئة الاحتياطي (mobilisation des réserves) UFL/يوم — مقدار
 * موجب يُخصم من الطاقة الواجب تغطيتها بالعليقة في بداية الحلب.
 * يطابق مرساة TD: أسبوع 3 + note ولادة 3 + كامن 7000 ← 4.2.
 * صفر للجافة/العجلة وبعد الأسبوع 12.
 */
export function calculateMobilisation(cow: Cow): number {
  if (
    isHeiferAnimal(cow) ||
    isDryCowAnimal(cow) ||
    !isLactatingCowAnimal(cow)
  ) {
    return 0
  }

  const milk = getSafeMilkProduction(cow)
  const daysInMilk = getSafeNonNegativeNumber(cow.daysInMilk)
  const standard = INRA_STANDARDS.MOBILISATION
  const week = daysInMilk / 7

  if (milk <= 0 || week >= 12) {
    return 0
  }

  const enteredPotential = getSafeNumber(
    cow.potential305MilkKg,
    Number.NaN
  )
  // كامن مُدخل فعلًا يُحترم كما هو (3000 يبقى 3000 فيعطي
  // أساسًا سالبًا يُصفَّر أدناه، لا يُرفع قسرًا إلى 4000)؛
  // حد MIN يخص التقدير عند غياب الحقل فقط
  const potential =
    Number.isFinite(enteredPotential) && enteredPotential > 0
      ? Math.min(enteredPotential, standard.MAX_POTENTIAL_KG)
      : clampNumber(
          milk * standard.POTENTIAL_ESTIMATE_FACTOR,
          standard.MIN_POTENTIAL_KG,
          standard.MAX_POTENTIAL_KG
        )

  const base = Math.max(
    0,
    standard.POTENTIAL_INTERCEPT +
      standard.POTENTIAL_SLOPE * potential
  )

  // عامل الأسبوع باستيفاء خطي بين نقاط الثوابت
  const points = standard.WEEK_FACTORS
  let weekFactor = 0
  for (let i = 0; i < points.length - 1; i++) {
    const [w0, f0] = points[i]
    const [w1, f1] = points[i + 1]
    if (week >= w0 && week <= w1) {
      weekFactor =
        w1 === w0 ? f0 : f0 + ((f1 - f0) * (week - w0)) / (w1 - w0)
      break
    }
  }

  const calvingBcsRaw = getSafeNumber(
    cow.calvingBodyConditionScore,
    Number.NaN
  )
  const calvingBcs =
    Number.isFinite(calvingBcsRaw) && calvingBcsRaw > 0
      ? clampNumber(calvingBcsRaw, 1, 5)
      : getSafeBodyConditionScore(cow)

  let bcsFactor = clampNumber(
    1 + standard.BCS_SLOPE * (calvingBcs - standard.BCS_REFERENCE),
    standard.BCS_FACTOR_MIN,
    standard.BCS_FACTOR_MAX
  )

  // BCS الحالي هبط فعلًا: note الولادة العالية لا ترفع
  // التعبئة بعد — تجميد العامل عند 1.0 عند ≤2.75 وإيقاف
  // الزيادة تمامًا (عامل ≤1.0) عند ≤2.5
  const currentBcs = getSafeBodyConditionScore(cow)
  if (
    currentBcs <= standard.BCS_FREEZE_CURRENT ||
    currentBcs <= standard.BCS_STOP_CURRENT
  ) {
    bcsFactor = Math.min(bcsFactor, 1)
  }

  // السقف بعد ضرب العامليْن لا قبلهما، وإلا تجاوزته بقرة
  // سمينة عند الولادة (5.3×1.225=6.49 عند BCS ولادة 4.5)
  const mobilisation = base * weekFactor * bcsFactor
  return Number.isFinite(mobilisation)
    ? clampNumber(mobilisation, 0, standard.MAX_UFL_PER_DAY)
    : 0
}

/**
 * تعبئة تقديرية (منهجية TD) سارية على هذه البقرة: ΔBW
 * غائب تمامًا، بداية إدرار (≤60 يومًا)، وتعبئة موجبة.
 * عندها يبني المحسّن نحو الاحتياج قبل التعبئة ويملأ
 * السعة الآمنة، والتعبئة الفعلية هي العجز المتبقي فقط.
 * ΔBW الصريح (حتى صفر) يلغيها فيخرج من هذا التعريف.
 */
export function getEstimatedMobilisation(cow: Cow): number {
  const weightChangeRaw = getSafeNumber(
    cow.dailyWeightChangeKg,
    Number.NaN
  )
  if (Number.isFinite(weightChangeRaw)) {
    return 0
  }
  if (
    getSafeNonNegativeNumber(cow.daysInMilk) >
    INRA_STANDARDS.MOBILISATION.EARLY_LACTATION_DAYS
  ) {
    return 0
  }
  return calculateMobilisation(cow)
}

/**
 * Correction énergétique E (UFL/يوم) لعليقة معلومة العلف الخشن
 * الأساسي — إعادة بناء خطية من زوايا جدول TD (انظر الثوابت).
 * صفر دون قيم خشن أو دون إنتاج.
 */
export function calculateCorrectionE(
  cow: Cow,
  forageFillValue?: number,
  forageUfl?: number
): number {
  if (
    forageFillValue === undefined ||
    forageUfl === undefined ||
    !Number.isFinite(forageFillValue) ||
    !Number.isFinite(forageUfl) ||
    forageFillValue <= 0 ||
    forageUfl <= 0 ||
    isHeiferAnimal(cow) ||
    isDryCowAnimal(cow) ||
    !isLactatingCowAnimal(cow)
  ) {
    return 0
  }

  const milk = getSafeMilkProduction(cow)
  if (milk <= 0) {
    return 0
  }

  const standard = INRA_STANDARDS.CORRECTION_E
  const atReferenceMilk =
    standard.CENTER_E +
    standard.VEF_SLOPE * (forageFillValue - standard.CENTER_VEF) +
    standard.UFL_SLOPE * (forageUfl - standard.CENTER_UFL)

  const correction =
    atReferenceMilk * (milk / standard.REFERENCE_MILK_KG)

  return clampNumber(
    Number.isFinite(correction) ? correction : 0,
    0,
    standard.MAX_E
  )
}

export interface EnergyNeedsOptions {
  // قيم العلف الخشن الأساسي في العليقة لتصحيح E (اختياري)
  forageFillValue?: number
  forageUfl?: number
  // مدة حمل المزرعة (يوم، افتراضي 280) لمرجع IG في CI
  farmGestationDays?: number
}


/**
 * ΔBW الفعّال حسابيًا: في آخر شهر حمل للجافة البالغة
 * (≥ مدة الحمل−30) يُقصّ الكسب الصريح عند 0.25 كغ/يوم
 * (PR #27، X14: ‏+0.4 عند حمل268) — دفعة وزن في آخر
 * شهر لا تُترجم حالة جسم آمنة وتخاطر بعسر ولادة/كبد
 * دهني؛ القصّ موثق ويُعلن بتنبيه في التحقق، والقيمة
 * المدخلة نفسها لا تتغير في البيانات.
 */
export function getEffectiveWeightChangeKg(
  cow: Cow,
  farmGestationDays: number = INRA_STANDARDS.GESTATION.LENGTH_DAYS
): number {
  const raw = getSafeNumber(cow.dailyWeightChangeKg, Number.NaN)
  if (!Number.isFinite(raw)) return Number.NaN
  const clamped = clampNumber(
    raw,
    -INRA_STANDARDS.WEIGHT_CHANGE.MAX_ABS_KG_PER_DAY,
    INRA_STANDARDS.WEIGHT_CHANGE.MAX_ABS_KG_PER_DAY
  )
  const daysPregnant = getEffectiveDaysPregnant(cow)
  if (
    clamped > 0.25 &&
    isDryCowAnimal(cow) &&
    !isHeiferAnimal(cow) &&
    daysPregnant !== undefined &&
    daysPregnant >= farmGestationDays - 30
  ) {
    return 0.25
  }
  return clamped
}

/**
 * قرار دمج واحد مشترك بين UFL وPDI لنمو أول إدرار
 * وكسب ΔBW>0 (PR #27): المقارنة بالكيلوغرام — كسب
 * صريح ≥ كغ النمو الضمني (نمو UFL ÷ كلفة كسب الكغ)
 * يعني فرع ΔBW للبندين معًا، وإلا فرع النمو للبندين
 * معًا. سابقًا max مستقل لكل بند أعطى Lina طاقة من
 * فرع الكسب وبروتينًا من فرع النمو في آن واحد.
 */
export function resolveGrowthGain(cow: Cow): {
  ufl: number
  pdi: number
  merged: boolean
  branch: "growth" | "gain" | "none"
} {
  const growth = getFirstLactationGrowth(cow)
  const weightChange = getEffectiveWeightChangeKg(cow)
  const gainKg =
    Number.isFinite(weightChange) && weightChange > 0
      ? weightChange
      : 0
  if (growth.ufl <= 0) {
    return {
      ufl: gainKg * INRA_STANDARDS.WEIGHT_CHANGE.GAIN_COST_UFL_PER_KG,
      pdi: gainKg * INRA_STANDARDS.WEIGHT_CHANGE.GAIN_PDI_PER_KG,
      merged: false,
      branch: gainKg > 0 ? "gain" : "none",
    }
  }
  if (gainKg <= 0) {
    return { ufl: growth.ufl, pdi: growth.pdi, merged: false, branch: "growth" }
  }
  const impliedGrowthKg =
    growth.ufl / INRA_STANDARDS.WEIGHT_CHANGE.GAIN_COST_UFL_PER_KG
  if (gainKg >= impliedGrowthKg) {
    return {
      ufl: gainKg * INRA_STANDARDS.WEIGHT_CHANGE.GAIN_COST_UFL_PER_KG,
      pdi: gainKg * INRA_STANDARDS.WEIGHT_CHANGE.GAIN_PDI_PER_KG,
      merged: true,
      branch: "gain",
    }
  }
  return { ufl: growth.ufl, pdi: growth.pdi, merged: true, branch: "growth" }
}

// ==========================================
// احتياجات الطاقة UFL/يوم
// total = صيانة + إنتاج + حمل + نمو + تصحيح E − تعبئة احتياطي
// أي الطاقة الواجب تغطيتها بالعليقة (منهجية TD).
// ==========================================

export function calculateEnergyNeeds(
  cow: Cow,
  options?: EnergyNeedsOptions
): NutritionNeeds {
  const isHeifer =
    isHeiferAnimal(cow)

  const isDryCow =
    isDryCowAnimal(cow)

  const isLactating =
    isLactatingCowAnimal(cow)

  const weight =
    getSafeWeight(cow)

  // صيانة الطاقة × معامل الإسكان/النشاط A1/A2/A3
  // (غياب الحقل = A1، فلا تتغير بيانات قديمة)
  const maintenance =
    weight > 0
      ? (getSafeNonNegativeNumber(
          INRA_STANDARDS
            .ENERGY_MAINTENANCE
            .BASE
        ) +
        getSafeNonNegativeNumber(
          INRA_STANDARDS
            .ENERGY_MAINTENANCE
            .WEIGHT_FACTOR
        ) *
          weight) *
        getHousingActivityFactor(cow)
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

    // تصحيح متماثل بتركيب الحليب (INRA الكلاسيكي):
    // UFL/kg = 0.44 + 0.0055×(TB−40) + 0.0033×(TP−31)
    // الدهن/البروتين تحت المرجع ينقّصان الاحتياج كما يرفعانه فوقه.
    const standard =
      INRA_STANDARDS.ENERGY_PRODUCTION

    const uflPerKgMilk = clampNumber(
      standard.PER_KG_MILK_BASE +
        standard.TB_COEFFICIENT *
          (getMilkFatGPerKg(cow) -
            standard.TB_REFERENCE) +
        standard.TP_COEFFICIENT *
          (getMilkProteinGPerKg(cow) -
            standard.TP_REFERENCE),
      standard.MIN_PER_KG_MILK,
      standard.MAX_PER_KG_MILK
    )

    production =
      milkProduction * uflPerKgMilk
  }

  // احتياج الحمل حسب شهر الحمل (جدول INRA)
  const pregnancy =
    resolvePregnancyStage(cow)?.ufl ?? 0

  const baseGrowth =
    isHeifer
      ? getSafeNonNegativeNumber(
          INRA_STANDARDS
            .ENERGY_GROWTH
            .PER_KG_GAIN
        ) *
        getHeiferEffectiveDailyGain(
          cow
        )
      : getFirstLactationGrowth(cow).ufl

  // غياب options كليًا = عرض احتياج قبل تركيب عليقة:
  // E تقديري بقيم خشن نموذجي من المكتبة (سيلاج عشب
  // VEF=1.00/UFL=0.88) حتى تتطابق كل شاشات الملخص مع
  // التفصيل. options={} صراحة = لا E (سياق عليقة بلا
  // خشن)، وقيم خشن فعلية = E الفعلي للمحسّن/التحقق.
  const correctionE = calculateCorrectionE(
    cow,
    options === undefined
      ? INRA_STANDARDS.CORRECTION_E.ESTIMATED_FORAGE_VEF
      : options.forageFillValue,
    options === undefined
      ? INRA_STANDARDS.CORRECTION_E.ESTIMATED_FORAGE_UFL
      : options.forageUfl
  )

  // تغيّر الوزن الصريح ΔBW يلغي التعبئة التقديرية تمامًا:
  // قيمة مُدخلة فعلًا (سالبة أو صفر أو موجبة) هي المصدر
  // الوحيد — فقدان صريح = ائتمان 1.45 UFL/كغ فقط، صفر
  // صريح = لا تعبئة، كسب صريح = كلفة 3.01 UFL/كغ.
  // التعبئة التقديرية (منهجية TD) تُستعمل فقط عند غياب
  // الحقل (undefined/NaN). أخذ max بينهما كان يضخّم
  // الخصم: فقدان -0.5 عند DIM60 أعطى 2.81 بدل 0.725.
  const weightChangeRaw = getSafeNumber(
    cow.dailyWeightChangeKg,
    Number.NaN
  )
  const hasExplicitWeightChange =
    Number.isFinite(weightChangeRaw)
  const weightChange = hasExplicitWeightChange
    ? getEffectiveWeightChangeKg(cow, options?.farmGestationDays)
    : 0
  let effectiveMobilisation = hasExplicitWeightChange
    ? 0
    : calculateMobilisation(cow)
  let weightChangeAdjustment = 0
  // نمو أول إدرار وكسب ΔBW>0 عند البكرة هما الكسب نفسه:
  // يُدمجان بالأكبر لا بالجمع، موحّدًا مع قاعدة PDI.
  // الجمع كان يعطي Lina-P1 ‏0.70+0.75=1.45 UFL أي كسب
  // ~0.48 كغ/يوم بدل +0.25 المدخلة. البالغة بلا نمو أول
  // إدرار تبقى كلفة كسب فقط، والبكرة بلا ΔBW نموًا فقط.
  let growth = baseGrowth
  let growthGainMerged = false
  if (weightChange < 0) {
    effectiveMobilisation =
      -weightChange *
      INRA_STANDARDS.WEIGHT_CHANGE.LOSS_CREDIT_UFL_PER_KG
  } else if (weightChange > 0) {
    if (!isHeifer && baseGrowth > 0) {
      // قرار واحد مشترك UFL+PDI (resolveGrowthGain)
      const resolved = resolveGrowthGain(cow)
      growth = resolved.ufl
      growthGainMerged = resolved.merged
    } else if (!isHeifer) {
      weightChangeAdjustment =
        weightChange *
        INRA_STANDARDS.WEIGHT_CHANGE.GAIN_COST_UFL_PER_KG
    } else {
      weightChangeAdjustment =
        weightChange *
        INRA_STANDARDS.WEIGHT_CHANGE.GAIN_COST_UFL_PER_KG
    }
  }

  // التعبئة لا تتجاوز مجموع البنود حتى لا يصبح الاحتياج سالبًا
  const mobilisation = Math.min(
    effectiveMobilisation,
    maintenance +
      production +
      pregnancy +
      growth +
      correctionE +
      weightChangeAdjustment
  )

  const total =
    maintenance +
    production +
    pregnancy +
    growth +
    correctionE +
    weightChangeAdjustment -
    mobilisation

  return {
    maintenance,
    production,
    pregnancy,
    growth,
    correctionE,
    // فصل E (PR #27): الاحتياج الأساسي قبل تصحيح E
    // التقديري (T01: ‏19.45 أساسي +1.74 E = 21.19).
    // E تقدير خطي تقريبي مرتبط بالحليب وخشن نموذجي،
    // لا جدول TD الكامل — يُعرض منفصلًا لا مدمجًا صامتًا
    baseTotal: total - correctionE,
    correctionENote:
      correctionE > 0
        ? "تصحيح E تقدير خطي تقريبي مرتبط بكمية الحليب وخشن نموذجي، لا جدول TD الكامل"
        : undefined,
    mobilisation,
    weightChangeAdjustment,
    growthGainMerged,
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

  // بروتين الحليب من TP الحقيقي: PDI = حليب × TP ÷ effPDI
  // effPDI ثابتة 0.64 كخطوة أولى نحو effPDI المتغيرة في 2018
  // (انظر PROTEIN_PRODUCTION في inra-standards).
  const production =
    isLactating &&
    !isHeifer &&
    !isDryCow
      ? (getSafeMilkProduction(cow) *
          getMilkProteinGPerKg(cow)) /
        INRA_STANDARDS.PROTEIN_PRODUCTION
          .EFF_PDI
      : 0

  // احتياج الحمل حسب شهر الحمل (جدول INRA)
  const pregnancy =
    resolvePregnancyStage(cow)?.pdi ?? 0

  // نمو/كسب: العجلة بزيادة مستهدفة (270 غ/كغ). البالغة:
  // الأكبر بين نمو أول إدرار وPDI كسب الوزن الصريح ΔBW>0
  // (~130 غ/كغ، انظر WEIGHT_CHANGE) حتى لا يزدوج البندان
  // على الكسب نفسه؛ ΔBW≤0 لا يضيف شيئًا.
  const growth = isHeifer
    ? getSafeNonNegativeNumber(
        INRA_STANDARDS.PROTEIN_GROWTH.PER_KG_GAIN
      ) * getHeiferEffectiveDailyGain(cow)
    : // نفس قرار الدمج الواحد المستعمل في الطاقة
      resolveGrowthGain(cow).pdi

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
// سعة الاستهلاك بوحدات الإشغال UEL — صيغة INRA 2018 المنشورة
// (INRAtion V5، كما نُشرت في Peer Community Journal 2026،
//  doi:10.24072/pcjournal.695):
// CI (UEL/day) =
//   [14.25 + 0.015×(PV−600) + 0.11×حليب + (2.5−BCS)]
//   × Ind_gest × Ind_mat × Ind_PDI
// - Ind_gest = 0.8 + 0.2(1−exp(−0.25×(40−أسبوع الحمل)))؛
//   غير الحامل = 1، وClose-up دون أيام حمل معروفة = أسبوع 37.
// - Ind_mat = −0.1 + 1.1(1−exp(−0.08×العمر بالأشهر)) مقصوصًا
//   في [0.7, 1]؛ عمر غير معروف = 1 (بالغ).
// - Ind_PDI = 0.91 + 0.115/(1+exp(0.13×(90−PDI/UFL العليقة)))؛
//   يحتاج نسبة PDI/UFL في العليقة، فتُمرَّر اختياريًا
//   (dietPdiPerUfl). عند غيابها Ind_PDI=1، وهو ما يقابل
//   نسبة ≈100 غ PDI/UFL (عليقة متوازنة نموذجية).
// إضافة موثقة فوق الصيغة: مؤشر IL المنشور مطبّعًا عند
// الأسبوع 8 (انظر INTAKE_CAPACITY_EARLY_LACTATION لتشخيص
// العدّ المزدوج) للحلوب فقط. IG وIM المنشوران هما نفسهما
// Ind_gest وInd_mat أعلاه، فلا يُضربان مرة ثانية. العجلة
// تبقى تقريب UEB ‏0.022×BW دون ضرب IG/IM فوقه: القيمة
// التجريبية للنامية تتضمن أثر العمر/الحمل ضمنيًا وضرب
// المؤشرين فوقها عدّ مزدوج بلا معادلة قاعدة منشورة
// (Eq. 2.3 غير متاحة)؛ يُعرضان تشخيصيًا فقط.
// تقريبات موثقة باقية: «حليب» هنا إنتاج كامن/وهمي في 2018،
// نقرّبه بالإنتاج اليومي الحالي للحلوب وبصفر للجافة (لا حقل
// إنتاج كامن في البيانات). العجلة: CI ≈ 0.022×BW، وهي
// وحدة تقريبية لمرحلة النمو أقرب إلى UEB (وحدة إشغال
// الأبقار غير الحلوب في النظام الكلاسيكي؛ جدول INRA:
// 300 kg ← 6.6 UEB) لا UEL حلوب حقيقية — تُعرض موسومة
// كتقريب UEB في بطاقة الاحتياجات حتى مرحلة لاحقة.
// هذه الكمية UEL/day، وسعة الكغ الفعلية = CI ÷ إشغال العليقة.
// ==========================================

/**
 * مؤشر الإدرار IL المنشور خامًا:
 * IL = a + (1−a)(1−e^(−0.16·SemL))، a=0.6 للبكيرة
 * (موسم أول) و0.7 لمتعددة المواسم. أسبوع1: 0.659/0.744،
 * أسبوع8: 0.889/0.917، أسبوع16: 0.969/0.977.
 */
export function calculateLactationIntakeIndex(
  weekInMilk: number,
  lactationNumber?: number
): number {
  const standard = INRA_STANDARDS.INTAKE_CAPACITY_EARLY_LACTATION
  const a =
    lactationNumber !== undefined && lactationNumber <= 1
      ? standard.IL_A_PRIMIPAROUS
      : standard.IL_A_MULTIPAROUS
  const week = getSafeNonNegativeNumber(weekInMilk)
  return a + (1 - a) * (1 - Math.exp(-standard.IL_RATE * week))
}

/**
 * مؤشر الحمل IG المنشور:
 * IG = 0.8 + 0.2(1−e^(−0.25(40−SemG)))؛ أسبوع38=0.879،
 * أسبوع40=0.800. هو Ind_gest نفسه في CI أدناه.
 */
export function calculateGestationIntakeIndex(
  weekPregnant: number,
  farmGestationDays: number = INRA_STANDARDS.GESTATION.LENGTH_DAYS
): number {
  const standard = INRA_STANDARDS.INTAKE_CAPACITY_EARLY_LACTATION
  const week = getSafeNonNegativeNumber(weekPregnant)
  const referenceWeek =
    Number.isFinite(farmGestationDays) && farmGestationDays > 0
      ? farmGestationDays / 7
      : standard.IG_REFERENCE_WEEK
  // تقييد الأس (PR #27): الصيغة تنتهي عند أسبوع الولادة
  // المرجعي؛ ما بعده IG=0.800 ثابت لا استقراء هابط
  // (X10 يوم282 كان 0.785 ويوم294 ‏0.670 بلا تقييد)
  const weeksToCalving = Math.max(0, referenceWeek - week)
  return (
    0.8 +
    0.2 * (1 - Math.exp(-standard.IG_RATE * weeksToCalving))
  )
}

/**
 * مؤشر النضج IM المنشور خامًا:
 * IM = −0.1 + 1.1(1−e^(−0.08·العمر_شهر))؛ 24 شهرًا=0.839.
 * في CI يُقصّ عند [0.7, 1] كما كان.
 */
export function calculateMaturityIntakeIndex(
  ageInMonths: number
): number {
  const standard = INRA_STANDARDS.INTAKE_CAPACITY_EARLY_LACTATION
  const age = getSafeNonNegativeNumber(ageInMonths)
  return -0.1 + 1.1 * (1 - Math.exp(-standard.IM_RATE * age))
}

/**
 * عامل سعة بداية الإدرار المستعمل فعليًا في CI: IL
 * المنشور مطبّعًا عند الأسبوع 8، min(1, IL(SemL)/IL(8))،
 * تجنبًا لخصم أثر بداية الإدرار مرتين فوق قاعدة CI
 * بالحليب الحالي (التشخيص الكامل في الثوابت). الجافة/
 * العجلة/بلا حليب فعلي = 1 دائمًا.
 */
export function getEarlyLactationIntakeFactor(cow: Cow): number {
  if (
    isHeiferAnimal(cow) ||
    isDryCowAnimal(cow) ||
    getSafeMilkProduction(cow) <= 0
  ) {
    return 1
  }
  const standard = INRA_STANDARDS.INTAKE_CAPACITY_EARLY_LACTATION
  const weekInMilk = getSafeNonNegativeNumber(cow.daysInMilk) / 7
  const lactationNumber = getSafeNumber(cow.lactationNumber, 0)
  const raw = calculateLactationIntakeIndex(
    weekInMilk,
    lactationNumber
  )
  const reference = calculateLactationIntakeIndex(
    standard.IL_NORMALIZATION_WEEK,
    lactationNumber
  )
  return Math.min(1, raw / reference)
}

export function calculateIntakeCapacityUEL(
  cow: Cow,
  dietPdiPerUfl?: number,
  farmGestationDays?: number
): number {
  const weight = getSafeWeight(cow)

  if (weight <= 0) {
    return 0
  }

  if (isHeiferAnimal(cow)) {
    // تقريب UEB للعجلة النامية (انظر الترويسة أعلاه)
    return 0.022 * weight
  }

  const isDryCow = isDryCowAnimal(cow)

  const bodyConditionScore =
    getSafeBodyConditionScore(cow)

  // الإنتاج الكامن/الوهمي مقرَّب بالإنتاج الحالي (تقريب موثّق أعلاه)
  const milkYield = isDryCow
    ? 0
    : getSafeMilkProduction(cow)

  const baseCapacity =
    14.25 +
    0.015 * (weight - 600) +
    0.11 * milkYield +
    (2.5 - bodyConditionScore)

  // Ind_gest — مؤشر الحمل
  let gestationIndex = 1

  const daysPregnant =
    getEffectiveDaysPregnant(cow)

  if (daysPregnant !== undefined) {
    const gestationWeek = daysPregnant / 7

    gestationIndex =
      calculateGestationIntakeIndex(gestationWeek, farmGestationDays)
  } else if (isCloseUpAnimal(cow)) {
    // Close-up دون أيام حمل معروفة: نفترض الأسبوع 37
    gestationIndex = calculateGestationIntakeIndex(37, farmGestationDays)
  }

  // Ind_mat — مؤشر النضج
  const ageInMonths =
    calculateCowAgeInMonths(cow.birthDate)

  const maturityIndex =
    ageInMonths === undefined
      ? 1
      : clampNumber(
          calculateMaturityIntakeIndex(ageInMonths),
          0.7,
          1
        )

  // Ind_PDI — مؤشر بروتين العليقة (غياب النسبة = 1، انظر أعلاه)
  const pdiIndex =
    dietPdiPerUfl !== undefined &&
    Number.isFinite(dietPdiPerUfl) &&
    dietPdiPerUfl > 0
      ? 0.91 +
        0.115 /
          (1 +
            Math.exp(
              0.13 * (90 - dietPdiPerUfl)
            ))
      : 1

  const capacity =
    baseCapacity *
    gestationIndex *
    maturityIndex *
    pdiIndex *
    // IL بداية الإدرار (إضافة كلاسيكية موثقة، انظر الترويسة)
    getEarlyLactationIntakeFactor(cow)

  return Number.isFinite(capacity)
    ? Math.max(0, capacity)
    : 0
}

/**
 * كسر Mg المستهدف من المادة الجافة المتوقعة حسب المرحلة:
 * Close-up ‏0.35% MS، جافة/عجلة خارج التحضير 0.22% MS،
 * حلوب 0.20% MS (الأرضية القائمة). انظر MINERALS.MAGNESIUM.
 */
export function getMagnesiumFractionOfDmi(cow: Cow): number {
  const standard = INRA_STANDARDS.MINERALS.MAGNESIUM

  if (isCloseUpAnimal(cow)) {
    return standard.CLOSE_UP_MIN_FRACTION_OF_DMI
  }

  if (
    isHeiferAnimal(cow) ||
    isDryCowAnimal(cow) ||
    getSafeMilkProduction(cow) <= 0
  ) {
    return standard.FAR_OFF_MIN_FRACTION_OF_DMI
  }

  return standard.MIN_FRACTION_OF_DMI
}

// ==========================================
// احتياجات المعادن الإجمالية (Ca/P: INRA 1988؛ Mg: انظر الثوابت)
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

    // Mg العجلة: الأكبر بين أرضية الوزن القديمة وهدف
    // نسبة MS المتوقعة (Far-off ‏0.22%، Close-up ‏0.35%)؛
    // أرضية الوزن وحدها 11غ عند 550كغ أي 0.10% MS زائفة
    const magnesium = Math.max(
      getSafeNonNegativeNumber(
        INRA_STANDARDS
          .MINERALS.MAGNESIUM
          .GROWTH
      ) *
        weight,
      getMagnesiumFractionOfDmi(cow) *
        calculateIntakeCapacity(cow) *
        1000
    )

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

  // حد أدنى عملي كنسبة من DMI المتوقع (NRC، كغ MS/يوم):
  // حلوب 0.20%، جافة Far-off ‏0.22%، Close-up ‏0.35%.
  // calculateIntakeCapacity لا تعتمد على المعادن، فلا دورة اعتماد.
  const magnesiumDmiFloor =
    getMagnesiumFractionOfDmi(cow) *
    calculateIntakeCapacity(cow) *
    1000

  const magnesium = Math.max(
    magnesiumMinimum + magnesiumProduction,
    magnesiumDmiFloor
  )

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

    magnesium,
  }
}

// ==========================================
// احتياجات Ca_abs/P_abs (غ/يوم) — أساس Agabriel 2007 الامتصاصي
// صيانة مرتبطة بـMSI المتوقعة + إنتاج + حمل + نمو.
// يقارن بـapports Ca_abs/P_abs فقط، لا بالإجمالي.
// ==========================================

export interface AbsorbableMineralNeeds {
  calciumAbsorbable: number
  phosphorusAbsorbable: number
  maintenance: { calciumAbsorbable: number; phosphorusAbsorbable: number }
  production: { calciumAbsorbable: number; phosphorusAbsorbable: number }
  pregnancy: { calciumAbsorbable: number; phosphorusAbsorbable: number }
  growth: { calciumAbsorbable: number; phosphorusAbsorbable: number }
}

export function calculateAbsorbableMineralNeeds(
  cow: Cow
): AbsorbableMineralNeeds {
  const zero = { calciumAbsorbable: 0, phosphorusAbsorbable: 0 }
  const weight = getSafeWeight(cow)

  if (weight <= 0) {
    return {
      ...zero,
      maintenance: { ...zero },
      production: { ...zero },
      pregnancy: { ...zero },
      growth: { ...zero },
    }
  }

  const standard = INRA_STANDARDS.ABSORBABLE_MINERALS
  const isHeifer = isHeiferAnimal(cow)
  const isDryCow = isDryCowAnimal(cow)

  // MSI المتوقعة (NRC كغ) وكيل لكمية المادة الجافة المستهلكة
  const msi = calculateIntakeCapacity(cow)
  const weightCorrection100 =
    (weight - standard.REFERENCE_WEIGHT_KG) / 100

  const maintenance = {
    calciumAbsorbable: Math.max(
      0,
      standard.CA_MAINTENANCE_PER_KG_MSI * msi +
        standard.CA_WEIGHT_CORRECTION_PER_100KG * weightCorrection100
    ),
    phosphorusAbsorbable: Math.max(
      0,
      standard.P_MAINTENANCE_PER_KG_MSI * msi +
        standard.P_WEIGHT_CORRECTION_PER_100KG * weightCorrection100
    ),
  }

  const milkProduction =
    isDryCow || isHeifer ? 0 : getSafeMilkProduction(cow)

  const production = {
    calciumAbsorbable:
      standard.CA_PRODUCTION_PER_KG_MILK * milkProduction,
    phosphorusAbsorbable:
      standard.P_PRODUCTION_PER_KG_MILK * milkProduction,
  }

  const pregnancyStage = resolvePregnancyStage(cow)
  const pregnancy = {
    calciumAbsorbable: pregnancyStage?.caAbs ?? 0,
    phosphorusAbsorbable: pregnancyStage?.pAbs ?? 0,
  }

  const growth = isHeifer
    ? {
        calciumAbsorbable:
          standard.CA_GROWTH_PER_KG_GAIN *
          getHeiferEffectiveDailyGain(cow),
        phosphorusAbsorbable:
          standard.P_GROWTH_PER_KG_GAIN *
          getHeiferEffectiveDailyGain(cow),
      }
    : {
        calciumAbsorbable:
          getFirstLactationGrowth(cow).ca *
          standard.CA_GROWTH_ABSORPTION,
        phosphorusAbsorbable:
          getFirstLactationGrowth(cow).p *
          standard.P_GROWTH_ABSORPTION,
      }

  return {
    calciumAbsorbable:
      maintenance.calciumAbsorbable +
      production.calciumAbsorbable +
      pregnancy.calciumAbsorbable +
      growth.calciumAbsorbable,
    phosphorusAbsorbable:
      maintenance.phosphorusAbsorbable +
      production.phosphorusAbsorbable +
      pregnancy.phosphorusAbsorbable +
      growth.phosphorusAbsorbable,
    maintenance,
    production,
    pregnancy,
    growth,
  }
}

// ==========================================
// ماء الشرب الحر (لتر/يوم)
// معادلة Murphy et al. 1983 المعتمدة في NRC 2001:
// FWI = 15.99 + 1.58×DMI + 0.90×حليب + 0.05×Na(غ)
//       + 1.20×الحرارة الصغرى (°C)
// المقرر يعدّ الماء احتياجًا نوعيًا بلا معادلة، فهذه
// الصيغة المنشورة هي الأساس. الافتراضات مصرّح بها في
// INRA_STANDARDS.WATER: DMI من سعة الاستهلاك المتوقعة،
// Na عند 0.2% من MS، حرارة صغرى مرجعية 15°C. المعادلة
// مشتقة على حلوب هولشتاين؛ لغير الحلوب تقدير تقريبي.
// ==========================================

export interface WaterNeedsOptions {
  dryMatterIntakeKg?: number
  sodiumIntakeG?: number
  minTemperatureC?: number
}

export function calculateWaterNeeds(
  cow: Cow,
  options: WaterNeedsOptions = {}
): number {
  const standard = INRA_STANDARDS.WATER
  const dryMatterIntake =
    options.dryMatterIntakeKg !== undefined &&
    Number.isFinite(options.dryMatterIntakeKg)
      ? getSafeNonNegativeNumber(options.dryMatterIntakeKg)
      : calculateIntakeCapacity(cow)
  const sodiumIntake =
    options.sodiumIntakeG !== undefined &&
    Number.isFinite(options.sodiumIntakeG)
      ? getSafeNonNegativeNumber(options.sodiumIntakeG)
      : dryMatterIntake *
        standard.DEFAULT_SODIUM_G_PER_KG_DM
  // حرارة صغرى: خيار صريح، وإلا حقل البقرة minTemperatureC،
  // وإلا افتراض 15°م المرجعي (مصرّح به في بطاقة الماء عبر
  // waterTemperatureAssumed في التجميع) — إغفال حرارة صيفية
  // 28°م يبخس الماء 1.20×13≈15.6 لتر/رأس/يوم (Rana-X4)
  const cowMinTemperature = getSafeNumber(
    cow.minTemperatureC,
    Number.NaN
  )
  const minTemperature =
    options.minTemperatureC !== undefined &&
    Number.isFinite(options.minTemperatureC)
      ? options.minTemperatureC
      : Number.isFinite(cowMinTemperature)
        ? cowMinTemperature
        : standard.DEFAULT_MIN_TEMP_C

  const water =
    standard.INTERCEPT +
    standard.PER_KG_DMI * dryMatterIntake +
    standard.PER_KG_MILK * getSafeMilkProduction(cow) +
    standard.PER_G_SODIUM * sodiumIntake +
    standard.PER_C_MIN_TEMP *
      Math.max(minTemperature, standard.MIN_EFFECTIVE_TEMP_C)

  return Math.max(0, water)
}

/**
 * ماء شرب الجافة بمعادلة Holter & Urban 1992 (لتر/يوم):
 * −10.34 + 0.2296·DM% + 2.212·DMI + 0.03944·CP%
 * (DM وCP نسبتان مئويتان لعليقة الجافة كما في الصيغة
 * المنشورة). تُعرض مقارنةً بجانب Murphy في بطاقة
 * الاحتياجات للجافة/العجلة العشار دون استبدال Murphy
 * في التجميع/التحقق، حتى لا يتغير رقم الماء المعتمد
 * بصمت بين الشاشات؛ Murphy مشتقة على حلوب أصلًا.
 */
export function calculateDryCowWaterNeeds(options: {
  dryMatterIntakeKg: number
  dietDryMatterPercent: number
  dietCrudeProteinPercent: number
}): number {
  const standard = INRA_STANDARDS.WATER.HOLTER_URBAN
  const water =
    standard.INTERCEPT +
    standard.PER_DM_PERCENT *
      getSafeNonNegativeNumber(options.dietDryMatterPercent) +
    standard.PER_KG_DMI *
      getSafeNonNegativeNumber(options.dryMatterIntakeKg) +
    standard.PER_CP_PERCENT *
      getSafeNonNegativeNumber(options.dietCrudeProteinPercent)
  return Math.max(0, water)
}
