import { INRA_STANDARDS } from "@/data/nutrition"
import { clampNumber } from "./numeric"

export const DAYS_IN_MILLISECOND =
  86_400_000

// مصدر وحيد لمدة الحمل الافتراضية: إعداد المزرعة
// (FarmSettings.gestationDays، افتراضيه هذا الثابت
// 280 يومًا من INRA_STANDARDS.GESTATION). كان هنا 285
// متناثرة في cow-dialog وdry-cow-management فتزيح
// الحمل +5 أيام عن تنبيهات 280؛ وُحّدت كلها هنا.
export const DEFAULT_GESTATION_DAYS =
  INRA_STANDARDS.GESTATION.LENGTH_DAYS

export const MAX_REPORTED_PREGNANCY_DAYS =
  300

export const CLOSE_UP_DAYS_BEFORE_CALVING =
  30

export const CLOSE_UP_PREGNANCY_DAY =
  DEFAULT_GESTATION_DAYS -
  CLOSE_UP_DAYS_BEFORE_CALVING
// ==========================================
// معالجة التواريخ محليًا
// ==========================================

export function parseLocalDate(
  dateValue?: string
): Date | null {
  if (!dateValue) {
    return null
  }

  // صيغة تاريخ فقط YYYY-MM-DD كما تنتجها حقول الإدخال.
  // التحقق من المكونات يمنع قبول تواريخ مستحيلة مثل 2025-02-30
  // التي يحوّلها Date بصمت إلى 2025-03-02.
  const match =
    /^(\d{4})-(\d{2})-(\d{2})$/.exec(
      dateValue.trim()
    )

  if (!match) {
    // بعض البيانات المحفوظة (سجل أوزان العجول) بصيغة ISO كاملة
    // من toISOString؛ نحوّلها إلى منتصف الليل المحلي لذلك اليوم
    // بدل استبعادها من الحسابات.
    const prefix = /^(\d{4})-(\d{2})-(\d{2})T/.exec(dateValue.trim())
    if (!prefix) {
      return null
    }
    const prefixMonth = Number(prefix[2])
    const prefixDay = Number(prefix[3])
    if (prefixMonth < 1 || prefixMonth > 12 || prefixDay < 1 || prefixDay > 31) {
      return null
    }
    const instant = new Date(dateValue.trim())
    if (Number.isNaN(instant.getTime())) {
      return null
    }
    const pad = (n: number) => String(n).padStart(2, "0")
    return new Date(
      `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}T00:00:00`
    )
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  const isLeapYear =
    year % 4 === 0 &&
    (year % 100 !== 0 || year % 400 === 0)
  const daysInMonth = [
    31, isLeapYear ? 29 : 28, 31, 30, 31, 30,
    31, 31, 30, 31, 30, 31,
  ][month - 1]

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth
  ) {
    return null
  }

  return new Date(
    `${dateValue.trim()}T00:00:00`
  )
}

export function getTodayAtMidnight(): Date {
  const today = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return new Date(
    `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}T00:00:00`
  )
}
export function calculateCowAgeInMonths(
  birthDate?: string
): number | undefined {
  const birth =
    parseLocalDate(
      birthDate
    )

  if (!birth) {
    return undefined
  }

  const today =
    getTodayAtMidnight()

  if (birth > today) {
    return undefined
  }

  let months =
    (
      today.getFullYear() -
      birth.getFullYear()
    ) *
    12

  months +=
    today.getMonth() -
    birth.getMonth()

  if (
    today.getDate() <
    birth.getDate()
  ) {
    months -= 1
  }

  return Math.max(
    0,
    months
  )
}
export function calculateDaysUntilCalving(
  calvingDate?: string
): number | undefined {
  const expectedCalvingDate =
    parseLocalDate(
      calvingDate
    )

  if (!expectedCalvingDate) {
    return undefined
  }

  const today =
    getTodayAtMidnight()

  const difference =
    Math.round(
      (
        expectedCalvingDate.getTime() -
        today.getTime()
      ) /
      DAYS_IN_MILLISECOND
    )

  if (
    !Number.isFinite(
      difference
    )
  ) {
    return undefined
  }

  return difference
}
// ==========================================
// أيام الحمل
// ==========================================

export function calculateDaysPregnant(
  calvingDate?: string,
  gestationDays: number = DEFAULT_GESTATION_DAYS
): number | undefined {
  const daysUntilCalving =
    calculateDaysUntilCalving(
      calvingDate
    )

  if (
    daysUntilCalving === undefined
  ) {
    return undefined
  }

  const daysPregnant =
    gestationDays -
    daysUntilCalving

  return clampNumber(
    daysPregnant,
    0,
    MAX_REPORTED_PREGNANCY_DAYS
  )
}

export function addDaysToIsoDate(
  isoDate: string,
  days: number
): string | undefined {
  const date = parseLocalDate(isoDate)
  if (!date || !Number.isFinite(days)) return undefined
  date.setDate(date.getDate() + Math.round(days))
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** تاريخ الولادة المتوقع = التلقيح + مدة حمل المزرعة. */
export function expectedCalvingFromInsemination(
  inseminationDate?: string,
  gestationDays: number = DEFAULT_GESTATION_DAYS
): string | undefined {
  if (!inseminationDate) return undefined
  return addDaysToIsoDate(inseminationDate, gestationDays)
}
// ==========================================
// حسابات العجول
// ==========================================

export function calculateCalfAgeInDays(
  birthDate: string
): number {
  const birth =
    parseLocalDate(
      birthDate
    )

  if (!birth) {
    return 0
  }

  const today =
    getTodayAtMidnight()

  const differenceInMilliseconds =
    today.getTime() -
    birth.getTime()

  if (
    differenceInMilliseconds < 0
  ) {
    return 0
  }

  return Math.round(
    differenceInMilliseconds /
    DAYS_IN_MILLISECOND
  )
}
