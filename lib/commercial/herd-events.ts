// ==========================================
// بند P1-10: أحداث حظيرة سريعة + لوحة مؤشرات
// دوال نقية: كل حدث يرجع بقرة جديدة + سجل حدث، بلا تعديل
// الأصل وبلا لمس محرك التغذية. الحقول الإضافية (أرشفة،
// تلقيح، ولادة متوقعة) اختيارية فوق Cow لتوافق البيانات
// المحفوظة؛ calvingDate يبقى مرآة الولادة المتوقعة للمحرك.
// ==========================================

import type { Cow } from "@/types"

import {
  addDaysIso,
  diffDaysIso,
  evaluateCalvingProximity,
  resolveGestationDays,
  todayIso,
  type PhysiologySettings,
} from "./physiology"

export interface HerdCow extends Cow {
  /** مستبعدة/مؤرشفة: خارج اللوحة والحسابات، بياناتها محفوظة */
  archived?: boolean
  archivedAt?: string
  archiveReason?: string
  inseminationDate?: string
  pregnancyConfirmedDate?: string
  /** مرآة صريحة ل calvingDate (الولادة المتوقعة) */
  expectedCalvingDate?: string
  dryOffDate?: string
}

export type HerdEventType =
  | "calving"
  | "dryOff"
  | "insemination"
  | "pregnancyConfirmed"
  | "culled"
  | "restored"

export interface HerdEvent {
  id: string
  cowId: string
  earTag: string
  type: HerdEventType
  /** ISO YYYY-MM-DD */
  date: string
  noteAr: string
  details?: Record<string, string | number | undefined>
}

export interface HerdEventResult {
  cow: HerdCow
  event: HerdEvent
}

let eventCounter = 0
function makeEvent(
  cow: HerdCow,
  type: HerdEventType,
  date: string,
  noteAr: string,
  details?: HerdEvent["details"]
): HerdEvent {
  eventCounter += 1
  return {
    id: `${type}-${cow.id}-${date}-${eventCounter}`,
    cowId: cow.id,
    earTag: cow.earTag,
    type,
    date,
    noteAr,
    details,
  }
}

function requireDate(date: string | undefined, labelAr: string): string {
  const value = date ?? todayIso()
  // diffDaysIso يتحقق من الصيغة والصلاحية ويرمي برسالة عربية
  diffDaysIso(value, value)
  void labelAr
  return value
}

export function isArchived(cow: HerdCow): boolean {
  return cow.archived === true
}

export function activeCows(cows: HerdCow[]): HerdCow[] {
  return cows.filter((cow) => !isArchived(cow))
}

function assertActive(cow: HerdCow, actionAr: string): void {
  if (isArchived(cow)) {
    throw new RangeError(
      `البقرة ${cow.earTag} مؤرشفة/مستبعدة — استعدها قبل ${actionAr}`
    )
  }
}

// ---------- ولادة ----------

export interface CalvingInput {
  date?: string
  /** note d'état عند الولادة؛ غيابها = BCS الحالي */
  bcsAtCalving?: number
  /** إنتاج يوم الولادة؛ غيابه = 0 (لا إنتاج مفترض لحديثة الولادة) */
  dailyMilkProduction?: number
}

/**
 * ولادة: إدرار +1، DIM=1 (حديثة/fresh)، BCS ولادة محفوظ في
 * calvingBodyConditionScore والحالي، تصفير الحمل والتجفيف.
 * بكرة تلد أول مرة: lactationNumber 0 ← 1 وisHeifer تنطفئ.
 */
export function applyCalving(cow: HerdCow, input: CalvingInput = {}): HerdEventResult {
  assertActive(cow, "تسجيل ولادة")
  const date = requireDate(input.date, "تاريخ الولادة")
  const bcs = input.bcsAtCalving ?? cow.bodyConditionScore
  if (!Number.isFinite(bcs) || bcs < 1 || bcs > 5) {
    throw new RangeError(`حالة الجسم عند الولادة يجب أن تكون بين 1 و5 (وصلت: ${bcs})`)
  }
  const milk = input.dailyMilkProduction ?? 0
  if (!Number.isFinite(milk) || milk < 0) {
    throw new RangeError(`إنتاج الحليب يجب أن يكون ≥ 0 (وصل: ${milk})`)
  }
  const next: HerdCow = {
    ...cow,
    lactationNumber: (cow.lactationNumber || 0) + 1,
    daysInMilk: 1,
    dailyMilkProduction: milk,
    bodyConditionScore: bcs,
    calvingBodyConditionScore: bcs,
    pregnancyStatus: "open",
    daysPregnant: undefined,
    calvingDate: undefined,
    expectedCalvingDate: undefined,
    inseminationDate: undefined,
    pregnancyConfirmedDate: undefined,
    dryOffDate: undefined,
    dryPhaseOverride: undefined,
    lastCalvingDate: date,
    animalCategory: "lactatingCow",
    isHeifer: false,
  }
  return {
    cow: next,
    event: makeEvent(next, "calving", date, `ولادة: بدء الإدرار ${next.lactationNumber}، DIM 1 (حديثة)`, {
      lactationNumber: next.lactationNumber,
      bcsAtCalving: bcs,
    }),
  }
}

// ---------- تجفيف ----------

export function applyDryOff(
  cow: HerdCow,
  input: { date?: string } = {}
): HerdEventResult {
  assertActive(cow, "التجفيف")
  if (cow.pregnancyStatus === "dry") {
    throw new RangeError(`البقرة ${cow.earTag} جافة أصلًا`)
  }
  const date = requireDate(input.date, "تاريخ التجفيف")
  const next: HerdCow = {
    ...cow,
    pregnancyStatus: "dry",
    animalCategory: "dryCow",
    dailyMilkProduction: 0,
    dryOffDate: date,
    // daysPregnant/calvingDate يبقيان: التجفيف لا يلغي الحمل
  }
  return {
    cow: next,
    event: makeEvent(next, "dryOff", date, "تجفيف: إيقاف الحلب وبدء فترة الجفاف", {
      daysPregnant: cow.daysPregnant,
      expectedCalvingDate: cow.expectedCalvingDate ?? cow.calvingDate,
    }),
  }
}

// ---------- تلقيح وتأكيد حمل ----------

export interface InseminationInput {
  date?: string
  settings?: PhysiologySettings | number
}

/**
 * تلقيح: يسجل التاريخ والولادة المتوقعة المؤقتة
 * (تلقيح + gestationDays) دون إعلان حمل — الحالة تبقى
 * كما هي حتى التأكيد، فلا تدخل احتياجات حمل غير مؤكد.
 */
export function applyInsemination(
  cow: HerdCow,
  input: InseminationInput = {}
): HerdEventResult {
  assertActive(cow, "التلقيح")
  const date = requireDate(input.date, "تاريخ التلقيح")
  const gestationDays = resolveGestationDays(input.settings)
  const expected = addDaysIso(date, gestationDays)
  const next: HerdCow = {
    ...cow,
    inseminationDate: date,
    expectedCalvingDate: expected,
    pregnancyConfirmedDate: undefined,
    // calvingDate لا يُكتب قبل التأكيد حتى لا يقرأه المحرك حملًا
  }
  return {
    cow: next,
    event: makeEvent(next, "insemination", date, `تلقيح: ولادة متوقعة مؤقتًا ${expected} (حمل ${gestationDays} يومًا، بانتظار التأكيد)`, {
      expectedCalvingDate: expected,
      gestationDays,
    }),
  }
}

export interface ConfirmPregnancyInput {
  /** تاريخ التأكيد (فحص)؛ غيابه = اليوم */
  date?: string
  /** تلقيح بديل إن لم يكن مسجلًا على البقرة */
  inseminationDate?: string
  settings?: PhysiologySettings | number
}

/**
 * تأكيد حمل: pregnant + أيام حمل محسوبة من التلقيح ليوم
 * التأكيد + ولادة متوقعة في expectedCalvingDate وcalvingDate
 * (مرآة المحرك). بلا تاريخ تلقيح: يلزم تمريره أو daysPregnant
 * موجود على البقرة لاشتقاقه.
 */
export function applyPregnancyConfirmation(
  cow: HerdCow,
  input: ConfirmPregnancyInput = {}
): HerdEventResult {
  assertActive(cow, "تأكيد الحمل")
  const date = requireDate(input.date, "تاريخ تأكيد الحمل")
  const gestationDays = resolveGestationDays(input.settings)
  let inseminationDate = input.inseminationDate ?? cow.inseminationDate
  if (!inseminationDate && cow.daysPregnant !== undefined) {
    inseminationDate = addDaysIso(date, -Math.round(cow.daysPregnant))
  }
  if (!inseminationDate) {
    throw new RangeError(
      `لا تاريخ تلقيح للبقرة ${cow.earTag} — سجّل التلقيح أولًا أو مرّر تاريخه مع التأكيد`
    )
  }
  const daysPregnant = diffDaysIso(inseminationDate, date)
  if (daysPregnant < 0) {
    throw new RangeError("تاريخ تأكيد الحمل قبل تاريخ التلقيح")
  }
  if (daysPregnant > gestationDays + 20) {
    throw new RangeError(
      `أيام الحمل ${daysPregnant} تتجاوز مدة الحمل ${gestationDays} بأكثر من 20 يومًا — راجع تاريخ التلقيح`
    )
  }
  const expected = addDaysIso(inseminationDate, gestationDays)
  const next: HerdCow = {
    ...cow,
    pregnancyStatus: cow.pregnancyStatus === "dry" ? "dry" : "pregnant",
    inseminationDate,
    pregnancyConfirmedDate: date,
    daysPregnant,
    expectedCalvingDate: expected,
    calvingDate: expected,
  }
  return {
    cow: next,
    event: makeEvent(next, "pregnancyConfirmed", date, `تأكيد حمل: ${daysPregnant} يومًا، ولادة متوقعة ${expected}`, {
      daysPregnant,
      expectedCalvingDate: expected,
      gestationDays,
    }),
  }
}

// ---------- استبعاد/أرشفة ----------

/** استبعاد: أرشفة لا حذف — تخرج من اللوحة وتبقى قابلة للاستعادة. */
export function applyCulling(
  cow: HerdCow,
  input: { date?: string; reason?: string } = {}
): HerdEventResult {
  if (isArchived(cow)) {
    throw new RangeError(`البقرة ${cow.earTag} مؤرشفة أصلًا`)
  }
  const date = requireDate(input.date, "تاريخ الاستبعاد")
  const next: HerdCow = {
    ...cow,
    archived: true,
    archivedAt: date,
    archiveReason: input.reason?.trim() || undefined,
  }
  return {
    cow: next,
    event: makeEvent(next, "culled", date, `استبعاد/أرشفة${input.reason ? `: ${input.reason}` : ""}`, {
      reason: input.reason,
    }),
  }
}

export function applyRestore(
  cow: HerdCow,
  input: { date?: string } = {}
): HerdEventResult {
  if (!isArchived(cow)) {
    throw new RangeError(`البقرة ${cow.earTag} ليست مؤرشفة`)
  }
  const date = requireDate(input.date, "تاريخ الاستعادة")
  const next: HerdCow = {
    ...cow,
    archived: false,
    archivedAt: undefined,
    archiveReason: undefined,
  }
  return {
    cow: next,
    event: makeEvent(next, "restored", date, "استعادة من الأرشيف إلى القطيع النشط"),
  }
}

// ---------- لوحة المؤشرات ----------

export interface DashboardCowRef {
  cow: HerdCow
  /** أيام حتى الولادة المتوقعة (سالب = تجاوز) إن عُرفت */
  daysUntilCalving: number | null
  expectedCalvingDate: string | null
  noteAr: string
}

export interface HerdDashboard {
  today: string
  activeHeadCount: number
  archivedHeadCount: number
  lactatingCount: number
  dryCount: number
  pregnantCount: number
  /** مستحقات تجفيف: حامل تحلب وولادتها خلال نافذة التجفيف */
  dueDryOff: DashboardCowRef[]
  /** قرب ولادة: ولادة متوقعة خلال closeUpDays (و≤3 عاجل) */
  closeToCalving: DashboardCowRef[]
  /** حديثات الولادة fresh: DIM ضمن النافذة */
  freshCows: DashboardCowRef[]
  avgDaysInMilk: number | null
  avgMilkPerLactatingHead: number | null
  totalMilkPerDay: number
  /** IOFC/رأس حلوب/يوم — null بلا سعر حليب أو تكلفة علف */
  iofcPerLactatingHeadPerDay: number | null
  iofcTotalPerDay: number | null
}

export interface HerdDashboardOptions {
  today?: string
  settings?: PhysiologySettings | number
  /** نافذة استحقاق التجفيف: ولادة خلال هذا العدد (افتراضي 60) */
  dryOffLeadDays?: number
  /** نافذة قرب الولادة close-up (افتراضي 21 يومًا) */
  closeUpDays?: number
  /** نافذة حديثات الولادة (افتراضي DIM ≤ 21) */
  freshDays?: number
  milkPricePerLiter?: number
  /** تكلفة علف/رأس/يوم موحدة أو خريطة بمعرّف البقرة */
  feedCostPerHeadPerDay?: number | Record<string, number>
}

function expectedCalvingOf(
  cow: HerdCow,
  gestationDays: number
): string | null {
  if (cow.expectedCalvingDate) return cow.expectedCalvingDate
  if (cow.calvingDate) return cow.calvingDate
  if (cow.inseminationDate && cow.pregnancyConfirmedDate) {
    return addDaysIso(cow.inseminationDate, gestationDays)
  }
  return null
}

function isLactating(cow: HerdCow): boolean {
  return cow.pregnancyStatus !== "dry" && cow.animalCategory !== "dryCow"
}

/**
 * لوحة: مستحقات تجفيف/قرب ولادة/حديثات + متوسط DIM وحليب
 * وIOFC. المؤرشفة مستبعدة من كل شيء عدا عدّها. IOFC يحسب
 * فقط للحلوب اللواتي عُرفت تكلفة علفهن (لا صفر صامت).
 */
export function buildHerdDashboard(
  cows: HerdCow[],
  options: HerdDashboardOptions = {}
): HerdDashboard {
  const today = options.today ?? todayIso()
  diffDaysIso(today, today)
  const gestationDays = resolveGestationDays(options.settings)
  const dryOffLeadDays = options.dryOffLeadDays ?? 60
  const closeUpDays = options.closeUpDays ?? 21
  const freshDays = options.freshDays ?? 21
  const active = activeCows(cows)
  const lactating = active.filter(isLactating)

  const ref = (cow: HerdCow, noteAr: string): DashboardCowRef => {
    const expected = expectedCalvingOf(cow, gestationDays)
    return {
      cow,
      expectedCalvingDate: expected,
      daysUntilCalving: expected ? diffDaysIso(today, expected) : null,
      noteAr,
    }
  }
  const byCalving = (a: DashboardCowRef, b: DashboardCowRef) =>
    (a.daysUntilCalving ?? 9999) - (b.daysUntilCalving ?? 9999)

  const dueDryOff = lactating
    .filter((cow) => cow.pregnancyStatus === "pregnant" || cow.pregnancyConfirmedDate)
    .map((cow) => ref(cow, ""))
    .filter(
      (r) => r.daysUntilCalving !== null && r.daysUntilCalving <= dryOffLeadDays
    )
    .map((r) => ({
      ...r,
      noteAr:
        r.daysUntilCalving! < 0
          ? `تجاوزت الولادة المتوقعة وما زالت تحلب — جفّف/راجع فورًا`
          : r.daysUntilCalving! <= 50
            ? `تجفيف متأخر: متبقٍّ ${r.daysUntilCalving} يومًا للولادة وما زالت تحلب`
            : `نافذة تجفيف: متبقٍّ ${r.daysUntilCalving} يومًا للولادة — خطّط للتجفيف`,
    }))
    .sort(byCalving)

  const closeToCalving = active
    .map((cow) => ref(cow, ""))
    .filter(
      (r) => r.daysUntilCalving !== null && r.daysUntilCalving <= closeUpDays
    )
    .map((r) => {
      const proximity =
        r.cow.daysPregnant !== undefined
          ? evaluateCalvingProximity({
              daysPregnant: r.cow.daysPregnant,
              settings: gestationDays,
            })
          : null
      const urgent =
        r.daysUntilCalving! <= 3 || proximity?.isCloseToCalving === true
      return {
        ...r,
        noteAr:
          r.daysUntilCalving! < 0
            ? `تجاوزت الولادة المتوقعة بـ${Math.abs(r.daysUntilCalving!)} يوم`
            : urgent
              ? `قرب ولادة عاجل: خلال ${r.daysUntilCalving} يوم — راقب وجهّز اللبأ`
              : `تحضير ولادة close-up: خلال ${r.daysUntilCalving} يوم`,
      }
    })
    .sort(byCalving)

  const freshCows = lactating
    .filter(
      (cow) =>
        Number.isFinite(cow.daysInMilk) &&
        cow.daysInMilk >= 1 &&
        cow.daysInMilk <= freshDays
    )
    .map((cow) =>
      ref(cow, `حديثة ولادة: DIM ${Math.round(cow.daysInMilk)} — راقب الشهية والكيتوزيس`)
    )
    .sort((a, b) => a.cow.daysInMilk - b.cow.daysInMilk)

  const avgDaysInMilk = lactating.length
    ? lactating.reduce((sum, cow) => sum + (cow.daysInMilk || 0), 0) /
      lactating.length
    : null
  const totalMilkPerDay = lactating.reduce(
    (sum, cow) => sum + (Number.isFinite(cow.dailyMilkProduction) ? cow.dailyMilkProduction : 0),
    0
  )
  const avgMilkPerLactatingHead = lactating.length
    ? totalMilkPerDay / lactating.length
    : null

  let iofcPerLactatingHeadPerDay: number | null = null
  let iofcTotalPerDay: number | null = null
  if (
    options.milkPricePerLiter !== undefined &&
    Number.isFinite(options.milkPricePerLiter) &&
    options.feedCostPerHeadPerDay !== undefined
  ) {
    let total = 0
    let counted = 0
    for (const cow of lactating) {
      const cost =
        typeof options.feedCostPerHeadPerDay === "number"
          ? options.feedCostPerHeadPerDay
          : options.feedCostPerHeadPerDay[cow.id]
      if (cost === undefined || !Number.isFinite(cost)) continue
      total += cow.dailyMilkProduction * options.milkPricePerLiter - cost
      counted += 1
    }
    if (counted > 0) {
      iofcTotalPerDay = total
      iofcPerLactatingHeadPerDay = total / counted
    }
  }

  return {
    today,
    activeHeadCount: active.length,
    archivedHeadCount: cows.length - active.length,
    lactatingCount: lactating.length,
    dryCount: active.length - lactating.length,
    // الجافة الحامل حامل أيضًا: الوسم "dry" حالة إدرار لا نفي حمل
    pregnantCount: active.filter(
      (cow) =>
        cow.pregnancyStatus === "pregnant" ||
        cow.pregnancyConfirmedDate ||
        (cow.pregnancyStatus === "dry" &&
          typeof cow.daysPregnant === "number" &&
          cow.daysPregnant > 0)
    ).length,
    dueDryOff,
    closeToCalving,
    freshCows,
    avgDaysInMilk,
    avgMilkPerLactatingHead,
    totalMilkPerDay,
    iofcPerLactatingHeadPerDay,
    iofcTotalPerDay,
  }
}
