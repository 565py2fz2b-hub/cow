// ==========================================
// حماية القيم الرقمية
// ==========================================

export function getSafeNumber(
  value: number | undefined | null,
  fallback = 0
): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return fallback
  }

  return value
}

export function getSafeNonNegativeNumber(
  value: number | undefined | null,
  fallback = 0
): number {
  return Math.max(
    0,
    getSafeNumber(
      value,
      fallback
    )
  )
}

export function clampNumber(
  value: number,
  minimum: number,
  maximum: number
): number {
  return Math.min(
    maximum,
    Math.max(
      minimum,
      value
    )
  )
}

export { calculateDietFillValue, calculateActualIntakeCapacity, calculateFeedEfficiency } from "./_calculations"
