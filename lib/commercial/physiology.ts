// ==========================================
// بند P1-15: تفاصيل فيزيولوجية — دوال نقية جديدة
// لا تعدّل محرك التغذية القائم؛ تُستدعى من الواجهة/الأحداث.
// 1) تحقق صوديوم فعلي في معادلة ماء Murphy (1983).
// 2) مدة حمل قابلة للتعديل مرتبطة بتنبيه قرب الولادة
//    (العتبة = gestationDays − 3 دائمًا، لا رقم ثابت منفصل).
// 3) تنبيه مشارب عند حرارة ≥ 25°م.
// ==========================================

import {
  DEFAULT_GESTATION_DAYS as UNIFIED_GESTATION_DAYS,
  parseLocalDate,
} from "@/lib/nutrition/dates"
import type { FeedIngredient } from "@/types"

// ---------- مدة الحمل القابلة للتعديل ----------

/**
 * الافتراضي 280 يومًا من المصدر الموحد
 * (INRA_STANDARDS.GESTATION.LENGTH_DAYS عبر dates.ts)،
 * وقابل للتعديل من إعداد المزرعة FarmSettings.gestationDays
 * (سلالة/قطيع: هولشتاين ~279–282، مونبيليارد ~282، براون ~288).
 * وُحّدت قراءات 285 القديمة (dates/cow-dialog/dry-cow) هنا.
 */
export const DEFAULT_GESTATION_DAYS = UNIFIED_GESTATION_DAYS
export const MIN_GESTATION_DAYS = 260
export const MAX_GESTATION_DAYS = 300
/** تنبيه قرب الولادة يبدأ قبل الولادة المتوقعة بهذا العدد. */
export const CALVING_ALERT_DAYS_BEFORE = 3

export interface PhysiologySettings {
  /** مدة الحمل بالأيام — غيابها = 280 */
  gestationDays?: number
}

export function validateGestationDays(days: number): number {
  if (
    !Number.isFinite(days) ||
    !Number.isInteger(days) ||
    days < MIN_GESTATION_DAYS ||
    days > MAX_GESTATION_DAYS
  ) {
    throw new RangeError(
      `مدة الحمل يجب أن تكون عددًا صحيحًا بين ${MIN_GESTATION_DAYS} و${MAX_GESTATION_DAYS} يومًا (وصلت: ${days})`
    )
  }
  return days
}

export function resolveGestationDays(
  settings?: PhysiologySettings | number
): number {
  if (settings === undefined) return DEFAULT_GESTATION_DAYS
  if (typeof settings === "number") return validateGestationDays(settings)
  return settings.gestationDays === undefined
    ? DEFAULT_GESTATION_DAYS
    : validateGestationDays(settings.gestationDays)
}

/** عتبة تنبيه قرب الولادة: gestationDays − 3 (277 عند 280). */
export function calvingAlertThresholdDay(
  settings?: PhysiologySettings | number
): number {
  return resolveGestationDays(settings) - CALVING_ALERT_DAYS_BEFORE
}

function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function addDaysIso(isoDate: string, days: number): string {
  const date = parseLocalDate(isoDate)
  if (!date) throw new RangeError(`تاريخ غير صالح: ${isoDate}`)
  if (!Number.isFinite(days)) throw new RangeError(`عدد أيام غير صالح: ${days}`)
  date.setDate(date.getDate() + Math.round(days))
  return toIsoDate(date)
}

/** فرق أيام (to − from) بتوقيت محلي، موجب إن كان to لاحقًا. */
export function diffDaysIso(fromIso: string, toIso: string): number {
  const from = parseLocalDate(fromIso)
  const to = parseLocalDate(toIso)
  if (!from) throw new RangeError(`تاريخ غير صالح: ${fromIso}`)
  if (!to) throw new RangeError(`تاريخ غير صالح: ${toIso}`)
  return Math.round((to.getTime() - from.getTime()) / 86_400_000)
}

export function todayIso(now: Date = new Date()): string {
  return toIsoDate(now)
}

/** تاريخ الولادة المتوقع = تاريخ التلقيح + مدة الحمل المعدّلة. */
export function expectedCalvingDate(
  inseminationDate: string,
  settings?: PhysiologySettings | number
): string {
  return addDaysIso(inseminationDate, resolveGestationDays(settings))
}

export function daysPregnantOn(
  inseminationDate: string,
  onDate: string
): number {
  return diffDaysIso(inseminationDate, onDate)
}

export interface CalvingProximity {
  gestationDays: number
  /** gestationDays − 3 */
  alertThresholdDay: number
  daysPregnant: number
  /** موجب = متبقٍّ، سالب = تجاوزت الموعد المتوقع */
  daysUntilCalving: number
  /** true من يوم العتبة فصاعدًا (شاملًا التجاوز) */
  isCloseToCalving: boolean
  isOverdue: boolean
  messageAr: string | null
}

/**
 * قرب الولادة من أيام الحمل أو من تاريخي تلقيح/اليوم.
 * تغيير gestationDays يحرّك العتبة والموعد معًا (لا 277 ثابتة).
 */
export function evaluateCalvingProximity(input: {
  daysPregnant?: number
  inseminationDate?: string
  today?: string
  settings?: PhysiologySettings | number
}): CalvingProximity {
  const gestationDays = resolveGestationDays(input.settings)
  let daysPregnant: number
  if (input.daysPregnant !== undefined) {
    if (!Number.isFinite(input.daysPregnant) || input.daysPregnant < 0) {
      throw new RangeError(`أيام الحمل يجب أن تكون ≥ 0 (وصلت: ${input.daysPregnant})`)
    }
    daysPregnant = Math.round(input.daysPregnant)
  } else if (input.inseminationDate) {
    daysPregnant = daysPregnantOn(
      input.inseminationDate,
      input.today ?? todayIso()
    )
    if (daysPregnant < 0) {
      throw new RangeError("تاريخ التلقيح في المستقبل")
    }
  } else {
    throw new RangeError("evaluateCalvingProximity يحتاج daysPregnant أو inseminationDate")
  }
  const alertThresholdDay = gestationDays - CALVING_ALERT_DAYS_BEFORE
  const daysUntilCalving = gestationDays - daysPregnant
  const isCloseToCalving = daysPregnant >= alertThresholdDay
  const isOverdue = daysUntilCalving < 0
  return {
    gestationDays,
    alertThresholdDay,
    daysPregnant,
    daysUntilCalving,
    isCloseToCalving,
    isOverdue,
    messageAr: !isCloseToCalving
      ? null
      : isOverdue
        ? `تجاوزت الولادة المتوقعة بـ${Math.abs(daysUntilCalving)} يوم (حمل ${daysPregnant}/${gestationDays}) — راقب علامات الولادة وراجع الطبيب البيطري إن غابت`
        : `قرب الولادة: حمل ${daysPregnant} يومًا، الولادة متوقعة خلال ${daysUntilCalving} يوم — جهّز اللبأ وراجع كالسيوم عليقة التحضير وخطر حمى الحليب`,
  }
}

// ---------- ماء Murphy والصوديوم الفعلي ----------

/** معاملات Murphy et al. 1983 (NRC 2001) كما في المحرك. */
export const MURPHY = {
  INTERCEPT: 15.99,
  PER_KG_DMI: 1.58,
  PER_KG_MILK: 0.9,
  PER_G_SODIUM: 0.05,
  PER_C_MIN_TEMP: 1.2,
  /** افتراض Na عند غياب العليقة: 0.2% من MS = 2 غ/كغ MS */
  ASSUMED_SODIUM_G_PER_KG_DM: 2,
  DEFAULT_MIN_TEMP_C: 15,
} as const

export interface SodiumComponentInput {
  feed?: Pick<FeedIngredient, "sodium" | "name">
  /** بديل مباشر: غ Na/كغ MS */
  sodiumGPerKgMs?: number
  kgMsPerHead: number
}

/** صوديوم العليقة الفعلي غ/رأس/يوم = Σ kg MS × Na (غ/كغ MS). */
export function rationSodiumIntakeG(
  components: SodiumComponentInput[]
): number {
  let total = 0
  for (const component of components) {
    const sodium = component.sodiumGPerKgMs ?? component.feed?.sodium
    if (sodium === undefined || !Number.isFinite(sodium) || sodium < 0) {
      throw new RangeError(
        `صوديوم ${component.feed?.name ?? "مكوّن"} مفقود أو غير صالح — لا يُستبدل بصفر صامت`
      )
    }
    if (!Number.isFinite(component.kgMsPerHead) || component.kgMsPerHead < 0) {
      throw new RangeError(`كمية مكوّن يجب أن تكون ≥ 0 (وصلت: ${component.kgMsPerHead})`)
    }
    total += component.kgMsPerHead * sodium
  }
  return total
}

export interface MurphyWaterInput {
  dryMatterIntakeKg: number
  milkKgPerDay: number
  /** صوديوم فعلي غ/يوم؛ غيابه = افتراض 0.2% MS مصرّح به */
  sodiumIntakeG?: number
  /** مكوّنات عليقة لحساب Na الفعلي بدل تمريره جاهزًا */
  components?: SodiumComponentInput[]
  minTemperatureC?: number
}

export interface MurphyWaterResult {
  waterLitersPerHead: number
  sodiumIntakeG: number
  sodiumSource: "actual" | "assumed-0.2pct-dm"
  /** تركيز Na في MS % — null بلا DMI */
  sodiumPctDm: number | null
  minTemperatureC: number
  temperatureAssumed: boolean
  /** فرق الماء عن حساب الافتراض 0.2% (لتر) — 0 عند الافتراض نفسه */
  deltaVsAssumedLiters: number
  warningsAr: string[]
}

function murphyFormula(
  dmi: number,
  milk: number,
  sodiumG: number,
  minTempC: number
): number {
  // أرضية حرارة فعّالة −10°م: لا انهيار خطي عند سوالب شديدة
  const effectiveTempC = Math.max(minTempC, -10)
  return Math.max(
    0,
    MURPHY.INTERCEPT +
      MURPHY.PER_KG_DMI * dmi +
      MURPHY.PER_KG_MILK * milk +
      MURPHY.PER_G_SODIUM * sodiumG +
      MURPHY.PER_C_MIN_TEMP * effectiveTempC
  )
}

/**
 * ماء شرب حر مع تحقق Na: الفعلي من العليقة يتقدم على افتراض
 * 0.2% MS، ويُصرَّح بالمصدر وبفرق اللترات، ويُنبَّه لتركيز Na
 * خارج نطاق معقول (0.10–0.40% MS للحلوب؛ فوقه عطش/إسهال
 * محتمل ودونَه نقص) — تنبيه تحقق لا حكم تغذوي نهائي.
 */
export function evaluateMurphyWater(
  input: MurphyWaterInput
): MurphyWaterResult {
  const { dryMatterIntakeKg: dmi, milkKgPerDay: milk } = input
  for (const [label, value] of [
    ["المادة الجافة المتناولة", dmi],
    ["إنتاج الحليب", milk],
  ] as const) {
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError(`${label} يجب أن يكون رقمًا ≥ 0 (وصل: ${value})`)
    }
  }
  let sodiumIntakeG: number
  let sodiumSource: MurphyWaterResult["sodiumSource"]
  if (input.components) {
    sodiumIntakeG = rationSodiumIntakeG(input.components)
    sodiumSource = "actual"
  } else if (input.sodiumIntakeG !== undefined) {
    if (!Number.isFinite(input.sodiumIntakeG) || input.sodiumIntakeG < 0) {
      throw new RangeError(`الصوديوم الفعلي يجب أن يكون ≥ 0 غ (وصل: ${input.sodiumIntakeG})`)
    }
    sodiumIntakeG = input.sodiumIntakeG
    sodiumSource = "actual"
  } else {
    sodiumIntakeG = dmi * MURPHY.ASSUMED_SODIUM_G_PER_KG_DM
    sodiumSource = "assumed-0.2pct-dm"
  }
  const temperatureAssumed = input.minTemperatureC === undefined
  const minTemperatureC = input.minTemperatureC ?? MURPHY.DEFAULT_MIN_TEMP_C
  if (!Number.isFinite(minTemperatureC)) {
    throw new RangeError(`الحرارة الصغرى غير صالحة: ${minTemperatureC}`)
  }
  const waterLitersPerHead = murphyFormula(dmi, milk, sodiumIntakeG, minTemperatureC)
  const assumedWater = murphyFormula(
    dmi,
    milk,
    dmi * MURPHY.ASSUMED_SODIUM_G_PER_KG_DM,
    minTemperatureC
  )
  const sodiumPctDm = dmi > 0 ? (sodiumIntakeG / (dmi * 1000)) * 100 : null
  const warningsAr: string[] = []
  if (sodiumSource === "assumed-0.2pct-dm") {
    warningsAr.push(
      "ماء Murphy بصوديوم مفترض 0.2% من المادة الجافة — مرّر مكوّنات العليقة لحساب الصوديوم الفعلي"
    )
  }
  if (sodiumPctDm !== null && sodiumPctDm > 0.4) {
    warningsAr.push(
      `صوديوم العليقة ${sodiumPctDm.toFixed(2)}% من المادة الجافة أعلى من النطاق المعتاد (حتى ~0.40%) — تحقق من ملح/بيكربونات العليقة، فالعطش والماء سيرتفعان`
    )
  }
  if (sodiumPctDm !== null && dmi > 0 && sodiumPctDm < 0.1) {
    warningsAr.push(
      `صوديوم العليقة ${sodiumPctDm.toFixed(2)}% من المادة الجافة منخفض (المعتاد ≥ ~0.18% للحلوب) — تحقق من قيم المكتبة والمكمل المعدني`
    )
  }
  if (temperatureAssumed) {
    warningsAr.push(
      `حرارة صغرى مفترضة ${MURPHY.DEFAULT_MIN_TEMP_C}°م في معادلة Murphy — أدخل حرارة اليوم الفعلية صيفًا`
    )
  }
  return {
    waterLitersPerHead,
    sodiumIntakeG,
    sodiumSource,
    sodiumPctDm,
    minTemperatureC,
    temperatureAssumed,
    deltaVsAssumedLiters: waterLitersPerHead - assumedWater,
    warningsAr,
  }
}

// ---------- تنبيه المشارب عند الحرارة ----------

export const WATER_TROUGH_ALERT_TEMP_C = 25

export interface WaterTroughAlert {
  /** true عند حرارة ≥ 25°م */
  alert: boolean
  severity: "none" | "warning" | "high" | "critical"
  temperatureC: number | null
  waterLitersPerHead: number | null
  /** إجمالي ماء القطيع/المجموعة لتر/يوم إن عُرف العدد والرأس */
  totalWaterLitersPerDay: number | null
  messageAr: string | null
  checksAr: string[]
}

/**
 * تنبيه مشارب: عند ≥25°م (صغرى أو عظمى أيهما مُرّر — يُفضَّل
 * تمرير الأعلى المتاح) يرتفع الشرب ويصبح تدفق/نظافة المشارب
 * عاملًا محدّدًا للإنتاج. الشدة: 25–29 تحذير، 30–34 عالٍ،
 * ≥35 حرج. لا يخترع معيار مساحة مشارب؛ يربط بحجم Murphy.
 */
export function evaluateWaterTroughAlert(input: {
  minTemperatureC?: number
  maxTemperatureC?: number
  headCount?: number
  waterLitersPerHead?: number
}): WaterTroughAlert {
  const temps = [input.minTemperatureC, input.maxTemperatureC].filter(
    (t): t is number => t !== undefined && Number.isFinite(t)
  )
  const temperatureC = temps.length ? Math.max(...temps) : null
  const waterLitersPerHead =
    input.waterLitersPerHead !== undefined &&
    Number.isFinite(input.waterLitersPerHead) &&
    input.waterLitersPerHead >= 0
      ? input.waterLitersPerHead
      : null
  const totalWaterLitersPerDay =
    waterLitersPerHead !== null &&
    input.headCount !== undefined &&
    Number.isFinite(input.headCount) &&
    input.headCount > 0
      ? waterLitersPerHead * input.headCount
      : null
  if (temperatureC === null || temperatureC < WATER_TROUGH_ALERT_TEMP_C) {
    return {
      alert: false,
      severity: "none",
      temperatureC,
      waterLitersPerHead,
      totalWaterLitersPerDay,
      messageAr: null,
      checksAr: [],
    }
  }
  const severity =
    temperatureC >= 35 ? "critical" : temperatureC >= 30 ? "high" : "warning"
  const icon = severity === "warning" ? "🟡" : "🔴"
  const volume =
    totalWaterLitersPerDay !== null
      ? ` — الحاجة التقديرية ${Math.round(totalWaterLitersPerDay)} لتر/يوم للمجموعة (${waterLitersPerHead!.toFixed(0)} لتر/رأس)`
      : waterLitersPerHead !== null
        ? ` — الحاجة التقديرية ${waterLitersPerHead.toFixed(0)} لتر/رأس/يوم`
        : ""
  return {
    alert: true,
    severity,
    temperatureC,
    waterLitersPerHead,
    totalWaterLitersPerDay,
    messageAr: `${icon} تنبيه مشارب: حرارة ${temperatureC.toFixed(0)}°م (≥${WATER_TROUGH_ALERT_TEMP_C}°م)${volume} — الماء عامل محدّد اليوم`,
    checksAr: [
      "تأكد من تدفق الماء في كل مشرب وامتلائه بعد ذروة الشرب (بعد الحلب والتغذية)",
      "نظّف المشارب من الطحالب وبقايا العلف وأبقِ الماء باردًا ومظلّلًا قدر الإمكان",
      "لا تحبس الأبقار بعيدًا عن الماء في قاعة الانتظار أكثر من اللازم، ووفّر ظلًا وتهوية/رذاذًا عند الشدة العالية",
    ],
  }
}
