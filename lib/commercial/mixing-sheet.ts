import type { FeedIngredient } from "@/types"

import { assertMsPct, kgMsToKgBrut } from "./as-fed"

// ==========================================
// ورقة الخلط (mixing sheet) للخلاطة (mélangeuse):
// ترتيب التحميل العملي: خشن جاف ← سيلاج/رطب ← مركز ← معدن/إضافة،
// كميات brut إجمالية مع المرفوضات (refus)، تقريب حسب دقة الميزان،
// وزن تراكمي يقرأه السائق على الميزان، وتنبيه تجاوز سعة الخلاطة.
// ==========================================

export type MixingCategory =
  | "dryForage"
  | "silageWet"
  | "concentrate"
  | "mineralSupplement"

export const MIXING_CATEGORY_ORDER: Record<MixingCategory, number> = {
  dryForage: 0,
  silageWet: 1,
  concentrate: 2,
  mineralSupplement: 3,
}

export const MIXING_CATEGORY_LABELS: Record<
  MixingCategory,
  { ar: string; fr: string }
> = {
  dryForage: { ar: "خشن جاف", fr: "Fourrage sec" },
  silageWet: { ar: "سيلاج / رطب", fr: "Ensilage / humide" },
  concentrate: { ar: "مركّز", fr: "Concentré" },
  mineralSupplement: { ar: "معدن / إضافة", fr: "Minéral / additif" },
}

/** خشن تحت هذه النسبة يُعامل كسيلاج/رطب في ترتيب التحميل. */
export const WET_FORAGE_MS_PCT_THRESHOLD = 60

const SILAGE_NAME_HINTS = [
  "ensilage",
  "silage",
  "سيلاج",
  "haylage",
  "enrubann",
  "herbe fraîche",
  "herbe fraiche",
  "عشب أخضر",
  "علف أخضر",
]

export function classifyMixingCategory(feed: FeedIngredient): MixingCategory {
  if (feed.type === "mineral" || feed.type === "supplement") {
    return "mineralSupplement"
  }
  if (feed.type === "concentrate") return "concentrate"
  // forage
  const text = `${feed.name} ${feed.nameAr ?? ""} ${feed.nameFr ?? ""}`.toLowerCase()
  const looksLikeSilage = SILAGE_NAME_HINTS.some((hint) => text.includes(hint))
  if (looksLikeSilage || feed.dryMatter < WET_FORAGE_MS_PCT_THRESHOLD) {
    return "silageWet"
  }
  return "dryForage"
}

/**
 * خطوة تقريب الميزان (كغ brut):
 * خشن/سيلاج: أقرب 5 كغ إن تجاوز المجموع 100 كغ وإلا 1 كغ؛
 * مركز: 0.1 كغ؛ معدن/إضافة: 0.01 كغ.
 */
export function scaleStepKg(category: MixingCategory, totalKgBrut: number): number {
  switch (category) {
    case "dryForage":
    case "silageWet":
      return totalKgBrut > 100 ? 5 : 1
    case "concentrate":
      return 0.1
    case "mineralSupplement":
      return 0.01
  }
}

export function roundToScale(kg: number, stepKg: number): number {
  if (!(stepKg > 0)) throw new RangeError(`خطوة الميزان يجب أن تكون > 0 (وصلت: ${stepKg})`)
  // تقريب نصف لأعلى مع تنظيف أخطاء الفاصلة العائمة
  return Math.round((Math.round(kg / stepKg) * stepKg) * 1e6) / 1e6
}

export interface MixingComponentInput {
  feed: FeedIngredient
  /** كغ مادة جافة للرأس الواحد في اليوم */
  kgMsPerHead: number
}

export interface MixingSheetInput {
  components: MixingComponentInput[]
  headCount: number
  /** نسبة المرفوضات % فوق الاحتياج (refus) — افتراضي 0 */
  refusPercent?: number
  /** سعة الخلاطة كغ brut — غيابها = لا فحص سعة */
  mixerCapacityKg?: number
}

export interface MixingSheetRow {
  feedId: string
  feedName: string
  category: MixingCategory
  dryMatter: number
  kgMsPerHead: number
  kgBrutPerHead: number
  /** إجمالي kg MS للمجموعة شاملًا المرفوضات */
  kgMsTotal: number
  /** إجمالي kg brut الدقيق قبل تقريب الميزان */
  kgBrutTotalExact: number
  /** إجمالي kg brut بعد تقريب الميزان — ما يُحمَّل فعليًا */
  kgBrutTotal: number
  scaleStepKg: number
  /** الوزن التراكمي على الميزان بعد تحميل هذا الصف (بالقيم المقرّبة) */
  cumulativeKgBrut: number
  /** تكلفة الصف للمجموعة (€/kg MS × kg MS شاملًا المرفوضات) */
  costTotal: number
}

export interface MixingSheet {
  rows: MixingSheetRow[]
  headCount: number
  refusPercent: number
  totalKgMsPerHead: number
  totalKgBrutPerHead: number
  totalKgMs: number
  totalKgBrutExact: number
  totalKgBrut: number
  totalCost: number
  mixerCapacityKg: number | null
  /** نسبة امتلاء الخلاطة % — null بلا سعة معروفة */
  capacityUtilizationPct: number | null
  exceedsCapacity: boolean
  /** عدد الخلطات المقترح لتقسيم الحمولة على السعة (1 إن كفت خلطة) */
  suggestedBatches: number
  kgBrutPerBatch: number
  warnings: string[]
}

export function buildMixingSheet(input: MixingSheetInput): MixingSheet {
  const { components, headCount } = input
  const refusPercent = input.refusPercent ?? 0
  const mixerCapacityKg = input.mixerCapacityKg ?? null

  if (!Number.isFinite(headCount) || headCount <= 0) {
    throw new RangeError(`عدد الرؤوس يجب أن يكون > 0 (وصل: ${headCount})`)
  }
  if (!Number.isFinite(refusPercent) || refusPercent < 0 || refusPercent > 100) {
    throw new RangeError(`نسبة المرفوضات يجب أن تكون 0–100% (وصلت: ${refusPercent})`)
  }
  if (mixerCapacityKg !== null && (!Number.isFinite(mixerCapacityKg) || mixerCapacityKg <= 0)) {
    throw new RangeError(`سعة الخلاطة يجب أن تكون > 0 (وصلت: ${mixerCapacityKg})`)
  }

  const refusFactor = 1 + refusPercent / 100

  const sorted = [...components]
    .filter((c) => c.kgMsPerHead > 0)
    .sort((a, b) => {
      const byCategory =
        MIXING_CATEGORY_ORDER[classifyMixingCategory(a.feed)] -
        MIXING_CATEGORY_ORDER[classifyMixingCategory(b.feed)]
      return byCategory !== 0 ? byCategory : a.feed.name.localeCompare(b.feed.name)
    })

  let cumulativeKgBrut = 0
  const rows: MixingSheetRow[] = sorted.map(({ feed, kgMsPerHead }) => {
    assertMsPct(feed.dryMatter)
    if (!Number.isFinite(kgMsPerHead)) {
      throw new RangeError(`كمية ${feed.name} ليست رقمًا صالحًا`)
    }
    const category = classifyMixingCategory(feed)
    const kgBrutPerHead = kgMsToKgBrut(kgMsPerHead, feed.dryMatter)
    const kgMsTotal = kgMsPerHead * headCount * refusFactor
    const kgBrutTotalExact = kgMsToKgBrut(kgMsTotal, feed.dryMatter)
    const step = scaleStepKg(category, kgBrutTotalExact)
    const kgBrutTotal = roundToScale(kgBrutTotalExact, step)
    cumulativeKgBrut = Math.round((cumulativeKgBrut + kgBrutTotal) * 1e6) / 1e6
    return {
      feedId: feed.id,
      feedName: feed.name,
      category,
      dryMatter: feed.dryMatter,
      kgMsPerHead,
      kgBrutPerHead,
      kgMsTotal,
      kgBrutTotalExact,
      kgBrutTotal,
      scaleStepKg: step,
      cumulativeKgBrut,
      costTotal: kgMsTotal * feed.price,
    }
  })

  const totalKgMsPerHead = rows.reduce((s, r) => s + r.kgMsPerHead, 0)
  const totalKgBrutPerHead = rows.reduce((s, r) => s + r.kgBrutPerHead, 0)
  const totalKgMs = rows.reduce((s, r) => s + r.kgMsTotal, 0)
  const totalKgBrutExact = rows.reduce((s, r) => s + r.kgBrutTotalExact, 0)
  const totalKgBrut = rows.reduce((s, r) => s + r.kgBrutTotal, 0)
  const totalCost = rows.reduce((s, r) => s + r.costTotal, 0)

  const warnings: string[] = []
  let exceedsCapacity = false
  let capacityUtilizationPct: number | null = null
  let suggestedBatches = 1
  if (mixerCapacityKg !== null) {
    capacityUtilizationPct = (totalKgBrut / mixerCapacityKg) * 100
    exceedsCapacity = totalKgBrut > mixerCapacityKg
    if (exceedsCapacity) {
      suggestedBatches = Math.ceil(totalKgBrut / mixerCapacityKg)
      warnings.push(
        `الحمولة ${totalKgBrut} كغ brut تتجاوز سعة الخلاطة ${mixerCapacityKg} كغ — قسّمها على ${suggestedBatches} خلطات`
      )
    }
  }

  return {
    rows,
    headCount,
    refusPercent,
    totalKgMsPerHead,
    totalKgBrutPerHead,
    totalKgMs,
    totalKgBrutExact,
    totalKgBrut,
    totalCost,
    mixerCapacityKg,
    capacityUtilizationPct,
    exceedsCapacity,
    suggestedBatches,
    kgBrutPerBatch: totalKgBrut / suggestedBatches,
    warnings,
  }
}
