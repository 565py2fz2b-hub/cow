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
  const safe = getSafeNumber(value, fallback)
  // قيمة سالبة مع fallback معلن تعني غالبًا "غير مدخلة" لا صفرًا مقصودًا
  if (safe < 0) {
    return Math.max(0, getSafeNumber(fallback, 0))
  }
  return safe
}

export function clampNumber(
  value: number,
  minimum: number,
  maximum: number
): number {
  if (!Number.isFinite(value)) {
    return minimum
  }
  return Math.min(
    maximum,
    Math.max(
      minimum,
      value
    )
  )
}
