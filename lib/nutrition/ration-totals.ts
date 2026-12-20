import type { FeedIngredient, RationComponent } from "@/types"

import { getSafeNumber, getSafeNonNegativeNumber, clampNumber } from "./numeric"

/** أول ظهور لكل معرف علف يفوز، حتى لا يُحتسب التوفر مرتين */
export function dedupeFeeds(
  feedLibrary: FeedIngredient[]
): FeedIngredient[] {
  const seen = new Set<string>()
  return feedLibrary.filter((feed) => {
    if (!feed || seen.has(feed.id)) return false
    seen.add(feed.id)
    return true
  })
}


// ==========================================
// الاستبدال مركّز–خشن (substitution, درس ingestibilité):
// كل كغ MS مركّز يزيح Sg كغ MS من العلف الخشن، فتكون سعة
// الخشن = CI/VEF − Sg×مركّز، والمجموع = CI/VEF + (1−Sg)×مركّز.
// مثال الدرس: CI ‏18 UEL، VEF ‏1.05، مركّز 4.6، Sg ‏0.4 ←
// خشن 15.3 ومجموع 19.9 كغ MS. Sg من حقل العلف الخشن الأساسي
// أو افتراضي بالاسم (قيم حاسبة F+C1+C2 نفسها).
// ==========================================

export function getDefaultSubstitutionRate(
  feedName: string
): number {
  const normalized = feedName.toLowerCase().trim()

  const isCornSilage =
    normalized.includes("maïs") ||
    normalized.includes("mais") ||
    normalized.includes("ذرة")

  const isGrassSilage =
    normalized.includes("ensilage") &&
    (normalized.includes("herbe") ||
      normalized.includes("عشب"))

  const isHay =
    normalized.includes("foin") ||
    normalized.includes("دريس") ||
    normalized.includes("paille") ||
    normalized.includes("تبن")

  if (isCornSilage) return 0.7
  if (isGrassSilage) return 0.53
  if (isHay) return 0.44
  return 0.55
}

export interface SubstitutionCapacity {
  forageDryMatter: number
  concentrateDryMatter: number
  otherDryMatter: number
  // VEF مرجحة للخشن (UEL/kg MS) وSg للخشن الأساسي
  forageFillValue: number
  substitutionRate: number
  primaryForage?: FeedIngredient
}

export function analyzeSubstitution(
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): SubstitutionCapacity {
  let forageDryMatter = 0
  let concentrateDryMatter = 0
  let otherDryMatter = 0
  let forageFillUnits = 0
  let primaryForage: FeedIngredient | undefined
  let primaryForageQuantity = 0

  for (const component of components ?? []) {
    const ingredient = feedLibrary.find(
      (feed) => feed.id === component.ingredientId
    )
    if (!ingredient) continue
    const quantity = getSafeNonNegativeNumber(component.quantity)
    if (quantity <= 0) continue

    if (ingredient.type === "forage") {
      forageDryMatter += quantity
      forageFillUnits +=
        quantity *
        Math.max(0.01, getSafeNumber(ingredient.fillValue, 1))
      if (quantity > primaryForageQuantity) {
        primaryForageQuantity = quantity
        primaryForage = ingredient
      }
    } else if (ingredient.type === "concentrate") {
      concentrateDryMatter += quantity
    } else {
      otherDryMatter += quantity
    }
  }

  const forageFillValue =
    forageDryMatter > 0
      ? forageFillUnits / forageDryMatter
      : 1

  const enteredRate = primaryForage
    ? getSafeNumber(primaryForage.substitutionRate, Number.NaN)
    : Number.NaN

  const substitutionRate = clampNumber(
    Number.isFinite(enteredRate) && enteredRate > 0
      ? enteredRate
      : primaryForage
        ? getDefaultSubstitutionRate(
            primaryForage.nameFr || primaryForage.name
          )
        : 0.55,
    0.2,
    0.9
  )

  return {
    forageDryMatter,
    concentrateDryMatter,
    otherDryMatter,
    forageFillValue,
    substitutionRate,
    primaryForage,
  }
}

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
  // تفصيل الاستبدال: سعة الخشن بعد إزاحة المركّز، وSg المستعمل
  forageCapacityKg: number
  substitutionRate: number
  concentrateDryMatter: number
  forageDryMatter: number
} {
  const theoreticalCapacity =
    getSafeNonNegativeNumber(intakeCapacityUEL)

  const dietFillValue = calculateDietFillValue(
    components,
    feedLibrary
  )

  const substitution = analyzeSubstitution(
    components,
    feedLibrary
  )

  if (theoreticalCapacity <= 0) {
    return {
      actualCapacityKg: 0,
      dietFillValue,
      forageCapacityKg: 0,
      substitutionRate: substitution.substitutionRate,
      concentrateDryMatter: substitution.concentrateDryMatter,
      forageDryMatter: substitution.forageDryMatter,
    }
  }

  let actualCapacityKg: number
  let forageCapacityKg: number

  if (substitution.forageDryMatter > 0) {
    // نموذج الاستبدال: سعة الخشن تنخفض بـSg لكل كغ مركّز،
    // بدل معاملة المركّز بإشغال ثابت وحده. المعادن/المكملات
    // كميات صغيرة تُضاف كما هي دون إزاحة.
    forageCapacityKg = Math.max(
      0,
      theoreticalCapacity / substitution.forageFillValue -
        substitution.substitutionRate *
          substitution.concentrateDryMatter
    )
    actualCapacityKg =
      forageCapacityKg +
      substitution.concentrateDryMatter +
      substitution.otherDryMatter
  } else {
    // بلا خشن لا معنى للاستبدال: إشغال العليقة المرجح
    actualCapacityKg =
      theoreticalCapacity / Math.max(0.01, dietFillValue)
    forageCapacityKg = 0
  }

  return {
    actualCapacityKg: Number.isFinite(actualCapacityKg)
      ? Math.max(0, actualCapacityKg)
      : theoreticalCapacity,
    dietFillValue,
    forageCapacityKg,
    substitutionRate: substitution.substitutionRate,
    concentrateDryMatter: substitution.concentrateDryMatter,
    forageDryMatter: substitution.forageDryMatter,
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
