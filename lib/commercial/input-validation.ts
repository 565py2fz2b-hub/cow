// ==========================================
// بند P1-13: تحقق مدخلات صارم برسائل عربية
// يرجع قائمة مشاكل (لا يرمي) لتعرضها الواجهة دفعة واحدة؛
// assertValid يرمي أول مشكلة للمسارات البرمجية.
// النطاقات: حلقة فريدة، تواريخ صالحة ومرتبة، TB/TP
// 1.5–9%، BCS ‏1–5، وزن، إنتاج، مرفوضات 0–25%.
// ==========================================

import { parseLocalDate } from "@/lib/nutrition/dates"
import type { Cow } from "@/types"

import { diffDaysIso, todayIso } from "./physiology"

export interface ValidationIssue {
  field: string
  code: string
  messageAr: string
}

export interface ValidationResult {
  valid: boolean
  issues: ValidationIssue[]
}

export const INPUT_LIMITS = {
  milkFatPct: { min: 1.5, max: 9 },
  milkProteinPct: { min: 1.5, max: 9 },
  bcs: { min: 1, max: 5 },
  weightKg: { min: 100, max: 1200 },
  milkKgPerDay: { min: 0, max: 80 },
  daysInMilk: { min: 0, max: 700 },
  lactationNumber: { min: 0, max: 15 },
  daysPregnant: { min: 0, max: 320 },
  refusPercent: { min: 0, max: 25 },
  dryMatterPct: { min: 10, max: 99 },
} as const

function result(issues: ValidationIssue[]): ValidationResult {
  return { valid: issues.length === 0, issues }
}

export function assertValid(validation: ValidationResult): void {
  if (!validation.valid) {
    throw new RangeError(validation.issues[0].messageAr)
  }
}

/** تطبيع رقم الحلقة للمقارنة: فراغات/شرطات وحالة أحرف لا تصنع حلقة جديدة. */
export function normalizeEarTag(earTag: string): string {
  return earTag.trim().toUpperCase().replace(/[\s-]+/g, "")
}

export function findDuplicateEarTag(
  cows: Pick<Cow, "id" | "earTag">[],
  earTag: string,
  excludeCowId?: string
): Pick<Cow, "id" | "earTag"> | null {
  const normalized = normalizeEarTag(earTag)
  if (!normalized) return null
  return (
    cows.find(
      (cow) =>
        cow.id !== excludeCowId && normalizeEarTag(cow.earTag) === normalized
    ) ?? null
  )
}

function checkRange(
  issues: ValidationIssue[],
  field: string,
  labelAr: string,
  value: number | undefined,
  limits: { min: number; max: number },
  unitAr: string,
  options: { required?: boolean; integer?: boolean } = {}
): void {
  if (value === undefined || value === null) {
    if (options.required) {
      issues.push({ field, code: "required", messageAr: `${labelAr} مطلوب` })
    }
    return
  }
  if (!Number.isFinite(value)) {
    issues.push({ field, code: "not-a-number", messageAr: `${labelAr} يجب أن يكون رقمًا` })
    return
  }
  if (options.integer && !Number.isInteger(value)) {
    issues.push({ field, code: "not-integer", messageAr: `${labelAr} يجب أن يكون عددًا صحيحًا` })
  }
  if (value < limits.min || value > limits.max) {
    issues.push({
      field,
      code: "out-of-range",
      messageAr: `${labelAr} يجب أن يكون بين ${limits.min} و${limits.max} ${unitAr} (وصل: ${value})`,
    })
  }
}

function checkDate(
  issues: ValidationIssue[],
  field: string,
  labelAr: string,
  value: string | undefined,
  options: { required?: boolean; notFuture?: boolean; today: string }
): void {
  if (!value) {
    if (options.required) {
      issues.push({ field, code: "required", messageAr: `${labelAr} مطلوب` })
    }
    return
  }
  if (!parseLocalDate(value)) {
    issues.push({
      field,
      code: "invalid-date",
      messageAr: `${labelAr} تاريخ غير صالح: ${value} (الصيغة YYYY-MM-DD وتاريخ موجود فعلًا)`,
    })
    return
  }
  if (options.notFuture && diffDaysIso(options.today, value) > 0) {
    issues.push({
      field,
      code: "future-date",
      messageAr: `${labelAr} لا يمكن أن يكون في المستقبل (${value})`,
    })
  }
}

export interface CowInputOptions {
  today?: string
  /** معرّف البقرة عند التعديل لاستثنائها من فحص تكرار الحلقة */
  excludeCowId?: string
}

/**
 * تحقق بقرة كاملة/جزئية ضد القطيع الحالي.
 * TB/TP: صفر يعني «غير مسجل» في بيانات قديمة فيُقبل فقط
 * لغير الحلوب أو بلا إنتاج؛ للحلوب المنتجة يلزم 1.5–9%.
 */
export function validateCowInput(
  input: Partial<Cow>,
  existingCows: Pick<Cow, "id" | "earTag">[] = [],
  options: CowInputOptions = {}
): ValidationResult {
  const today = options.today ?? todayIso()
  const issues: ValidationIssue[] = []

  const earTag = input.earTag?.trim()
  if (!earTag) {
    issues.push({ field: "earTag", code: "required", messageAr: "رقم الحلقة (الأذن) مطلوب" })
  } else {
    const duplicate = findDuplicateEarTag(
      existingCows,
      earTag,
      options.excludeCowId ?? input.id
    )
    if (duplicate) {
      issues.push({
        field: "earTag",
        code: "duplicate-ear-tag",
        messageAr: `رقم الحلقة ${earTag} مكرر — مسجل أصلًا لبقرة أخرى، الحلقة يجب أن تكون فريدة في القطيع`,
      })
    }
  }

  checkDate(issues, "birthDate", "تاريخ الولادة (الميلاد)", input.birthDate, {
    notFuture: true,
    today,
  })
  checkDate(issues, "lastCalvingDate", "تاريخ آخر ولادة", input.lastCalvingDate, {
    notFuture: true,
    today,
  })
  checkDate(issues, "calvingDate", "تاريخ الولادة المتوقعة", input.calvingDate, {
    today,
  })
  if (
    input.birthDate &&
    input.lastCalvingDate &&
    parseLocalDate(input.birthDate) &&
    parseLocalDate(input.lastCalvingDate) &&
    diffDaysIso(input.birthDate, input.lastCalvingDate) < 0
  ) {
    issues.push({
      field: "lastCalvingDate",
      code: "date-order",
      messageAr: "تاريخ آخر ولادة قبل تاريخ ميلاد البقرة نفسها — راجع التواريخ",
    })
  }
  if (
    input.lastCalvingDate &&
    input.calvingDate &&
    parseLocalDate(input.lastCalvingDate) &&
    parseLocalDate(input.calvingDate) &&
    diffDaysIso(input.lastCalvingDate, input.calvingDate) < 0
  ) {
    issues.push({
      field: "calvingDate",
      code: "date-order",
      messageAr: "الولادة المتوقعة قبل آخر ولادة مسجلة — راجع التواريخ",
    })
  }

  checkRange(issues, "weight", "الوزن", input.weight, INPUT_LIMITS.weightKg, "كغ")
  checkRange(
    issues,
    "bodyConditionScore",
    "حالة الجسم BCS",
    input.bodyConditionScore,
    INPUT_LIMITS.bcs,
    "(مقياس 1–5)"
  )
  checkRange(
    issues,
    "calvingBodyConditionScore",
    "حالة الجسم عند الولادة",
    input.calvingBodyConditionScore,
    INPUT_LIMITS.bcs,
    "(مقياس 1–5)"
  )
  checkRange(
    issues,
    "dailyMilkProduction",
    "إنتاج الحليب اليومي",
    input.dailyMilkProduction,
    INPUT_LIMITS.milkKgPerDay,
    "كغ/يوم"
  )
  checkRange(issues, "daysInMilk", "أيام الحلب DIM", input.daysInMilk, INPUT_LIMITS.daysInMilk, "يومًا", {
    integer: true,
  })
  checkRange(
    issues,
    "lactationNumber",
    "رقم الإدرار",
    input.lactationNumber,
    INPUT_LIMITS.lactationNumber,
    "",
    { integer: true }
  )
  checkRange(
    issues,
    "daysPregnant",
    "أيام الحمل",
    input.daysPregnant,
    INPUT_LIMITS.daysPregnant,
    "يومًا",
    { integer: true }
  )

  const isProducing =
    input.pregnancyStatus !== "dry" &&
    (input.dailyMilkProduction ?? 0) > 0
  for (const [field, labelAr, value, limits] of [
    ["milkFat", "نسبة دهن الحليب TB", input.milkFat, INPUT_LIMITS.milkFatPct],
    ["milkProtein", "نسبة بروتين الحليب TP", input.milkProtein, INPUT_LIMITS.milkProteinPct],
  ] as const) {
    if (value === undefined) continue
    if (value === 0 && !isProducing) continue // غير مسجل لغير المنتجة
    checkRange(issues, field, labelAr, value, limits, "%")
  }

  if (
    input.pregnancyStatus === "dry" &&
    (input.dailyMilkProduction ?? 0) > 0
  ) {
    issues.push({
      field: "dailyMilkProduction",
      code: "dry-with-milk",
      messageAr: "بقرة جافة بإنتاج حليب > 0 — إما جفّف الإنتاج لصفر أو غيّر الحالة لحلوب",
    })
  }
  if (
    input.pregnancyStatus === "pregnant" &&
    input.daysPregnant === undefined &&
    !input.calvingDate
  ) {
    issues.push({
      field: "daysPregnant",
      code: "pregnancy-missing-data",
      messageAr: "حالة حامل بلا أيام حمل ولا تاريخ ولادة متوقعة — أدخل أحدهما",
    })
  }

  return result(issues)
}

/** مرفوضات refus: 0–25% (فوقها هدر/فرز يستدعي مراجعة لا قبول صامت). */
export function validateRefusPercent(refusPercent: number): ValidationResult {
  const issues: ValidationIssue[] = []
  checkRange(issues, "refusPercent", "نسبة المرفوضات", refusPercent, INPUT_LIMITS.refusPercent, "%", {
    required: true,
  })
  return result(issues)
}

/** مادة جافة/رطوبة سيلاج يعدّلها المشغّل: MS ‏10–99%. */
export function validateDryMatterPct(dryMatterPct: number): ValidationResult {
  const issues: ValidationIssue[] = []
  checkRange(issues, "dryMatter", "نسبة المادة الجافة", dryMatterPct, INPUT_LIMITS.dryMatterPct, "%", {
    required: true,
  })
  return result(issues)
}

export function validateHeadCount(headCount: number): ValidationResult {
  const issues: ValidationIssue[] = []
  if (!Number.isFinite(headCount) || !Number.isInteger(headCount) || headCount <= 0) {
    issues.push({
      field: "headCount",
      code: "out-of-range",
      messageAr: `عدد الرؤوس يجب أن يكون عددًا صحيحًا > 0 (وصل: ${headCount})`,
    })
  }
  return result(issues)
}

/** تحقق مدخلات المشغّل اليومية دفعة واحدة (رؤوس/رطوبة/مرفوضات). */
export function validateOperatorDailyInput(input: {
  headCount?: number
  dryMatterPct?: number
  refusPercent?: number
}): ValidationResult {
  const issues: ValidationIssue[] = []
  if (input.headCount !== undefined) issues.push(...validateHeadCount(input.headCount).issues)
  if (input.dryMatterPct !== undefined) issues.push(...validateDryMatterPct(input.dryMatterPct).issues)
  if (input.refusPercent !== undefined) issues.push(...validateRefusPercent(input.refusPercent).issues)
  return result(issues)
}
