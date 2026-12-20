import type { FeedIngredient } from "@/types"

// ==========================================
// التحويل بين المادة الجافة (MS) والكمية كما تُقدَّم (brut / as-fed)
// الأساس في التطبيق كله MS: quantity وprice (€/kg MS).
// kg brut = kg MS ÷ (MS%/100)
// سعر kg brut = سعر kg MS × (MS%/100)
// ==========================================

export const MS_PCT_MIN = 10
export const MS_PCT_MAX = 99

export interface MsPctValidation {
  valid: boolean
  error?: string
}

/** نسبة المادة الجافة المقبولة عمليًا: 10–99% (سيلاج رطب حتى معدن شبه جاف). */
export function validateMsPct(msPct: number): MsPctValidation {
  if (!Number.isFinite(msPct)) {
    return { valid: false, error: "نسبة المادة الجافة ليست رقمًا صالحًا" }
  }
  if (msPct < MS_PCT_MIN || msPct > MS_PCT_MAX) {
    return {
      valid: false,
      error: `نسبة المادة الجافة ${msPct}% خارج المدى المقبول ${MS_PCT_MIN}–${MS_PCT_MAX}%`,
    }
  }
  return { valid: true }
}

export function isValidMsPct(msPct: number): boolean {
  return validateMsPct(msPct).valid
}

export function assertMsPct(msPct: number): void {
  const result = validateMsPct(msPct)
  if (!result.valid) throw new RangeError(result.error)
}

function assertNonNegativeFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} يجب أن يكون رقمًا ≥ 0 (وصل: ${value})`)
  }
}

/** كغ كما يُقدَّم (brut) مقابل كغ مادة جافة. */
export function kgMsToKgBrut(kgMs: number, msPct: number): number {
  assertMsPct(msPct)
  assertNonNegativeFinite(kgMs, "kg MS")
  return kgMs / (msPct / 100)
}

/** كغ مادة جافة داخل كغ كما يُقدَّم (brut). */
export function kgBrutToKgMs(kgBrut: number, msPct: number): number {
  assertMsPct(msPct)
  assertNonNegativeFinite(kgBrut, "kg brut")
  return kgBrut * (msPct / 100)
}

/** سعر كغ كما يُقدَّم انطلاقًا من سعر كغ المادة الجافة (أساس التطبيق). */
export function pricePerKgBrut(pricePerKgMs: number, msPct: number): number {
  assertMsPct(msPct)
  assertNonNegativeFinite(pricePerKgMs, "سعر kg MS")
  return pricePerKgMs * (msPct / 100)
}

/** سعر كغ المادة الجافة انطلاقًا من سعر كغ كما يُقدَّم (سعر الشراء عادة). */
export function pricePerKgMs(pricePerKgBrutValue: number, msPct: number): number {
  assertMsPct(msPct)
  assertNonNegativeFinite(pricePerKgBrutValue, "سعر kg brut")
  return pricePerKgBrutValue / (msPct / 100)
}

export interface AdjustMoistureInput {
  /** كمية المادة الجافة المطلوبة (ثابتة — الاحتياج لا يتغير بتغير الرطوبة) */
  kgMs: number
  currentMsPct: number
  newMsPct: number
  /** سعر الشراء لكل كغ كما يُقدَّم — ثابت أثناء التعديل */
  pricePerKgBrut: number
}

export interface AdjustMoistureResult {
  kgMs: number
  msPct: number
  kgBrut: number
  previousKgBrut: number
  /** سعر kg brut ثابت كما أُدخل */
  pricePerKgBrut: number
  /** سعر kg MS المعاد حسابه عند الرطوبة الجديدة */
  pricePerKgMs: number
  previousPricePerKgMs: number
  totalCost: number
  previousTotalCost: number
  costDelta: number
}

/**
 * تعديل رطوبة دفعة علف (مثلًا سيلاج نزل من 35% إلى 30% MS بعد مطر):
 * كمية MS المطلوبة ثابتة، وسعر kg brut (سعر الشراء) ثابت،
 * فيُعاد حساب kg brut الواجب تقديمه وسعر kg MS والتكلفة الكلية.
 */
export function adjustMoisture(input: AdjustMoistureInput): AdjustMoistureResult {
  const { kgMs, currentMsPct, newMsPct, pricePerKgBrut: brutPrice } = input
  assertMsPct(currentMsPct)
  assertMsPct(newMsPct)
  assertNonNegativeFinite(kgMs, "kg MS")
  assertNonNegativeFinite(brutPrice, "سعر kg brut")

  const previousKgBrut = kgMsToKgBrut(kgMs, currentMsPct)
  const kgBrut = kgMsToKgBrut(kgMs, newMsPct)
  const totalCost = kgBrut * brutPrice
  const previousTotalCost = previousKgBrut * brutPrice
  return {
    kgMs,
    msPct: newMsPct,
    kgBrut,
    previousKgBrut,
    pricePerKgBrut: brutPrice,
    pricePerKgMs: pricePerKgMs(brutPrice, newMsPct),
    previousPricePerKgMs: pricePerKgMs(brutPrice, currentMsPct),
    totalCost,
    previousTotalCost,
    costDelta: totalCost - previousTotalCost,
  }
}

/**
 * نسخة محدّثة من علف عند رطوبة جديدة: dryMatter تتغير، وprice (€/kg MS)
 * يُعاد حسابه من سعر kg brut الثابت. العلف الأصلي لا يُمسّ.
 */
export function adjustFeedMoisture(
  feed: FeedIngredient,
  newMsPct: number
): FeedIngredient {
  assertMsPct(feed.dryMatter)
  assertMsPct(newMsPct)
  const brutPrice = pricePerKgBrut(feed.price, feed.dryMatter)
  return {
    ...feed,
    dryMatter: newMsPct,
    price: pricePerKgMs(brutPrice, newMsPct),
  }
}

export interface AsFedMassItem {
  kgBrut: number
  msPct: number
}

export interface AsFedMassBalance {
  /** مجموع kg brut × MS% — يجب أن يساوي kg MS المستهدف */
  kgMsFromBrut: number
  expectedKgMs: number
  errorKg: number
  toleranceKg: number
  withinTolerance: boolean
}

/**
 * فحص قبول التوازن الكتلي: مجموع (kg brut × MS%) لكل المكونات
 * يساوي مجموع kg MS بهامش خطأ افتراضي < 0.01 كغ.
 */
export function verifyAsFedMassBalance(
  items: AsFedMassItem[],
  expectedKgMs: number,
  toleranceKg = 0.01
): AsFedMassBalance {
  assertNonNegativeFinite(expectedKgMs, "kg MS المتوقع")
  const kgMsFromBrut = items.reduce(
    (sum, item) => sum + kgBrutToKgMs(item.kgBrut, item.msPct),
    0
  )
  const errorKg = Math.abs(kgMsFromBrut - expectedKgMs)
  return {
    kgMsFromBrut,
    expectedKgMs,
    errorKg,
    toleranceKg,
    withinTolerance: errorKg < toleranceKg,
  }
}
