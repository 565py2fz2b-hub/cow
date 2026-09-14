import type { Cow } from "@/types"

import {
  MAX_REPORTED_PREGNANCY_DAYS,
  CLOSE_UP_DAYS_BEFORE_CALVING,
  CLOSE_UP_PREGNANCY_DAY,
  calculateDaysUntilCalving,
  calculateDaysPregnant,
} from "./dates"

import { clampNumber } from "./numeric"

// ==========================================
// التعرف على العجلة
// ==========================================

export function isHeiferAnimal(
  cow: Cow
): boolean {
  if (
    cow.animalCategory ===
    "heifer"
  ) {
    return true
  }

  /*
   * نحافظ على دعم البيانات القديمة.
   * وجود isHeifer له الأولوية لمنع ظهور
   * العجلة العشار على أنها بقرة جافة.
   */
  return cow.isHeifer === true
}

// ==========================================
// التعرف على البقرة الجافة
// ==========================================

export function isDryCowAnimal(
  cow: Cow
): boolean {
  /*
   * العجلة لا تسمى Tarie علميًا،
   * حتى لو كانت بيانات قديمة تحمل
   * pregnancyStatus = dry أو
   * animalCategory = dryCow.
   */
  if (isHeiferAnimal(cow)) {
    return false
  }

  if (
    cow.animalCategory ===
    "dryCow"
  ) {
    return true
  }

  return (
    cow.pregnancyStatus ===
    "dry"
  )
}

// ==========================================
// التعرف على البقرة الحلوب
// ==========================================

export function isLactatingCowAnimal(
  cow: Cow
): boolean {
  if (
    isHeiferAnimal(cow) ||
    isDryCowAnimal(cow)
  ) {
    return false
  }

  if (
    cow.animalCategory
  ) {
    return (
      cow.animalCategory ===
      "lactatingCow"
    )
  }

  return true
}

// ==========================================
// التحقق من وجود حمل
// ==========================================

export function isPregnantAnimal(
  cow: Cow
): boolean {
  if (
    cow.pregnancyStatus ===
    "pregnant"
  ) {
    return true
  }

  /*
   * البقرة الجافة تعامل كحيوان حامل
   * في منطق التحضير للولادة فقط إذا
   * وُجد تاريخ ولادة متوقع أو أيام حمل.
   */
  if (
    isDryCowAnimal(cow)
  ) {
    return Boolean(
      cow.calvingDate
    ) ||
      (
        typeof cow.daysPregnant ===
          "number" &&
        Number.isFinite(
          cow.daysPregnant
        ) &&
        cow.daysPregnant > 0
      )
  }

  return false
}

// ==========================================
// أيام الحمل الفعلية
// ==========================================

export function getEffectiveDaysPregnant(
  cow: Cow
): number | undefined {
  if (
    !isPregnantAnimal(cow)
  ) {
    return undefined
  }

  const calculatedDays =
    calculateDaysPregnant(
      cow.calvingDate
    )

  if (
    calculatedDays !== undefined
  ) {
    return calculatedDays
  }

  if (
    cow.daysPregnant === undefined ||
    !Number.isFinite(
      cow.daysPregnant
    )
  ) {
    return undefined
  }

  return clampNumber(
    cow.daysPregnant,
    0,
    MAX_REPORTED_PREGNANCY_DAYS
  )
}

// ==========================================
// التحضير للولادة
// Préparation au vêlage
// ==========================================

export function isCloseUpAnimal(
  cow: Cow
): boolean {
  /*
   * التحكم اليدوي close-up مسموح فقط
   * للأبقار الجافة، وليس لتغيير تسمية
   * العجلة إلى Tarie.
   */
  if (
    !isHeiferAnimal(cow) &&
    isDryCowAnimal(cow) &&
    cow.dryPhaseOverride ===
      "close-up"
  ) {
    return true
  }

  if (
    !isHeiferAnimal(cow) &&
    isDryCowAnimal(cow) &&
    cow.dryPhaseOverride ===
      "far-off"
  ) {
    return false
  }

  const eligibleAnimal =
    (
      isHeiferAnimal(cow) &&
      cow.pregnancyStatus ===
        "pregnant"
    ) ||
    isDryCowAnimal(cow)

  if (!eligibleAnimal) {
    return false
  }

  const daysUntilCalving =
    calculateDaysUntilCalving(
      cow.calvingDate
    )

  if (
    daysUntilCalving !== undefined
  ) {
    return (
      daysUntilCalving >= 0 &&
      daysUntilCalving <=
        CLOSE_UP_DAYS_BEFORE_CALVING
    )
  }

  const effectiveDaysPregnant =
    getEffectiveDaysPregnant(
      cow
    )

  return (
    effectiveDaysPregnant !==
      undefined &&
    effectiveDaysPregnant >=
      CLOSE_UP_PREGNANCY_DAY &&
    effectiveDaysPregnant <=
      MAX_REPORTED_PREGNANCY_DAYS
  )
}

// ==========================================
// تسمية المرحلة الفسيولوجية
// ==========================================

export function getAnimalStageLabel(
  cow: Cow
): string {
  if (isCloseUpAnimal(cow)) {
    return (
      "تحضير للولادة / " +
      "Préparation au vêlage"
    )
  }

  if (isHeiferAnimal(cow)) {
    if (
      cow.pregnancyStatus ===
      "pregnant"
    ) {
      return (
        "عجلة عشار / " +
        "Génisse gestante"
      )
    }

    return (
      "عجلة نامية / " +
      "Génisse en croissance"
    )
  }

  if (isDryCowAnimal(cow)) {
    return (
      "بقرة جافة / " +
      "Vache tarie"
    )
  }

  if (
    isLactatingCowAnimal(cow)
  ) {
    return (
      "بقرة حلوب / " +
      "Vache laitière"
    )
  }

  return "غير مصنف"
}
