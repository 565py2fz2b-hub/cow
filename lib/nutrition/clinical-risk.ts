import type { Cow } from "@/types"

import { INRA_STANDARDS } from "@/data/nutrition"
import { isLactatingCowAnimal } from "./animal-classification"
import { getSafeNonNegativeNumber, getSafeNumber } from "./numeric"

// خطر كيتوزية مرتفع في بقرة طازجة: نفس عتبات التنبيه
// الأحمر في التحقق (TB/TP>1.50، أو >1.40 مع هبوط BCS
// >0.5، أو هبوط BCS≥0.75) مقصورة على أول 60 يومًا.
// عندها تُشدَّد سقوف النشا في المحسّن والتحقق معًا حتى
// لا يُسدّ عجز الطاقة بنشا ذرة عدواني بوسم مطمئن.
export function isFreshHighKetosisRiskCow(cow: Cow): boolean {
  if (!isLactatingCowAnimal(cow)) return false
  if (getSafeNonNegativeNumber(cow.dailyMilkProduction) <= 0) {
    return false
  }
  const dim = getSafeNonNegativeNumber(cow.daysInMilk)
  if (dim > INRA_STANDARDS.MOBILISATION.EARLY_LACTATION_DAYS) {
    return false
  }
  const calvingBcs = getSafeNumber(
    cow.calvingBodyConditionScore,
    Number.NaN
  )
  const currentBcs = getSafeNumber(cow.bodyConditionScore, Number.NaN)
  const bcsDrop =
    Number.isFinite(calvingBcs) && Number.isFinite(currentBcs)
      ? calvingBcs - currentBcs
      : 0
  if (bcsDrop >= INRA_STANDARDS.MOBILISATION.KETOSIS_BCS_DROP) {
    return true
  }
  const tb = getSafeNonNegativeNumber(cow.milkFat)
  const tp = getSafeNonNegativeNumber(cow.milkProtein)
  if (tb <= 0 || tp <= 0) return false
  const ratio = tb / tp
  const EPS = 1e-9
  return (
    ratio > INRA_STANDARDS.MOBILISATION.KETOSIS_TB_TP_HIGH + EPS ||
    (ratio > INRA_STANDARDS.MOBILISATION.KETOSIS_TB_TP_RATIO + EPS &&
      bcsDrop > INRA_STANDARDS.MOBILISATION.BCS_DROP_WARN)
  )
}

export function hasFreshHighKetosisRisk(cows: Cow[]): boolean {
  return cows.some(isFreshHighKetosisRiskCow)
}

export function getEffectiveStarchCaps(cows: Cow[]): {
  freshKetosisRisk: boolean
  starchMaxPercent: number
  rumenDegradableStarchMaxPercent: number
} {
  const freshKetosisRisk = hasFreshHighKetosisRisk(cows)
  const constraints = INRA_STANDARDS.RATION_CONSTRAINTS
  return {
    freshKetosisRisk,
    starchMaxPercent: freshKetosisRisk
      ? constraints.FRESH_KETOSIS_STARCH_MAX_PERCENT
      : constraints.STARCH_MAX_PERCENT,
    rumenDegradableStarchMaxPercent: freshKetosisRisk
      ? constraints.FRESH_KETOSIS_RUMEN_DEGRADABLE_STARCH_MAX_PERCENT
      : constraints.RUMEN_DEGRADABLE_STARCH_MAX_PERCENT,
  }
}
