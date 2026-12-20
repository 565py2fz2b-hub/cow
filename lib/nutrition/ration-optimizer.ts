import type { Cow, FeedIngredient, RationComponent } from "@/types"

import { getSafeNumber, getSafeNonNegativeNumber } from "./numeric"
import { isHeiferAnimal, isDryCowAnimal, isLactatingCowAnimal, isCloseUpAnimal } from "./animal-classification"
import { getAggregateNeeds } from "./aggregate-needs"
import { analyzeGroupAllotment } from "./group-allotment"
import { analyzeSubstitution, calculateRationCost, dedupeFeeds } from "./ration-totals"
import {
  baseFeedKey,
  getRumenStarchDegradability,
  isBeetPulpFeed,
  isCottonseedFeed,
  isMolassesFeed,
  isPremixFeed,
  isSaltFeed,
} from "./feed-classification"
import { INRA_STANDARDS } from "@/data/nutrition"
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
      // لا خشن مرشح: E=0 صراحة، لا التقدير المرجعي للعرض
      : {}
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
            totals.forageNdf +=
              quantity *
              (Math.min(
                100,
                getSafeNonNegativeNumber(ingredient.ndf)
              ) /
                100)
          }

          // نشا/سكريات/دهن: تُجمع فقط عند توفر الحقل
          // (غيابه = غير معروف لا صفر)
          if (ingredient.starch !== undefined) {
            const starchKg =
              quantity *
              (Math.min(
                100,
                getSafeNonNegativeNumber(ingredient.starch)
              ) /
                100)
            totals.starch += starchKg
            // نشا متحلل كرشيًا عند معرفة معامل تحلل الحبة
            const degradability =
              getRumenStarchDegradability(ingredient)
            if (degradability !== null) {
              totals.rumenDegradableStarch +=
                starchKg * degradability
            }
          }
          if (ingredient.sugars !== undefined) {
            totals.sugars +=
              quantity *
              (Math.min(
                100,
                getSafeNonNegativeNumber(ingredient.sugars)
              ) /
                100)
          }
          if (ingredient.etherExtract !== undefined) {
            totals.etherExtract +=
              quantity *
              (Math.min(
                100,
                getSafeNonNegativeNumber(
                  ingredient.etherExtract
                )
              ) /
                100)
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
          forageNdf: 0,
          starch: 0,
          rumenDegradableStarch: 0,
          sugars: 0,
          etherExtract: 0,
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
  // قيود خاصة بالمكوّن/المغذّي بدل السقف الموحّد (~20%):
  // دبس ≤5% MS، كسب قطن ≤15%، سكريات ≤8%، نشا ≤28%،
  // دهن خام ≤6% (عند توفر البيانات)، أرضية NDF خشن ≥19%،
  // وخشن ≥45% للحلوب عالي الإنتاج و≥50% لغيره. تُطبق أثناء
  // البناء خطوة بخطوة لا قصًّا أعمى بعده. النسب على مرجع
  // المادة الجافة المتوقعة (NRC) حتى تستقر العليقة قربها.
  // ========================================

  const constraints = INRA_STANDARDS.RATION_CONSTRAINTS
  const referenceDryMatter = theoreticalIntakeCapacity
  const averageMilk =
    safeTargetCows.reduce(
      (sum, cow) =>
        sum + getSafeNonNegativeNumber(cow.dailyMilkProduction),
      0
    ) / safeTargetCows.length
  const highProducer =
    allLactatingCows &&
    averageMilk > constraints.HIGH_PRODUCER_MILK_KG

  let forageShare = 0.6
  if (allCloseUpAnimals || allHeifers) {
    forageShare = 0.7
  } else if (allDryCows) {
    forageShare = 0.8
  } else if (highProducer) {
    // نزول الخشن إلى 45–50% لعالي الإنتاج كي لا يوقف قيد
    // الإشغال UEL السحب مبكرًا (هدف 47% فوق أرضية 45%)
    forageShare = 0.47
  } else if (allLactatingCows) {
    forageShare = 0.55
  }

  // منع ازدواج نسخ العلف نفسه تلقائيًا: لكل مفتاح أساسي
  // نسخة واحدة هي الأفضل درجة (مخبري/جدولي) — انظر
  // feed-classification لتوثيق القاعدة وحدودها.
  const selectableFeeds = (() => {
    const byKey = new Map<string, FeedIngredient>()
    const score = (feed: FeedIngredient) =>
      feed.type === "forage"
        ? (getSafeNonNegativeNumber(feed.ufl) * 100) /
          (getFillValue(feed) * getPriceDenominator(feed))
        : (getSafeNonNegativeNumber(feed.ufl) +
            getSafeNonNegativeNumber(feed.digestibleProtein) / 200) /
          getPriceDenominator(feed)
    for (const feed of availableFeeds) {
      if (feed.type !== "forage" && feed.type !== "concentrate") {
        continue
      }
      const key = baseFeedKey(feed)
      const existing = byKey.get(key)
      if (!existing || score(feed) > score(existing)) {
        byKey.set(key, feed)
      }
    }
    return [...byKey.values()]
  })()

  // قاعدة السقوف 96% من المرجع لأن العليقة النهائية تستقر
  // عادة دون المرجع بقليل، فتبقى النسب النهائية داخل السقف
  const nutrientCapKg = (percent: number) =>
    (referenceDryMatter * 0.96 * percent) / 100

  // هل يمكن إضافة كمية دون كسر سقف مكوّن/مغذّي؟
  const canAddWithinCaps = (
    feed: FeedIngredient,
    quantity: number
  ): boolean => {
    const totals = calculateTotals()
    if (
      isMolassesFeed(feed) &&
      getUsedQuantity(feed.id) + quantity >
        nutrientCapKg(constraints.MOLASSES_MAX_PERCENT) + 1e-9
    ) {
      return false
    }
    if (
      isBeetPulpFeed(feed) &&
      getUsedQuantity(feed.id) + quantity >
        nutrientCapKg(constraints.BEET_PULP_MAX_PERCENT) + 1e-9
    ) {
      return false
    }
    if (
      isCottonseedFeed(feed) &&
      getUsedQuantity(feed.id) + quantity >
        nutrientCapKg(constraints.COTTONSEED_MAX_PERCENT) + 1e-9
    ) {
      return false
    }
    const checks: Array<[number | undefined, number, number]> = [
      [feed.starch, totals.starch, constraints.STARCH_MAX_PERCENT],
      [feed.sugars, totals.sugars, constraints.SUGARS_MAX_PERCENT],
      [
        feed.etherExtract,
        totals.etherExtract,
        constraints.ETHER_EXTRACT_MAX_PERCENT,
      ],
    ]
    for (const [percent, currentKg, capPercent] of checks) {
      if (percent === undefined || !Number.isFinite(percent)) {
        continue
      }
      const projected =
        currentKg +
        quantity *
          (Math.min(100, getSafeNonNegativeNumber(percent)) / 100)
      if (projected > nutrientCapKg(capPercent) + 1e-9) {
        return false
      }
    }
    // سقف النشا المتحلل كرشيًا (≤20% MS) فوق سقف النشا
    // الكلي: شعير/قمح يبلغانه قبل الذرة بنفس النشا الكلي
    const degradability = getRumenStarchDegradability(feed)
    if (
      degradability !== null &&
      feed.starch !== undefined &&
      Number.isFinite(feed.starch)
    ) {
      const projectedRumenStarch =
        totals.rumenDegradableStarch +
        quantity *
          (Math.min(100, getSafeNonNegativeNumber(feed.starch)) /
            100) *
          degradability
      if (
        projectedRumenStarch >
        nutrientCapKg(
          constraints.RUMEN_DEGRADABLE_STARCH_MAX_PERCENT
        ) +
          1e-9
      ) {
        return false
      }
    }
    return true
  }

  // ========================================
  // اختيار العلف الخشن الأساسي (نسخة واحدة، لا تقسيم 75/25)
  // ========================================

  const forageFeeds = selectableFeeds
    .filter(
      (feed) =>
        feed.type === "forage" &&
        getSafeNonNegativeNumber(feed.ufl) > 0
    )
    .sort((first, second) => {
      const score = (feed: FeedIngredient) =>
        (getSafeNonNegativeNumber(feed.ufl) * 100) /
        (getFillValue(feed) * getPriceDenominator(feed))
      return score(second) - score(first)
    })

  const forageTarget = referenceDryMatter * forageShare
  let forageAdded = 0
  for (const forage of forageFeeds) {
    if (forageAdded >= forageTarget) break
    forageAdded += addComponent(
      forage,
      forageTarget - forageAdded
    )
  }

  // أرضية NDF الخشن: زد الخشن إن نقصت عن 19% من المرجع
  {
    let totals = calculateTotals()
    let guard = 0
    while (
      totals.forageNdf <
        nutrientCapKg(constraints.FORAGE_NDF_MIN_PERCENT) &&
      totals.dryMatter < referenceDryMatter * 0.85 &&
      forageFeeds.length > 0 &&
      guard < 100
    ) {
      const step = referenceDryMatter * 0.01
      const added = addComponent(forageFeeds[0], step)
      if (added <= 0) break
      totals = calculateTotals()
      guard += 1
    }
  }

  // ========================================
  // مركّزات بملء جشع مقيد: كل خطوة تختار الأعلى تغطية
  // للعجز الطاقي/البروتيني المرجح بسعره دون كسر القيود
  // ========================================

  const concentrateFeeds = selectableFeeds.filter(
    (feed) =>
      feed.type === "concentrate" &&
      (getSafeNonNegativeNumber(feed.ufl) > 0 ||
        getSafeNonNegativeNumber(feed.digestibleProtein) > 0)
  )

  {
    const step = Math.max(0.01, referenceDryMatter * 0.01)
    let guard = 0
    while (guard < 600) {
      guard += 1
      const totals = calculateTotals()
      const energyDeficit = energyNeeds.total - totals.energy
      const proteinDeficit = proteinNeeds.total - totals.protein
      const energyDone =
        energyNeeds.total <= 0 ||
        energyDeficit <= energyNeeds.total * 0.005
      const proteinDone =
        proteinNeeds.total <= 0 ||
        proteinDeficit <= proteinNeeds.total * 0.005
      if (energyDone && proteinDone) break
      if (totals.dryMatter >= referenceDryMatter) break

      const energyWeight =
        energyNeeds.total > 0
          ? Math.max(0, energyDeficit) / energyNeeds.total
          : 0
      const proteinWeight =
        proteinNeeds.total > 0
          ? Math.max(0, proteinDeficit) / proteinNeeds.total
          : 0

      const candidates = concentrateFeeds
        .filter(
          (feed) =>
            getRemainingAvailability(feed) > 0 &&
            canAddWithinCaps(
              feed,
              Math.min(step, getRemainingAvailability(feed))
            )
        )
        .sort((first, second) => {
          const score = (feed: FeedIngredient) =>
            (energyWeight * getSafeNonNegativeNumber(feed.ufl) +
              proteinWeight *
                (getSafeNonNegativeNumber(feed.digestibleProtein) /
                  100)) /
            getPriceDenominator(feed)
          return score(second) - score(first)
        })

      const chosen = candidates[0]
      if (!chosen) break
      const added = addComponent(
        chosen,
        Math.min(
          step,
          referenceDryMatter - totals.dryMatter
        )
      )
      if (added <= 0) break
    }
  }

  // ========================================
  // أساسيات الحلوب: ملح ~0.45% MS وبريمكس ~100غ/رأس
  // ========================================

  if (allLactatingCows) {
    const saltFeed = availableFeeds.find(isSaltFeed)
    if (saltFeed) {
      addComponent(
        saltFeed,
        nutrientCapKg(constraints.SALT_TARGET_PERCENT)
      )
    }
    const premixFeed =
      availableFeeds.find(
        (feed) =>
          isPremixFeed(feed) &&
          (feed.nameFr ?? "").toLowerCase().includes("oligo")
      ) ?? availableFeeds.find(isPremixFeed)
    if (premixFeed) {
      addComponent(
        premixFeed,
        constraints.PREMIX_KG_PER_HEAD * safeTargetCows.length
      )
    }
  }
  // ========================================
  // اختيار المكمل المعدني حسب العجز
  // ========================================

  const currentTotals =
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
        feed.type === "mineral" &&
        !isSaltFeed(feed) &&
        !isPremixFeed(feed)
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
