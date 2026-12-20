"use client"

import { useLocalStorage } from "@/hooks/use-local-storage"
import {
  CURRENCIES,
  computeEconomics,
  currencySymbol as commercialCurrencySymbol,
  formatMoney as commercialFormatMoney,
} from "@/lib/commercial/economics"
import type { CurrencyCode, FarmSettings } from "@/types"

/**
 * إعدادات المزرعة (localStorage: farmSettings).
 *
 * formatMoney/IOFC مفوّضة إلى lib/commercial/economics
 * (formatMoney وcomputeEconomics)؛ هذا الخطاف يضيف فقط التخزين
 * والتحقق من شكل الإعدادات وتكييف التوقيع للواجهة.
 */

export const DEFAULT_FARM_SETTINGS: FarmSettings = { currency: "EUR" }

export const CURRENCY_OPTIONS: Array<{ code: CurrencyCode; label: string; symbol: string }> =
  (Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => ({
    code,
    label: `${CURRENCIES[code].labelAr} ${code === "CUSTOM" ? "" : code}`.trim(),
    symbol: CURRENCIES[code].symbol,
  }))

export function currencySymbol(settings?: FarmSettings | null): string {
  if (!settings) return commercialCurrencySymbol("EUR")
  return commercialCurrencySymbol(settings.currency, settings.customCurrencySymbol) || "¤"
}

/** تنسيق مبلغ برمز عملة المزرعة عبر lib/commercial. اعزل الاتجاه عند العرض بـ dir="ltr". */
export function formatMoney(
  amount: number,
  settings?: FarmSettings | null,
  digits = 2
): string {
  return commercialFormatMoney(amount, settings ?? DEFAULT_FARM_SETTINGS, { decimals: digits })
}

function cleanNonNegative(value: unknown, max?: number): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return undefined
  return max !== undefined ? Math.min(value, max) : value
}

function cleanString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 120) : undefined
}

export function validateFarmSettings(raw: unknown): FarmSettings | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  const currency = CURRENCY_OPTIONS.some((option) => option.code === record.currency)
    ? (record.currency as CurrencyCode)
    : "EUR"
  return {
    farmName: cleanString(record.farmName),
    consultantName: cleanString(record.consultantName),
    currency,
    customCurrencySymbol: cleanString(record.customCurrencySymbol)?.slice(0, 12),
    milkPricePerLiter: cleanNonNegative(record.milkPricePerLiter),
    mixerCapacityKg: cleanNonNegative(record.mixerCapacityKg),
    // المرفوضات نسبة من المقدَّم؛ سقف عملي 50%
    refusPercent: cleanNonNegative(record.refusPercent, 50),
    // مدة الحمل: عدد صحيح 260–300 وإلا الافتراضي 280
    gestationDays:
      typeof record.gestationDays === "number" &&
      Number.isInteger(record.gestationDays) &&
      record.gestationDays >= 260 &&
      record.gestationDays <= 300
        ? record.gestationDays
        : undefined,
  }
}

export function useFarmSettings() {
  return useLocalStorage<FarmSettings>(
    "farmSettings",
    DEFAULT_FARM_SETTINGS,
    validateFarmSettings
  )
}

export interface IofcResult {
  milkRevenuePerHead: number
  feedCostPerHead: number
  /** هامش الحليب فوق كلفة العلف لكل رأس/يوم */
  iofcPerHead: number
  iofcPerLiter: number | null
}

/**
 * IOFC عبر lib/commercial/economics computeEconomics.
 * يُرجع null عند غياب سعر الحليب حتى لا يُعرض هامش وهمي.
 */
export function calculateIofcLocal(input: {
  milkLitersPerHead: number
  milkPricePerLiter?: number
  feedCostPerHead: number
}): IofcResult | null {
  const { milkLitersPerHead, milkPricePerLiter, feedCostPerHead } = input
  if (
    milkPricePerLiter === undefined ||
    !Number.isFinite(milkPricePerLiter) ||
    milkPricePerLiter <= 0 ||
    !Number.isFinite(milkLitersPerHead) ||
    milkLitersPerHead < 0 ||
    !Number.isFinite(feedCostPerHead) ||
    feedCostPerHead < 0
  ) {
    return null
  }
  const economics = computeEconomics({
    costPerHeadPerDay: feedCostPerHead,
    milkLitersPerHeadPerDay: milkLitersPerHead,
    milkPricePerLiter,
    headCount: 1,
  })
  return {
    milkRevenuePerHead: economics.milkIncomePerHeadPerDay,
    feedCostPerHead: economics.costPerHeadPerDay,
    iofcPerHead: economics.iofcPerHeadPerDay,
    iofcPerLiter:
      milkLitersPerHead > 0 ? economics.iofcPerHeadPerDay / milkLitersPerHead : null,
  }
}
