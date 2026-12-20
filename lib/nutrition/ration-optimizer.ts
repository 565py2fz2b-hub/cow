import type { Cow, FeedIngredient, RationComponent } from "@/types"

import { getSafeNumber, getSafeNonNegativeNumber } from "./numeric"
import { isHeiferAnimal, isDryCowAnimal, isLactatingCowAnimal, isCloseUpAnimal } from "./animal-classification"
import { getAggregateNeeds } from "./aggregate-needs"
import { analyzeGroupAllotment } from "./group-allotment"
import { analyzeSubstitution, calculateRationCost, dedupeFeeds } from "./ration-totals"
import { validateRation } from "./ration-validation"

// ==========================================
// تحسين العليقة حسب نوع الحيوان
// ==========================================

export function optimizeRation(
  targetCows: Cow[],
  feedLibrary: FeedIngredient[],
  maxCost: number = Infinity
): RationComponent[] {
  const safeTargetCows =
    Array.isArray(targetCows)
      ? targetCows.filter(Boolean)
      : []

  const safeFeedLibrary = dedupeFeeds(
    Array.isArray(feedLibrary)
      ? feedLibrary.filter(Boolean)
      : []
  )

  if (
    safeTargetCows.length === 0 ||
    safeFeedLibrary.length === 0
  ) {
    return []
  }

  const availableFeeds =
    safeFeedLibrary.filter(
      (feed) =>
        getSafeNonNegativeNumber(
          feed.availability
        ) > 0 &&
        getSafeNumber(
          feed.price,
          -1
        ) >= 0
    )

  if (
    availableFeeds.length === 0
  ) {
    return []
  }

  // تصحيح E في احتياج المحسّن: بأفضل خشن مرشح (نفس معيار
  // الاختيار أدناه تقريبًا) حتى لا يبني عليقة ثم يفاجئه التحقق
  // باحتياج أعلى. التحقق النهائي يستعمل الخشن الأساسي الفعلي.
  const candidateForage = availableFeeds
    .filter(
      (feed) =>
        feed.type === "forage" &&
        getSafeNonNegativeNumber(feed.ufl) > 0
    )
    .sort((first, second) => {
      const score = (feed: FeedIngredient) =>
        (getSafeNonNegativeNumber(feed.ufl) * 100) /
        (Math.max(
          0.01,
          getSafeNumber(feed.fillValue, 1)
        ) *
          Math.max(
            0.01,
            getSafeNonNegativeNumber(feed.price, 0.01)
          ))
      return score(second) - score(first)
    })[0]

  const {
    energy: energyNeeds,
    protein: proteinNeeds,
    minerals: mineralNeeds,
    intakeCapacity:
      theoreticalIntakeCapacity,
    intakeCapacityUEL: theoreticalIntakeCapacityUEL,
  } = getAggregateNeeds(
    safeTargetCows,
    undefined,
    candidateForage
      ? {
          forageFillValue:
            candidateForage.fillValue !== undefined &&
            Number.isFinite(candidateForage.fillValue)
              ? candidateForage.fillValue
              : 1,
          forageUfl: candidateForage.ufl,
        }
      : undefined
  )

  if (
    theoreticalIntakeCapacity <= 0
  ) {
    return []
  }

  const allHeifers =
    safeTargetCows.every(
      isHeiferAnimal
    )

  const allDryCows =
    safeTargetCows.every(
      isDryCowAnimal
    )

  const allLactatingCows =
    safeTargetCows.every(
      isLactatingCowAnimal
    )

  const allCloseUpAnimals =
    safeTargetCows.every(
      isCloseUpAnimal
    )

  const groupHasMixedStages =
    analyzeGroupAllotment(
      safeTargetCows
    ).hasMixedPhysiologicalStages

  /*
   * لا ننشئ عليقة تلقائية واحدة لمجموعة
   * تحتوي مراحل فسيولوجية مختلفة.
   * مجموعة التحضير للولادة مستثناة لأن
   * الأبقار الجافة المتأخرة والعجلات
   * العشار المقربة تشترك في المرحلة.
   */
  if (
    safeTargetCows.length > 1 &&
    groupHasMixedStages &&
    !allCloseUpAnimals
  ) {
    return []
  }

  const optimized:
    RationComponent[] = []

  // ========================================
  // دوال داخلية لإدارة المكونات
  // ========================================

  const getIngredient = (
    ingredientId: string
  ): FeedIngredient | undefined =>
    availableFeeds.find(
      (feed) =>
        feed.id ===
        ingredientId
    )

  const getUsedQuantity = (
    ingredientId: string
  ): number =>
    optimized
      .filter(
        (component) =>
          component.ingredientId ===
          ingredientId
      )
      .reduce(
        (
          total,
          component
        ) =>
          total +
          getSafeNonNegativeNumber(
            component.quantity
          ),
        0
      )

  const getRemainingAvailability = (
    ingredient: FeedIngredient
  ): number =>
    Math.max(
      0,
      getSafeNonNegativeNumber(
        ingredient.availability
      ) -
        getUsedQuantity(
          ingredient.id
        )
    )

  const addComponent = (
    ingredient:
      FeedIngredient | undefined,
    requestedQuantity: number
  ): number => {
    if (!ingredient) {
      return 0
    }

    const quantity =
      Math.min(
        getSafeNonNegativeNumber(
          requestedQuantity
        ),
        getRemainingAvailability(
          ingredient
        )
      )

    if (
      !Number.isFinite(
        quantity
      ) ||
      quantity <= 0
    ) {
      return 0
    }

    const existingComponent =
      optimized.find(
        (component) =>
          component.ingredientId ===
          ingredient.id
      )

    if (existingComponent) {
      existingComponent.quantity +=
        quantity
    } else {
      optimized.push({
        ingredientId:
          ingredient.id,

        quantity,
      })
    }

    return quantity
  }

  const calculateTotals =
    () =>
      optimized.reduce(
        (
          totals,
          component
        ) => {
          const ingredient =
            getIngredient(
              component.ingredientId
            )

          if (!ingredient) {
            return totals
          }

          const quantity =
            getSafeNonNegativeNumber(
              component.quantity
            )

          totals.dryMatter +=
            quantity

          totals.energy +=
            quantity *
            getSafeNonNegativeNumber(
              ingredient.ufl
            )

          totals.protein +=
            quantity *
            getSafeNonNegativeNumber(
              ingredient
                .digestibleProtein
            )

          totals.calcium +=
            quantity *
            getSafeNonNegativeNumber(
              ingredient.calcium
            )

          totals.phosphorus +=
            quantity *
            getSafeNonNegativeNumber(
              ingredient.phosphorus
            )

          totals.magnesium +=
            quantity *
            getSafeNonNegativeNumber(
              ingredient.magnesium
            )

          if (
            ingredient.type ===
            "forage"
          ) {
            totals.forage +=
              quantity
          }

          return totals
        },
        {
          dryMatter: 0,
          energy: 0,
          protein: 0,
          calcium: 0,
          phosphorus: 0,
          magnesium: 0,
          forage: 0,
        }
      )

  const getPriceDenominator = (
    feed: FeedIngredient
  ): number =>
    Math.max(
      0.01,
      getSafeNonNegativeNumber(
        feed.price,
        0.01
      )
    )

  const getFillValue = (
    feed: FeedIngredient
  ): number => {
    const fallback =
      feed.type ===
      "forage"
        ? 1
        : feed.type ===
            "concentrate"
          ? 0.85
          : 0.05

    return Math.max(
      0.01,
      getSafeNumber(
        feed.fillValue,
        fallback
      )
    )
  }
// ========================================
  // تحديد نسب العليقة حسب نوع الهدف
  // ========================================

  let forageShare = 0.65
  let proteinShareLimit = 0.2
  let energyShareLimit = 0.15

  if (allCloseUpAnimals) {
    /*
     * مجموعة التحضير للولادة قد تضم
     * أبقارًا جافة متأخرة وعجلات عشار.
     * هذه القيم حدود برمجية محافظة
     * وليست بديلًا عن مراجعة المختص.
     */
    forageShare = 0.7
    proteinShareLimit = 0.17
    energyShareLimit = 0.13
  } else if (allHeifers) {
    forageShare = 0.7
    proteinShareLimit = 0.2
    energyShareLimit = 0.1
  } else if (allDryCows) {
    forageShare = 0.8
    proteinShareLimit = 0.12
    energyShareLimit = 0.08
  } else if (
    allLactatingCows
  ) {
    forageShare = 0.6
    proteinShareLimit = 0.2
    energyShareLimit = 0.2
  }

  // ========================================
  // اختيار العلف الخشن الأساسي
  // ========================================

  const forageFeeds =
    availableFeeds
      .filter(
        (feed) =>
          feed.type ===
            "forage" &&
          getSafeNonNegativeNumber(
            feed.ufl
          ) > 0
      )
      .sort(
        (
          first,
          second
        ) => {
          const firstScore =
            (
              getSafeNonNegativeNumber(
                first.ufl
              ) *
              100
            ) /
            (
              getFillValue(
                first
              ) *
              getPriceDenominator(
                first
              )
            )

          const secondScore =
            (
              getSafeNonNegativeNumber(
                second.ufl
              ) *
              100
            ) /
            (
              getFillValue(
                second
              ) *
              getPriceDenominator(
                second
              )
            )

          return (
            secondScore -
            firstScore
          )
        }
      )

  const primaryForage =
    forageFeeds[0]

  const secondaryForage =
    forageFeeds[1]

  const forageTarget =
    theoreticalIntakeCapacity *
    forageShare

  if (primaryForage) {
    const primaryTarget =
      secondaryForage
        ? forageTarget * 0.75
        : forageTarget

    const addedPrimary =
      addComponent(
        primaryForage,
        primaryTarget
      )

    const remainingForageTarget =
      Math.max(
        0,
        forageTarget -
          addedPrimary
      )

    if (
      secondaryForage &&
      remainingForageTarget > 0
    ) {
      addComponent(
        secondaryForage,
        remainingForageTarget
      )
    }
  }

  // ========================================
  // إضافة مصدر البروتين
  // ========================================

  let currentTotals =
    calculateTotals()

  const proteinDeficit =
    Math.max(
      0,
      proteinNeeds.total -
        currentTotals.protein
    )

  if (proteinDeficit > 0) {
    const proteinSources =
      availableFeeds
        .filter(
          (feed) =>
            feed.type ===
              "concentrate" &&
            getSafeNonNegativeNumber(
              feed.digestibleProtein
            ) > 0
        )
        .sort(
          (
            first,
            second
          ) => {
            const firstScore =
              getSafeNonNegativeNumber(
                first.digestibleProtein
              ) /
              getPriceDenominator(
                first
              )

            const secondScore =
              getSafeNonNegativeNumber(
                second.digestibleProtein
              ) /
              getPriceDenominator(
                second
              )

            return (
              secondScore -
              firstScore
            )
          }
        )

    const proteinSource =
      proteinSources[0]

    if (proteinSource) {
      const proteinDensity =
        getSafeNonNegativeNumber(
          proteinSource
            .digestibleProtein
        )

      const remainingCapacity =
        Math.max(
          0,
          theoreticalIntakeCapacity -
            currentTotals.dryMatter
        )

      const requiredQuantity =
        proteinDensity > 0
          ? proteinDeficit /
            proteinDensity
          : 0

      const maximumQuantity =
        theoreticalIntakeCapacity *
        proteinShareLimit

      addComponent(
        proteinSource,
        Math.min(
          requiredQuantity,
          maximumQuantity,
          remainingCapacity
        )
      )
    }
  }

  // ========================================
  // إضافة مصدر الطاقة
  // ========================================

  currentTotals =
    calculateTotals()

  const energyDeficit =
    Math.max(
      0,
      energyNeeds.total -
        currentTotals.energy
    )

  if (energyDeficit > 0) {
    const energySources =
      availableFeeds
        .filter(
          (feed) =>
            feed.type ===
              "concentrate" &&
            getSafeNonNegativeNumber(
              feed.ufl
            ) > 0
        )
        .sort(
          (
            first,
            second
          ) => {
            const firstScore =
              getSafeNonNegativeNumber(
                first.ufl
              ) /
              getPriceDenominator(
                first
              )

            const secondScore =
              getSafeNonNegativeNumber(
                second.ufl
              ) /
              getPriceDenominator(
                second
              )

            return (
              secondScore -
              firstScore
            )
          }
        )

    const energySource =
      energySources[0]

    if (energySource) {
      const sourceEnergyDensity =
        getSafeNonNegativeNumber(
          energySource.ufl
        )

      const remainingCapacity =
        Math.max(
          0,
          theoreticalIntakeCapacity -
            currentTotals.dryMatter
        )

      const requiredQuantity =
        sourceEnergyDensity > 0
          ? energyDeficit /
            sourceEnergyDensity
          : 0

      const maximumQuantity =
        theoreticalIntakeCapacity *
        energyShareLimit

      addComponent(
        energySource,
        Math.min(
          requiredQuantity,
          maximumQuantity,
          remainingCapacity
        )
      )
    }
  }

  // ========================================
  // اختيار المكمل المعدني حسب العجز
  // ========================================

  currentTotals =
    calculateTotals()

  const calciumDeficit =
    Math.max(
      0,
      mineralNeeds.calcium -
        currentTotals.calcium
    )

  const phosphorusDeficit =
    Math.max(
      0,
      mineralNeeds.phosphorus -
        currentTotals.phosphorus
    )

  const magnesiumDeficit =
    Math.max(
      0,
      mineralNeeds.magnesium -
        currentTotals.magnesium
    )

  const mineralFeeds =
    availableFeeds.filter(
      (feed) =>
        feed.type ===
        "mineral"
    )

  if (
    mineralFeeds.length > 0 &&
    (
      calciumDeficit > 0 ||
      phosphorusDeficit > 0 ||
      magnesiumDeficit > 0
    )
  ) {
    const getMineralScore = (
      feed: FeedIngredient
    ): number => {
      const calciumContribution =
        mineralNeeds.calcium > 0
          ? (
              calciumDeficit /
              mineralNeeds.calcium
            ) *
            getSafeNonNegativeNumber(
              feed.calcium
            )
          : 0

      const phosphorusContribution =
        mineralNeeds.phosphorus > 0
          ? (
              phosphorusDeficit /
              mineralNeeds.phosphorus
            ) *
            getSafeNonNegativeNumber(
              feed.phosphorus
            )
          : 0

      const magnesiumContribution =
        mineralNeeds.magnesium > 0
          ? (
              magnesiumDeficit /
              mineralNeeds.magnesium
            ) *
            getSafeNonNegativeNumber(
              feed.magnesium
            )
          : 0

      return (
        calciumContribution +
        phosphorusContribution +
        magnesiumContribution
      ) /
      getPriceDenominator(
        feed
      )
    }

    const selectedMineral =
      [...mineralFeeds]
        .sort(
          (
            first,
            second
          ) =>
            getMineralScore(
              second
            ) -
            getMineralScore(
              first
            )
        )[0]

    if (selectedMineral) {
      const selectedCalcium =
        getSafeNonNegativeNumber(
          selectedMineral.calcium
        )

      const selectedPhosphorus =
        getSafeNonNegativeNumber(
          selectedMineral.phosphorus
        )

      const selectedMagnesium =
        getSafeNonNegativeNumber(
          selectedMineral.magnesium
        )

      const calciumQuantity =
        calciumDeficit > 0 &&
        selectedCalcium > 0
          ? calciumDeficit /
            selectedCalcium
          : 0

      const phosphorusQuantity =
        phosphorusDeficit > 0 &&
        selectedPhosphorus > 0
          ? phosphorusDeficit /
            selectedPhosphorus
          : 0

      const magnesiumQuantity =
        magnesiumDeficit > 0 &&
        selectedMagnesium > 0
          ? magnesiumDeficit /
            selectedMagnesium
          : 0

      const requiredMineralQuantity =
        Math.max(
          calciumQuantity,
          phosphorusQuantity,
          magnesiumQuantity
        )

      const maximumMineralQuantity =
        0.15 *
        safeTargetCows.length

      addComponent(
        selectedMineral,
        Math.min(
          requiredMineralQuantity,
          maximumMineralQuantity
        )
      )
    }
  }

  // ========================================
  // قيد الاستبدال مركّز–خشن (درس ingestibilité):
  // سعة الخشن = CI/VEF − Sg×مركّز؛ إن تجاوزها الخشن المبني
  // خُفّض الخشن تناسبيًا بدل قصّ العليقة كلها لاحقًا.
  // حدوده: Sg ثابت للخشن الأساسي، ولا يعيد توزيع المركّز.
  // ========================================

  if (theoreticalIntakeCapacityUEL > 0) {
    const substitution = analyzeSubstitution(
      optimized,
      availableFeeds
    )

    if (
      substitution.forageDryMatter > 0 &&
      substitution.concentrateDryMatter > 0
    ) {
      const forageCapacityKg = Math.max(
        0,
        theoreticalIntakeCapacityUEL /
          substitution.forageFillValue -
          substitution.substitutionRate *
            substitution.concentrateDryMatter
      )

      if (substitution.forageDryMatter > forageCapacityKg) {
        const forageScale =
          forageCapacityKg / substitution.forageDryMatter

        optimized.forEach((component) => {
          const ingredient = getIngredient(component.ingredientId)
          if (ingredient?.type === "forage") {
            component.quantity = Math.max(
              0,
              component.quantity * forageScale
            )
          }
        })
      }
    }
  }

  // ========================================
  // تصحيح تجاوز سعة الاستهلاك
  // ========================================

  let validation =
    validateRation(
      safeTargetCows,
      optimized,
      availableFeeds
    )

  if (
    validation.totalDM >
      validation.intakeCapacity &&
    validation.intakeCapacity > 0
  ) {
    const scaleFactor =
      validation.intakeCapacity /
      validation.totalDM

    optimized.forEach(
      (component) => {
        component.quantity =
          Math.max(
            0,
            component.quantity *
              scaleFactor
          )
      }
    )

    validation =
      validateRation(
        safeTargetCows,
        optimized,
        availableFeeds
      )
  }

  // ========================================
  // تطبيق حد التكلفة
  // ========================================

  const safeMaximumCost =
    Number.isFinite(maxCost)
      ? Math.max(
          0,
          maxCost
        )
      : Infinity

  if (
    Number.isFinite(
      safeMaximumCost
    )
  ) {
    const currentCost =
      calculateRationCost(
        optimized,
        availableFeeds
      )

    if (
      currentCost >
        safeMaximumCost &&
      currentCost > 0
    ) {
      const costScaleFactor =
        safeMaximumCost /
        currentCost

      optimized.forEach(
        (component) => {
          component.quantity =
            Math.max(
              0,
              component.quantity *
                costScaleFactor
            )
        }
      )

      validation =
        validateRation(
          safeTargetCows,
          optimized,
          availableFeeds
        )
    }
  }

  // ========================================
  // الاحتفاظ بالمكونات الصحيحة
  // ========================================

  return optimized
    .map(
      (component) => ({
        ...component,

        // تقريب للأسفل حتى لا يتجاوز التقريب حد التكلفة أو التوفر
        quantity:
          Math.floor(
            component.quantity *
              1000
          ) /
          1000,
      })
    )
    .filter(
      (component) =>
        Number.isFinite(
          component.quantity
        ) &&
        component.quantity > 0
    )
}

export { optimizeRationAI } from "./single-cow-ration-optimizer"
