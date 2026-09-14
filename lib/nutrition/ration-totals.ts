import type { FeedIngredient, RationComponent } from "@/types"

import { getSafeNumber, getSafeNonNegativeNumber } from "./numeric"

// ==========================================
// قيمة إشغال العليقة
// ==========================================

export function calculateDietFillValue(
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): number {
  if (
    !Array.isArray(components) ||
    !Array.isArray(feedLibrary) ||
    components.length === 0
  ) {
    return 1
  }

  let totalDryMatter = 0
  let totalFillUnits = 0

  components.forEach(
    (component) => {
      const ingredient =
        feedLibrary.find(
          (feed) =>
            feed.id ===
            component.ingredientId
        )

      if (!ingredient) {
        return
      }

      const quantity =
        getSafeNonNegativeNumber(
          component.quantity
        )

      if (quantity <= 0) {
        return
      }

      let fallbackFillValue = 1

      if (
        ingredient.type ===
        "concentrate"
      ) {
        fallbackFillValue =
          0.85
      } else if (
        ingredient.type ===
          "mineral" ||
        ingredient.type ===
          "supplement"
      ) {
        fallbackFillValue =
          0.05
      }

      const fillValue =
        Math.max(
          0.01,
          getSafeNumber(
            ingredient.fillValue,
            fallbackFillValue
          )
        )

      totalDryMatter +=
        quantity

      totalFillUnits +=
        quantity *
        fillValue
    }
  )

  if (
    totalDryMatter <= 0
  ) {
    return 1
  }

  const averageFillValue =
    totalFillUnits /
    totalDryMatter

  return Number.isFinite(
    averageFillValue
  )
    ? Math.max(
        0.01,
        averageFillValue
      )
    : 1
}

// ==========================================
// سعة الاستهلاك الفعلية
// ==========================================

export function calculateActualIntakeCapacity(
  intakeCapacityUEL: number,
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): {
  actualCapacityKg: number
  dietFillValue: number
} {
  const theoreticalCapacity =
    getSafeNonNegativeNumber(
      intakeCapacityUEL
    )

  const dietFillValue =
    calculateDietFillValue(
      components,
      feedLibrary
    )

  if (
    theoreticalCapacity <= 0
  ) {
    return {
      actualCapacityKg: 0,
      dietFillValue,
    }
  }

  const actualCapacityKg =
    theoreticalCapacity /
    Math.max(
      0.01,
      dietFillValue
    )

  return {
    actualCapacityKg:
      Number.isFinite(
        actualCapacityKg
      )
        ? Math.max(
            0,
            actualCapacityKg
          )
        : theoreticalCapacity,

    dietFillValue,
  }
}

// ==========================================
// حساب تكلفة العليقة
// ==========================================

export function calculateRationCost(
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): number {
  if (
    !Array.isArray(components) ||
    !Array.isArray(feedLibrary)
  ) {
    return 0
  }

  return components.reduce(
    (
      totalCost,
      component
    ) => {
      const ingredient =
        feedLibrary.find(
          (feed) =>
            feed.id ===
            component.ingredientId
        )

      if (!ingredient) {
        return totalCost
      }

      const quantity =
        getSafeNonNegativeNumber(
          component.quantity
        )

      const price =
        getSafeNonNegativeNumber(
          ingredient.price
        )

      return (
        totalCost +
        quantity *
        price
      )
    },
    0
  )
}
