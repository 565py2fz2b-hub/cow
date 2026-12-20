import type { FeedIngredient } from "@/types"
import { kgBrutToKgMs, kgMsToKgBrut } from "./as-fed"

// ==========================================
// P1-12: مشتريات ومخزون وحساسية أسعار
// من علائق المجموعات (kg MS/رأس/يوم × رؤوس) يُحسب لكل علف:
// استهلاك خام (brut) بالطن على 30/90/365 يومًا وميزانيته،
// المخزون الحالي وأيام التغطية وتنبيه < 14 يومًا،
// وحساسية رفع السعر +15% (قابلة للتعديل) على الميزانية وIOFC.
// الأسعار €/kg MS كما في التطبيق؛ المخزون يُدخل خامًا أو MS.
// ==========================================

export const DEFAULT_HORIZONS_DAYS = [30, 90, 365] as const
export const DEFAULT_LOW_COVER_DAYS = 14
export const DEFAULT_PRICE_SHOCK_PCT = 15

export interface InventoryGroupInput {
  groupId: string
  groupName?: string
  headCount: number
  components: Array<{ feed: FeedIngredient; kgMsPerHeadPerDay: number }>
}

export interface StockEntry {
  feedId: string
  /** المخزون كما هو في المخزن (kg brut) — له الأولوية */
  kgBrutOnHand?: number
  /** أو مخزون بمادة جافة (kg MS) يُحوَّل بنسبة MS العلف */
  kgMsOnHand?: number
}

export interface InventoryOptions {
  horizonsDays?: number[]
  /** تنبيه إذا أيام التغطية أقل من هذا (افتراضي 14) */
  lowCoverDays?: number
  /** تغطية مستهدفة لحساب كمية الطلب (افتراضي 30 يومًا) */
  targetCoverDays?: number
  /** صدمة سعر % لحساسية الأسعار (افتراضي +15) */
  priceShockPct?: number
  /** نسبة مرفوضات/هدر % تضاف للاستهلاك (افتراضي 0) */
  refusPercent?: number
  /** تاريخ مرجعي لحساب تاريخ النفاد (افتراضي اليوم) */
  referenceDate?: string
  /** دخل حليب القطيع/يوم لحساب IOFC قبل/بعد الصدمة — اختياري */
  milkIncomePerDay?: number
}

export interface HorizonFigure {
  days: number
  tonnesBrut: number
  tonnesMs: number
  budget: number
  /** زيادة الميزانية عند صدمة السعر */
  budgetShockDelta: number
}

export interface InventoryLine {
  feedId: string
  feedName: string
  dryMatterPct: number
  pricePerKgMs: number
  kgMsPerDay: number
  kgBrutPerDay: number
  costPerDay: number
  horizons: HorizonFigure[]
  stockKgBrut: number | null
  stockKgMs: number | null
  /** أيام تغطية المخزون — null بلا مخزون مسجل أو بلا استهلاك */
  daysCover: number | null
  lowStock: boolean
  /** تاريخ نفاد متوقع ISO (يوم) عند وجود تغطية */
  stockoutDate: string | null
  /** طن خام لازم للوصول للتغطية المستهدفة (0 إن كفى المخزون) */
  orderTonnesBrutToTarget: number | null
  /** زيادة تكلفة اليوم عند صدمة السعر */
  shockDeltaPerDay: number
}

export interface InventoryPlan {
  lines: InventoryLine[]
  totalKgBrutPerDay: number
  totalKgMsPerDay: number
  totalCostPerDay: number
  horizons: HorizonFigure[]
  lowStockFeedIds: string[]
  priceShockPct: number
  shockDeltaPerDay: number
  shockedCostPerDay: number
  /** IOFC القطيع/يوم قبل الصدمة وبعدها — null بلا دخل حليب */
  iofcPerDay: number | null
  iofcAfterShockPerDay: number | null
}

function assertNonNegative(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} يجب أن يكون رقمًا ≥ 0 (وصل: ${value})`)
  }
}

function addDaysIso(referenceDate: string, days: number): string {
  const base = Date.parse(referenceDate)
  if (Number.isNaN(base)) throw new RangeError(`تاريخ مرجعي غير صالح: ${referenceDate}`)
  return new Date(base + Math.floor(days) * 86_400_000).toISOString().slice(0, 10)
}

/**
 * خطة مشتريات/مخزون من علائق كل المجموعات مجمعة لكل علف.
 * علف في المخزون بلا استهلاك يظهر بتغطية null (لا تنبيه).
 * الخطوط مرتبة: تنبيهات المخزون أولًا (الأقل تغطية)، ثم الأعلى تكلفة.
 */
export function buildInventoryPlan(
  groups: InventoryGroupInput[],
  stock: StockEntry[] = [],
  options: InventoryOptions = {},
  /** أعلاف المخزون بلا عليقة — لعرض مخزونها وتحويل MS */
  extraFeeds: FeedIngredient[] = []
): InventoryPlan {
  const horizonsDays = options.horizonsDays ?? [...DEFAULT_HORIZONS_DAYS]
  const lowCoverDays = options.lowCoverDays ?? DEFAULT_LOW_COVER_DAYS
  const targetCoverDays = options.targetCoverDays ?? 30
  const priceShockPct = options.priceShockPct ?? DEFAULT_PRICE_SHOCK_PCT
  const refusPercent = options.refusPercent ?? 0
  const referenceDate = options.referenceDate ?? new Date().toISOString().slice(0, 10)

  for (const days of horizonsDays) {
    if (!Number.isFinite(days) || days <= 0) {
      throw new RangeError(`أفق زمني غير صالح: ${days}`)
    }
  }
  assertNonNegative(lowCoverDays, "عتبة تنبيه المخزون")
  assertNonNegative(targetCoverDays, "التغطية المستهدفة")
  if (!Number.isFinite(priceShockPct)) throw new RangeError("صدمة السعر ليست رقمًا")
  assertNonNegative(refusPercent, "نسبة المرفوضات")
  if (options.milkIncomePerDay !== undefined) {
    assertNonNegative(options.milkIncomePerDay, "دخل الحليب اليومي")
  }
  const refusFactor = 1 + refusPercent / 100
  const shockFactor = priceShockPct / 100

  const byFeed = new Map<string, { feed: FeedIngredient; kgMsPerDay: number }>()
  for (const group of groups) {
    if (!Number.isInteger(group.headCount) || group.headCount <= 0) {
      throw new RangeError(
        `عدد رؤوس المجموعة «${group.groupName ?? group.groupId}» يجب أن يكون صحيحًا > 0`
      )
    }
    for (const { feed, kgMsPerHeadPerDay } of group.components) {
      assertNonNegative(kgMsPerHeadPerDay, `كمية ${feed.name}`)
      assertNonNegative(feed.price, `سعر ${feed.name}`)
      const entry = byFeed.get(feed.id) ?? { feed, kgMsPerDay: 0 }
      entry.kgMsPerDay += kgMsPerHeadPerDay * group.headCount * refusFactor
      byFeed.set(feed.id, entry)
    }
  }
  for (const feed of extraFeeds) {
    if (!byFeed.has(feed.id)) byFeed.set(feed.id, { feed, kgMsPerDay: 0 })
  }

  const stockByFeed = new Map<string, StockEntry>()
  for (const entry of stock) {
    if (entry.kgBrutOnHand !== undefined) assertNonNegative(entry.kgBrutOnHand, "المخزون الخام")
    if (entry.kgMsOnHand !== undefined) assertNonNegative(entry.kgMsOnHand, "مخزون MS")
    stockByFeed.set(entry.feedId, entry)
  }

  const lines: InventoryLine[] = [...byFeed.values()].map(({ feed, kgMsPerDay }) => {
    const kgBrutPerDay = kgMsPerDay > 0 ? kgMsToKgBrut(kgMsPerDay, feed.dryMatter) : 0
    const costPerDay = kgMsPerDay * feed.price
    const horizons: HorizonFigure[] = horizonsDays.map((days) => ({
      days,
      tonnesBrut: (kgBrutPerDay * days) / 1000,
      tonnesMs: (kgMsPerDay * days) / 1000,
      budget: costPerDay * days,
      budgetShockDelta: costPerDay * days * shockFactor,
    }))

    const entry = stockByFeed.get(feed.id)
    let stockKgBrut: number | null = null
    let stockKgMs: number | null = null
    if (entry?.kgBrutOnHand !== undefined) {
      stockKgBrut = entry.kgBrutOnHand
      stockKgMs = kgBrutToKgMs(stockKgBrut, feed.dryMatter)
    } else if (entry?.kgMsOnHand !== undefined) {
      stockKgMs = entry.kgMsOnHand
      stockKgBrut = kgMsToKgBrut(stockKgMs, feed.dryMatter)
    }

    const daysCover =
      stockKgBrut !== null && kgBrutPerDay > 0 ? stockKgBrut / kgBrutPerDay : null
    const lowStock = daysCover !== null && daysCover < lowCoverDays
    const orderTonnesBrutToTarget =
      stockKgBrut !== null && kgBrutPerDay > 0
        ? Math.max(0, kgBrutPerDay * targetCoverDays - stockKgBrut) / 1000
        : null

    return {
      feedId: feed.id,
      feedName: feed.name,
      dryMatterPct: feed.dryMatter,
      pricePerKgMs: feed.price,
      kgMsPerDay,
      kgBrutPerDay,
      costPerDay,
      horizons,
      stockKgBrut,
      stockKgMs,
      daysCover,
      lowStock,
      stockoutDate: daysCover !== null ? addDaysIso(referenceDate, daysCover) : null,
      orderTonnesBrutToTarget,
      shockDeltaPerDay: costPerDay * shockFactor,
    }
  })

  lines.sort((a, b) => {
    if (a.lowStock !== b.lowStock) return a.lowStock ? -1 : 1
    if (a.lowStock && b.lowStock) return (a.daysCover ?? 0) - (b.daysCover ?? 0)
    return b.costPerDay - a.costPerDay
  })

  const totalCostPerDay = lines.reduce((s, l) => s + l.costPerDay, 0)
  const shockDeltaPerDay = totalCostPerDay * shockFactor
  const horizons: HorizonFigure[] = horizonsDays.map((days, i) => ({
    days,
    tonnesBrut: lines.reduce((s, l) => s + l.horizons[i].tonnesBrut, 0),
    tonnesMs: lines.reduce((s, l) => s + l.horizons[i].tonnesMs, 0),
    budget: lines.reduce((s, l) => s + l.horizons[i].budget, 0),
    budgetShockDelta: lines.reduce((s, l) => s + l.horizons[i].budgetShockDelta, 0),
  }))

  return {
    lines,
    totalKgBrutPerDay: lines.reduce((s, l) => s + l.kgBrutPerDay, 0),
    totalKgMsPerDay: lines.reduce((s, l) => s + l.kgMsPerDay, 0),
    totalCostPerDay,
    horizons,
    lowStockFeedIds: lines.filter((l) => l.lowStock).map((l) => l.feedId),
    priceShockPct,
    shockDeltaPerDay,
    shockedCostPerDay: totalCostPerDay + shockDeltaPerDay,
    iofcPerDay:
      options.milkIncomePerDay !== undefined
        ? options.milkIncomePerDay - totalCostPerDay
        : null,
    iofcAfterShockPerDay:
      options.milkIncomePerDay !== undefined
        ? options.milkIncomePerDay - (totalCostPerDay + shockDeltaPerDay)
        : null,
  }
}

/**
 * حساسية سعر علف واحد: أثر رفع سعره وحده بـ shockPct% على
 * تكلفة اليوم وميزانيات الآفاق (بقية الأعلاف ثابتة).
 */
export function feedPriceSensitivity(
  plan: InventoryPlan,
  feedId: string,
  shockPct: number = DEFAULT_PRICE_SHOCK_PCT
): { feedId: string; deltaPerDay: number; horizons: Array<{ days: number; delta: number }> } {
  const line = plan.lines.find((l) => l.feedId === feedId)
  if (!line) throw new RangeError(`علف غير موجود في الخطة: ${feedId}`)
  if (!Number.isFinite(shockPct)) throw new RangeError("صدمة السعر ليست رقمًا")
  const factor = shockPct / 100
  return {
    feedId,
    deltaPerDay: line.costPerDay * factor,
    horizons: line.horizons.map((h) => ({ days: h.days, delta: h.budget * factor })),
  }
}
