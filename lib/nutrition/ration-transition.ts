import type { RationComponent } from "@/types"

import { getSafeNonNegativeNumber } from "./numeric"

// ==========================================
// الانتقال التدريجي بين عليقتين على 10 أيام
// (مقرر Nutrition animale، Dr Elaffifi — ESAM):
// كل انتقال غذائي مفاجئ من عليقة غنية بالألياف إلى
// سكريات/نشا يعرّض الكرش للحماض اللبني قبل تكيف
// الميكروفلورا؛ الوقاية الصريحة في المقرر هي التدرج
// على 10 أيام. الجدول خطي: اليوم d يعطي d×10% من
// العليقة الجديدة و(100−d×10)% من القديمة، فيصل
// 100% جديدة في اليوم العاشر. الكميات kg MS/يوم كما
// في RationComponent، والمكوّنات المكررة تُدمج.
// ==========================================

export const RATION_TRANSITION_DAYS = 10

export interface RationTransitionComponent {
  ingredientId: string
  oldQuantity: number // kg MS في العليقة القديمة كاملة
  newQuantity: number // kg MS في العليقة الجديدة كاملة
  quantity: number // kg MS في هذا اليوم من الانتقال
}

export interface RationTransitionDay {
  day: number // 1..days
  oldPercent: number // % من العليقة القديمة
  newPercent: number // % من العليقة الجديدة
  totalDryMatter: number // kg MS مجموع اليوم
  components: RationTransitionComponent[]
}

function mergeComponents(
  components: RationComponent[]
): Map<string, number> {
  const merged = new Map<string, number>()
  for (const component of Array.isArray(components)
    ? components.filter(Boolean)
    : []) {
    if (typeof component.ingredientId !== "string") continue
    const quantity = getSafeNonNegativeNumber(component.quantity)
    if (quantity <= 0) continue
    merged.set(
      component.ingredientId,
      (merged.get(component.ingredientId) ?? 0) + quantity
    )
  }
  return merged
}

/**
 * جدول انتقال تدريجي من عليقة قديمة إلى جديدة.
 * days افتراضيًا 10 (قاعدة المقرر) ويُقصّ في [1, 30].
 * عليقة قديمة فارغة = إدخال تدريجي للجديدة وحدها.
 */
export function buildRationTransitionPlan(
  oldComponents: RationComponent[],
  newComponents: RationComponent[],
  days: number = RATION_TRANSITION_DAYS
): RationTransitionDay[] {
  const safeDays = Math.min(
    30,
    Math.max(1, Math.round(getSafeNonNegativeNumber(days, RATION_TRANSITION_DAYS)) || RATION_TRANSITION_DAYS)
  )
  const oldMap = mergeComponents(oldComponents)
  const newMap = mergeComponents(newComponents)
  const ingredientIds = [
    ...new Set([...oldMap.keys(), ...newMap.keys()]),
  ]

  return Array.from({ length: safeDays }, (_, index) => {
    const day = index + 1
    const newFraction = day / safeDays
    const oldFraction = 1 - newFraction
    const components = ingredientIds.map((ingredientId) => {
      const oldQuantity = oldMap.get(ingredientId) ?? 0
      const newQuantity = newMap.get(ingredientId) ?? 0
      return {
        ingredientId,
        oldQuantity,
        newQuantity,
        quantity:
          oldQuantity * oldFraction + newQuantity * newFraction,
      }
    })
    return {
      day,
      oldPercent: oldFraction * 100,
      newPercent: newFraction * 100,
      totalDryMatter: components.reduce(
        (sum, component) => sum + component.quantity,
        0
      ),
      components,
    }
  })
}

/** هل تختلف عليقتان بما يستحق خطة انتقال؟ (أي مكوّن أو كمية) */
export function rationsDiffer(
  first: RationComponent[],
  second: RationComponent[]
): boolean {
  const firstMap = mergeComponents(first)
  const secondMap = mergeComponents(second)
  const ids = new Set([...firstMap.keys(), ...secondMap.keys()])
  for (const id of ids) {
    const difference = Math.abs(
      (firstMap.get(id) ?? 0) - (secondMap.get(id) ?? 0)
    )
    if (difference > 1e-9) return true
  }
  return false
}
