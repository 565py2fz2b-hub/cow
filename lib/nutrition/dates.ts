import { clampNumber } from "./numeric"

export const DAYS_IN_MILLISECOND =
  86_400_000

export const DEFAULT_GESTATION_DAYS =
  285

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

  const date =
    new Date(
      `${dateValue}T00:00:00`
    )

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return null
  }

  return date
}

export function getTodayAtMidnight(): Date {
  const today =
    new Date()

  return new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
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
    Math.ceil(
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
  calvingDate?: string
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
    DEFAULT_GESTATION_DAYS -
    daysUntilCalving

  return clampNumber(
    daysPregnant,
    0,
    MAX_REPORTED_PREGNANCY_DAYS
  )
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

  return Math.floor(
    differenceInMilliseconds /
    DAYS_IN_MILLISECOND
  )
}
