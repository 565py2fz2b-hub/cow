import type { CurrencyCode, FarmSettings, FeedIngredient } from "@/types"

// ==========================================
// اقتصاديات العليقة: عملات، تنسيق مبالغ،
// دخل فوق تكلفة العلف IOFC (Income Over Feed Cost)
// رأس/مجموعة/قطيع يوميًا وشهريًا، تكلفة كغ MS ولتر حليب،
// ونسبة تكلفة العلف من دخل الحليب.
// الأسعار على أساس kg MS كما في بقية التطبيق.
// ==========================================

export interface CurrencyInfo {
  code: CurrencyCode
  symbol: string
  labelAr: string
  labelFr: string
  /** الرمز قبل المبلغ (USD) أو بعده (البقية) */
  symbolPosition: "prefix" | "suffix"
}

export const CURRENCIES: Record<CurrencyCode, CurrencyInfo> = {
  EUR: { code: "EUR", symbol: "€", labelAr: "يورو", labelFr: "Euro", symbolPosition: "suffix" },
  USD: { code: "USD", symbol: "$", labelAr: "دولار أمريكي", labelFr: "Dollar US", symbolPosition: "prefix" },
  MAD: { code: "MAD", symbol: "د.م.", labelAr: "درهم مغربي", labelFr: "Dirham marocain", symbolPosition: "suffix" },
  DZD: { code: "DZD", symbol: "د.ج", labelAr: "دينار جزائري", labelFr: "Dinar algérien", symbolPosition: "suffix" },
  TND: { code: "TND", symbol: "د.ت", labelAr: "دينار تونسي", labelFr: "Dinar tunisien", symbolPosition: "suffix" },
  SAR: { code: "SAR", symbol: "ر.س", labelAr: "ريال سعودي", labelFr: "Riyal saoudien", symbolPosition: "suffix" },
  EGP: { code: "EGP", symbol: "ج.م", labelAr: "جنيه مصري", labelFr: "Livre égyptienne", symbolPosition: "suffix" },
  CUSTOM: { code: "CUSTOM", symbol: "", labelAr: "عملة مخصصة", labelFr: "Devise personnalisée", symbolPosition: "suffix" },
}

export function currencySymbol(
  currency: CurrencyCode,
  customSymbol?: string
): string {
  if (currency === "CUSTOM") return customSymbol?.trim() ?? ""
  return CURRENCIES[currency].symbol
}

export interface FormatMoneyOptions {
  decimals?: number
  customSymbol?: string
}

/**
 * تنسيق حتمي لا يعتمد على ICU: تجميع آلاف بمسافة، فاصلة عشرية نقطة،
 * مثال: 1 234.56 € / $1 234.56 / ‎-50.00 د.ج
 */
export function formatMoney(
  amount: number,
  currency: CurrencyCode | FarmSettings,
  options: FormatMoneyOptions = {}
): string {
  const code: CurrencyCode = typeof currency === "string" ? currency : currency.currency
  const customSymbol =
    options.customSymbol ??
    (typeof currency === "string" ? undefined : currency.customCurrencySymbol)
  const decimals = options.decimals ?? 2
  if (!Number.isFinite(amount)) return "—"

  const sign = amount < 0 ? "-" : ""
  const fixed = Math.abs(amount).toFixed(decimals)
  const [intPart, fracPart] = fixed.split(".")
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ")
  const number = fracPart ? `${grouped}.${fracPart}` : grouped
  const symbol = currencySymbol(code, customSymbol)
  if (!symbol) return `${sign}${number}`
  return CURRENCIES[code].symbolPosition === "prefix"
    ? `${sign}${symbol}${number}`
    : `${sign}${number} ${symbol}`
}

export interface EconomicsComponentInput {
  feed: FeedIngredient
  kgMsPerHead: number
}

export interface RationCost {
  totalKgMsPerHead: number
  costPerHeadPerDay: number
  /** تكلفة كغ المادة الجافة للعليقة ككل — null بلا كمية */
  costPerKgMs: number | null
}

export function rationCost(components: EconomicsComponentInput[]): RationCost {
  let totalKgMsPerHead = 0
  let costPerHeadPerDay = 0
  for (const { feed, kgMsPerHead } of components) {
    if (!Number.isFinite(kgMsPerHead) || kgMsPerHead < 0) {
      throw new RangeError(`كمية ${feed.name} يجب أن تكون رقمًا ≥ 0`)
    }
    totalKgMsPerHead += kgMsPerHead
    costPerHeadPerDay += kgMsPerHead * feed.price
  }
  return {
    totalKgMsPerHead,
    costPerHeadPerDay,
    costPerKgMs:
      totalKgMsPerHead > 0 ? costPerHeadPerDay / totalKgMsPerHead : null,
  }
}

export interface EconomicsInput {
  /** إما مكونات العليقة للرأس، أو تكلفة/كمية جاهزة */
  components?: EconomicsComponentInput[]
  costPerHeadPerDay?: number
  totalKgMsPerHead?: number
  milkLitersPerHeadPerDay: number
  milkPricePerLiter: number
  /** عدد رؤوس المجموعة */
  headCount: number
  /** عدد رؤوس القطيع كله — غيابه = نفس المجموعة */
  herdHeadCount?: number
  daysInMonth?: number
}

export interface EconomicsResult {
  totalKgMsPerHead: number
  costPerHeadPerDay: number
  costPerKgMs: number | null
  /** تكلفة العلف لكل لتر حليب — null بلا إنتاج */
  costPerLiter: number | null
  milkIncomePerHeadPerDay: number
  /** دخل فوق تكلفة العلف IOFC */
  iofcPerHeadPerDay: number
  iofcPerHeadPerMonth: number
  iofcGroupPerDay: number
  iofcGroupPerMonth: number
  iofcHerdPerDay: number
  iofcHerdPerMonth: number
  feedCostGroupPerDay: number
  feedCostHerdPerDay: number
  feedCostHerdPerMonth: number
  /** نسبة تكلفة العلف من دخل الحليب % — null بلا دخل */
  feedCostShareOfIncomePct: number | null
  headCount: number
  herdHeadCount: number
  daysInMonth: number
}

export function computeEconomics(input: EconomicsInput): EconomicsResult {
  const {
    milkLitersPerHeadPerDay,
    milkPricePerLiter,
    headCount,
  } = input
  const herdHeadCount = input.herdHeadCount ?? headCount
  const daysInMonth = input.daysInMonth ?? 30

  for (const [label, value] of [
    ["إنتاج الحليب للرأس", milkLitersPerHeadPerDay],
    ["سعر لتر الحليب", milkPricePerLiter],
  ] as const) {
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError(`${label} يجب أن يكون رقمًا ≥ 0 (وصل: ${value})`)
    }
  }
  if (!Number.isFinite(headCount) || headCount <= 0) {
    throw new RangeError(`عدد رؤوس المجموعة يجب أن يكون > 0 (وصل: ${headCount})`)
  }
  if (!Number.isFinite(herdHeadCount) || herdHeadCount <= 0) {
    throw new RangeError(`عدد رؤوس القطيع يجب أن يكون > 0 (وصل: ${herdHeadCount})`)
  }
  if (!Number.isFinite(daysInMonth) || daysInMonth <= 0) {
    throw new RangeError(`أيام الشهر يجب أن تكون > 0 (وصلت: ${daysInMonth})`)
  }

  let totalKgMsPerHead: number
  let costPerHeadPerDay: number
  if (input.components) {
    const cost = rationCost(input.components)
    totalKgMsPerHead = cost.totalKgMsPerHead
    costPerHeadPerDay = cost.costPerHeadPerDay
  } else {
    if (input.costPerHeadPerDay === undefined) {
      throw new RangeError("computeEconomics يحتاج components أو costPerHeadPerDay")
    }
    costPerHeadPerDay = input.costPerHeadPerDay
    totalKgMsPerHead = input.totalKgMsPerHead ?? 0
  }
  if (!Number.isFinite(costPerHeadPerDay) || costPerHeadPerDay < 0) {
    throw new RangeError(`تكلفة الرأس يجب أن تكون رقمًا ≥ 0 (وصلت: ${costPerHeadPerDay})`)
  }

  const milkIncomePerHeadPerDay = milkLitersPerHeadPerDay * milkPricePerLiter
  const iofcPerHeadPerDay = milkIncomePerHeadPerDay - costPerHeadPerDay

  return {
    totalKgMsPerHead,
    costPerHeadPerDay,
    costPerKgMs:
      totalKgMsPerHead > 0 ? costPerHeadPerDay / totalKgMsPerHead : null,
    costPerLiter:
      milkLitersPerHeadPerDay > 0
        ? costPerHeadPerDay / milkLitersPerHeadPerDay
        : null,
    milkIncomePerHeadPerDay,
    iofcPerHeadPerDay,
    iofcPerHeadPerMonth: iofcPerHeadPerDay * daysInMonth,
    iofcGroupPerDay: iofcPerHeadPerDay * headCount,
    iofcGroupPerMonth: iofcPerHeadPerDay * headCount * daysInMonth,
    iofcHerdPerDay: iofcPerHeadPerDay * herdHeadCount,
    iofcHerdPerMonth: iofcPerHeadPerDay * herdHeadCount * daysInMonth,
    feedCostGroupPerDay: costPerHeadPerDay * headCount,
    feedCostHerdPerDay: costPerHeadPerDay * herdHeadCount,
    feedCostHerdPerMonth: costPerHeadPerDay * herdHeadCount * daysInMonth,
    feedCostShareOfIncomePct:
      milkIncomePerHeadPerDay > 0
        ? (costPerHeadPerDay / milkIncomePerHeadPerDay) * 100
        : null,
    headCount,
    herdHeadCount,
    daysInMonth,
  }
}
