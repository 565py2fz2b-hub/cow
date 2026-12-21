import type { Cow, FeedIngredient, RationComponent } from "@/types"

import { getSafeNumber, getSafeNonNegativeNumber } from "./numeric"
import { isHeiferAnimal, isDryCowAnimal, isLactatingCowAnimal, isCloseUpAnimal } from "./animal-classification"
import { getAggregateNeeds } from "./aggregate-needs"
import { analyzeGroupAllotment } from "./group-allotment"
import { analyzeSubstitution, calculateRationCost, dedupeFeeds } from "./ration-totals"
import {
  baseFeedKey,
  excludeSeededLabLots,
  getRumenStarchDegradability,
  isBeetPulpFeed,
  isBicarbonateFeed,
  isCottonseedFeed,
  isMeaningfulMineralSource,
  isMolassesFeed,
  isPhosphateFeed,
  isPremixFeed,
  isSaltFeed,
} from "./feed-classification"
import { INRA_STANDARDS } from "@/data/nutrition"
import { validateRation } from "./ration-validation"
import { getEstimatedMobilisation } from "./cow-needs"
import { getEffectiveStarchCaps } from "./clinical-risk"

// ==========================================
// تحسين العليقة حسب نوع الحيوان
// ==========================================

export interface OptimizeRationOptions {
  // عامل قيادة لعليقة مجموعة حلوب: true = الثابت الموثق
  // (+8%)، رقم = معامل صريح، false = إيقاف (متوسط فقط).
  // افتراضيًا مفعّل للمجموعات الحلوب >1 رأس، ولا أثر
  // للفردي/الجافة/العجلة.
  leadFactor?: boolean | number
}

export function optimizeRation(
  targetCows: Cow[],
  feedLibrary: FeedIngredient[],
  maxCost: number = Infinity,
  options: OptimizeRationOptions = {}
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

  const availableFeeds = excludeSeededLabLots(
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

          if (
            ingredient.pdin !== undefined &&
            Number.isFinite(ingredient.pdin)
          ) {
            totals.pdin +=
              quantity *
              getSafeNonNegativeNumber(ingredient.pdin)
            totals.pdinKnownDm += quantity
          }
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

          totals.ndf +=
            quantity *
            (Math.min(
              100,
              getSafeNonNegativeNumber(ingredient.ndf)
            ) /
              100)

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
          pdin: 0,
          pdinKnownDm: 0,
          calcium: 0,
          phosphorus: 0,
          magnesium: 0,
          forage: 0,
          forageNdf: 0,
          ndf: 0,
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
  // سقوف نشا فعالة: مشددة (22/17%) عند بقرة طازجة عالية
  // خطر الكيتوزية في المجموعة، وإلا العامة (28/20%)
  const starchCaps = getEffectiveStarchCaps(safeTargetCows)

  // مبدأ بداية الإدرار: عند تعبئة تقديرية (ΔBW غائب،
  // DIM≤60) لا يجوّع المحسّن بقرة لديها سعة أكل — الهدف
  // الغذائي هو الاحتياج قبل خصم التعبئة (صيانة+إنتاج+E)،
  // فيُملأ حتى حد السعة الآمنة (UEL/NDF خشن/نشا/RDS عبر
  // قيود البناء والاستبدال)، والتعبئة الفعلية هي العجز
  // المتبقي فقط لا الخصم المسبق كله. خصم 8.65 مسبقًا عند
  // Amal-D21 أوقف العليقة عند 16.0كغ MS بسعة غير مستغلة
  // 6.6كغ وشوّه PDI/UFL إلى 137. ΔBW الصريح وخارج بداية
  // الإدرار: الهدف هو الاحتياج الصافي كما كان.
  const estimatedMobilisation = safeTargetCows.reduce(
    (sum, cow) => sum + getEstimatedMobilisation(cow),
    0
  )
  const leadFactor = (() => {
    if (!allLactatingCows || safeTargetCows.length <= 1) return 1
    if (options.leadFactor === false) return 1
    if (
      typeof options.leadFactor === "number" &&
      Number.isFinite(options.leadFactor)
    ) {
      return Math.min(1.15, Math.max(1, options.leadFactor))
    }
    // المئوي 80 لاحتياج الطاقة الفردي ÷ المتوسط، مقصوصًا
    const individual = safeTargetCows
      .map((cow) => getAggregateNeeds([cow]).energy.total)
      .filter((value) => value > 0)
      .sort((a, b) => a - b)
    if (individual.length === 0) return 1
    const mean =
      individual.reduce((sum, value) => sum + value, 0) /
      individual.length
    const percentile80 =
      individual[
        Math.min(
          individual.length - 1,
          Math.ceil(0.8 * individual.length) - 1
        )
      ]
    return mean > 0
      ? Math.min(
          constraints.LEAD_FACTOR_MAX,
          Math.max(1, percentile80 / mean)
        )
      : 1
  })()
  const energyTarget =
    (energyNeeds.total + estimatedMobilisation) * leadFactor
  const proteinTarget = proteinNeeds.total * leadFactor

  // مرجع المادة الجافة: NRC عادة، وعند تعبئة تقديرية
  // الأكبر بينه وبين سعة الإشغال CI÷0.88 UEL/kg MS حتى
  // يُملأ حد السعة الآمنة فعلًا لا حد تأخر معادلة NRC
  // مرجع MS يرتفع بعامل القيادة أيضًا: عليقة القمة تُعرض
  // بكمية بقرة القمة لا المتوسط، وإلا صار هدف +8% فوق
  // سعة ثابتة غير قابل للتحقق فانهار البروتين بالملء الجشع
  const referenceDryMatter =
    (estimatedMobilisation > 0 &&
    theoreticalIntakeCapacityUEL > 0
      ? Math.max(
          theoreticalIntakeCapacity,
          theoreticalIntakeCapacityUEL /
            constraints.EARLY_LACTATION_DIET_FILL_UEL
        )
      : theoreticalIntakeCapacity) * leadFactor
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
  // أمان كرش (PR #27): بروتين فعّال = الأصغر
  // PDIE/PDIN عند معرفة PDIN (قيد توازن PDIN مقابل
  // PDIE في الاختيار)، وخصم 8% عند غيابه بدل معاملته
  // كاملًا — حارس ضد استغلال النقص دون معاقبة نسخة
  // التحليل المخبري في اختيار العلف
  const effectiveProteinDensity = (
    feed: FeedIngredient
  ): number => {
    const pdie = getSafeNonNegativeNumber(feed.digestibleProtein)
    return feed.pdin !== undefined && Number.isFinite(feed.pdin)
      ? Math.min(pdie, getSafeNonNegativeNumber(feed.pdin))
      : pdie * 0.92
  }

  const selectableFeeds = (() => {
    const byKey = new Map<string, FeedIngredient>()
    const score = (feed: FeedIngredient) =>
      feed.type === "forage"
        ? (getSafeNonNegativeNumber(feed.ufl) * 100) /
          (getFillValue(feed) * getPriceDenominator(feed))
        : (getSafeNonNegativeNumber(feed.ufl) +
            effectiveProteinDensity(feed) / 200) /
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
  // عادة دون المرجع بقليل، فتبقى النسب النهائية داخل السقف.
  // تشخيص تسرّب دبس الجافات (C15–C17: ‏5.5–6.2%): مرجع
  // MS للجافة هو سعة NRC النظرية (~13كغ) بينما عليقتها
  // الفعلية مقيدة بالطاقة (~8.6–9.9كغ)، فكان سقف 5% من
  // المرجع يسمح بـ0.64كغ دبس = >6% من MS الفعلية. للجافة
  // يُحسب السقف على MS متوقعة واقعية: الأكبر بين أرضية
  // 1.5% من الوزن واحتياج الطاقة ÷ كثافة نموذجية 0.85،
  // وبحد أقصى المرجع النظري. ويبقى فرض ما بعد الحل أدناه
  // ضمانًا صلبًا على kg MS الفعلية لكل المراحل.
  const capReferenceDryMatter = allDryCows
    ? Math.min(
        referenceDryMatter,
        Math.max(
          constraints.DRY_DM_MIN_FRACTION_OF_WEIGHT *
            safeTargetCows.reduce(
              (sum, cow) => sum + getSafeNonNegativeNumber(cow.weight),
              0
            ),
          energyTarget / 0.85
        )
      )
    : referenceDryMatter
  const nutrientCapKg = (percent: number) =>
    (capReferenceDryMatter * 0.96 * percent) / 100

  // كمية مكمل معدني مبررة: تُحسب فقط لعنصر تركيزه فوق
  // حدّه الأدنى الخاص (Mg/P ‏≥50غ/كغ، Ca/Na ‏≥100غ/كغ)
  // فلا يُقاس فوسفات/كربونات بعجز Mg الأثري فيهما ولا
  // مصدر Ca خفيف بعجز Ca، وبسقف جرعة لكل مصدر
  // (فوسفات ≤150غ/رأس و
  // ≤0.8% MS؛ غيره ≤250غ/رأس ابتداءً ضمن سقف التكميل
  // الإجمالي 350غ/رأس في حلقات التكميل). Ca المحمول مع
  // الفوسفات (240غ/كغ) يدخل مجاميع التحقق فلا تُضاف
  // كربونات بعده إلا لعجز Ca متبقٍّ فعلي.
  const meaningfulMineralQuantity = (
    feed: FeedIngredient,
    deficits: {
      calcium: number
      phosphorus: number
      magnesium: number
    }
  ): number => {
    const quantities = (
      [
        ["calcium", deficits.calcium, feed.calcium],
        ["phosphorus", deficits.phosphorus, feed.phosphorus],
        ["magnesium", deficits.magnesium, feed.magnesium],
      ] as const
    )
      .filter(
        ([element, deficit]) =>
          deficit > 1 &&
          isMeaningfulMineralSource(feed, element)
      )
      .map(
        ([, deficit, content]) =>
          deficit / getSafeNonNegativeNumber(content)
      )
    if (quantities.length === 0) return 0
    const capKg = isPhosphateFeed(feed)
      ? Math.min(
          Math.max(
            constraints.PHOSPHATE_MAX_KG_PER_HEAD *
              safeTargetCows.length,
            referenceDryMatter * 0.005
          ),
          (referenceDryMatter *
            constraints.PHOSPHATE_MAX_PERCENT) /
            100
        )
      : Math.max(
          0.25 * safeTargetCows.length,
          referenceDryMatter * 0.012
        )
    let quantity = Math.max(
      0,
      Math.min(
        Math.max(...quantities),
        capKg - getUsedQuantity(feed.id),
        getRemainingAvailability(feed)
      )
    )
    // مصدر Mg غني (أكسيد): لا يتجاوز تركيز العليقة
    // 0.49% MS على المادة الجافة الحالية — احتياج Close-up
    // ‏0.35% من DMI متوقع أكبر من DM الفعلية المقيدة
    // الطاقة فكان التركيز يلامس سقف التحقق 0.50% ويسقطه
    const magnesiumContent = getSafeNonNegativeNumber(
      feed.magnesium
    )
    if (isMeaningfulMineralSource(feed, "magnesium")) {
      const totals = calculateTotals()
      const ceilingGPerKg =
        constraints.MAGNESIUM_MAX_FRACTION_OF_DM * 1000 * 0.98
      if (
        totals.dryMatter > 0 &&
        magnesiumContent > ceilingGPerKg
      ) {
        const roomKg =
          (ceilingGPerKg * totals.dryMatter -
            totals.magnesium) /
          (magnesiumContent - ceilingGPerKg)
        quantity = Math.min(quantity, Math.max(0, roomKg))
      }
    }
    return quantity
  }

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
      [feed.starch, totals.starch, starchCaps.starchMaxPercent],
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
          starchCaps.rumenDegradableStarchMaxPercent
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

  // خشن غير الحلوب مقصوص بحصة من احتياج الطاقة: هدف
  // 80% من سعة جافة بالغة (~13كغ) بسيلاج 0.88 UFL يتجاوز
  // وحده احتياجها (~7.4 UFL) فيفيض طاقة/بروتين رغم
  // «حجمية» العليقة؛ العجلة الحامل نجحت لأن هدفها 70%
  // من سعة أصغر واحتياجها أعلى بنموها.
  const forageEnergyCapKg =
    !allLactatingCows && forageFeeds[0]
      ? (energyTarget *
          constraints.NON_LACTATING_FORAGE_ENERGY_SHARE) /
        Math.max(
          0.01,
          getSafeNonNegativeNumber(forageFeeds[0].ufl)
        )
      : Infinity
  const forageTarget = Math.min(
    referenceDryMatter * forageShare,
    forageEnergyCapKg
  )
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

  // عقوبة تجاوز المعادن (P/Mg/Ca) أثناء البناء الجشع:
  // محتوى العلف (غ/كغ MS) يُقارن بكثافة الميزانية
  // المتبقية = الاحتياج المعدني المتبقي ÷ المادة الجافة
  // المتبقية المتوقعة، فتُعاقب الخطوة التي ترفع المعدن
  // فوق ميزانيته بعقوبة تربيعية متصاعدة (مقسوم درجة).
  // هكذا تُستبدل مصادر غنية بالفوسفور (نخالة/رجيع/كسبة
  // قطن ~8.5–12.5 غ P/كغ) بأفقر منها (ذرة/لب بنجر/صويا)
  // كلما ضاقت الميزانية، دون حظرها حين تتسع. إن نفدت
  // الميزانية أصلًا صارت الكثافة المرجعية كثافة الاحتياج
  // الكلية فتبقى العقوبة قوية لكن منتهية. الأوزان في
  // INRA_STANDARDS.RATION_CONSTRAINTS.
  const mineralPenaltyDivisor = (
    feed: FeedIngredient,
    totals: ReturnType<typeof calculateTotals>
  ): number => {
    const weights =
      constraints.MINERAL_EXCESS_PENALTY_WEIGHTS
    const remainingDryMatter = Math.max(
      referenceDryMatter * 0.01,
      referenceDryMatter - totals.dryMatter
    )
    // ميزانية العقوبة بحدود حكم التحقق لا بالاحتياج الخام:
    // Ca/P مسموح حتى +30% فوق الاحتياج، وMg حتى تركيز
    // سقف الحذر 0.50% MS. بالاحتياج الخام كانت عقوبة Mg
    // تُبعد الصويا (Mg ‏3.2غ/كغ) عن بكيرة/جيرسي مبكرة
    // كثافة بروتينها المطلوبة عالية، فامتلأت المادة الجافة
    // بشعير/لب بنجر وبقي PDI بعجز −20..−27% رغم أن Mg
    // العليقة النهائية دون سقف الحذر بكثير.
    const minerals: Array<[number, number, number, number]> = [
      [
        getSafeNonNegativeNumber(feed.phosphorus),
        totals.phosphorus,
        mineralNeeds.phosphorus * 1.15,
        weights.PHOSPHORUS,
      ],
      [
        getSafeNonNegativeNumber(feed.magnesium),
        totals.magnesium,
        Math.max(
          mineralNeeds.magnesium,
          constraints.MAGNESIUM_MAX_FRACTION_OF_DM *
            1000 *
            referenceDryMatter *
            0.98
        ),
        weights.MAGNESIUM,
      ],
      [
        getSafeNonNegativeNumber(feed.calcium),
        totals.calcium,
        mineralNeeds.calcium * 1.3,
        weights.CALCIUM,
      ],
    ]
    let penalty = 0
    for (const [content, current, need, weight] of minerals) {
      if (need <= 0 || content <= 0) continue
      const remainingNeed = need - current
      const budgetDensity =
        remainingNeed > 0
          ? remainingNeed / remainingDryMatter
          : need / referenceDryMatter
      const excessRatio = content / budgetDensity - 1
      if (excessRatio > 0) {
        penalty += weight * excessRatio * excessRatio
      }
    }
    return 1 + penalty
  }


  // عقوبة كسر أرضية NDF الكلي (32% للحلوب) أثناء الملء
  // الجشع: كثافة NDF المطلوبة في المادة الجافة المتبقية
  // للبلوغ 32.3% من المرجع؛ علف دونها (ذرة 10%، صويا
  // 12%) يُعاقب تربيعيًا بقدر عجزه عنها فيُفضَّل لب بنجر/
  // شعير/نخالة عند ضيق الميزانية. بلا هذا كسرت عليقات
  // بداية الإدرار الأرضية (29.6–31.4%) بعد تصحيح PDIE
  // لأن كمية الصويا/الذرة اللازمة ارتفعت.
  const fiberPenaltyDivisor = (
    feed: FeedIngredient,
    totals: ReturnType<typeof calculateTotals>
  ): number => {
    if (!allLactatingCows) return 1
    const remainingDryMatter = Math.max(
      referenceDryMatter * 0.01,
      referenceDryMatter - totals.dryMatter
    )
    const neededNdfPercent =
      ((0.323 * referenceDryMatter - totals.ndf) /
        remainingDryMatter) *
      100
    if (neededNdfPercent <= 0) return 1
    const feedNdf = Math.min(
      100,
      getSafeNonNegativeNumber(feed.ndf)
    )
    if (feedNdf >= neededNdfPercent) return 1
    const deficitRatio =
      (neededNdfPercent - feedNdf) / neededNdfPercent
    return 1 + 8 * deficitRatio * deficitRatio
  }

  // اشتباه SARA من انقلاب TB/TP<1.00 عند أي حلوب منتجة:
  // عقوبة اختيار على النشا سريع التخمّر (شعير/قمح تحلل
  // كرشي 0.95) لصالح ذرة مجروشة (0.78)/لب بنجر، دون
  // حظرها إن لزمت لتغطية العجز (Rana-X4: شعير 3.70+
  // قمح 0.18 = 22.3% نشا سريع رغم TB/TP ‏0.88)
  const clinical = INRA_STANDARDS.CLINICAL_ALERTS
  const saraRisk = safeTargetCows.some((cow) => {
    const tb = getSafeNonNegativeNumber(cow.milkFat)
    const tp = getSafeNonNegativeNumber(cow.milkProtein)
    return (
      isLactatingCowAnimal(cow) &&
      getSafeNonNegativeNumber(cow.dailyMilkProduction) > 0 &&
      tb > 0 &&
      tp > 0 &&
      tb / tp < clinical.SARA_TB_TP_YELLOW
    )
  })
  const fastStarchPenaltyDivisor = (feed: FeedIngredient): number => {
    if (!saraRisk) return 1
    const degradability = getRumenStarchDegradability(feed)
    if (
      degradability === null ||
      degradability <= clinical.FAST_STARCH_REFERENCE_DEGRADABILITY
    ) {
      return 1
    }
    const starchFraction =
      feed.starch !== undefined && Number.isFinite(feed.starch)
        ? Math.min(100, getSafeNonNegativeNumber(feed.starch)) / 100
        : 0.5
    return (
      1 +
      clinical.FAST_STARCH_PENALTY_WEIGHT *
        (degradability -
          clinical.FAST_STARCH_REFERENCE_DEGRADABILITY) *
        starchFraction
    )
  }

  {
    const step = Math.max(0.01, referenceDryMatter * 0.01)
    let guard = 0
    while (guard < 600) {
      guard += 1
      const totals = calculateTotals()
      const energyDeficit = energyTarget - totals.energy
      // قيد PDIN مقابل PDIE عند تغطية ≥90% DM: العجز
      // على المحدِّد بينهما لا PDIE وحده (PR #27)
      const pdinCoverage =
        totals.dryMatter > 0
          ? (totals.pdinKnownDm / totals.dryMatter) * 100
          : 0
      const limitingProteinSupply =
        pdinCoverage >=
        constraints.RUMEN_COVERAGE_MIN_PERCENT
          ? Math.min(totals.protein, totals.pdin)
          : totals.protein
      const proteinDeficit = proteinTarget - limitingProteinSupply
      const energyDone =
        energyTarget <= 0 ||
        energyDeficit <= energyTarget * 0.005
      const proteinDone =
        proteinTarget <= 0 ||
        proteinDeficit <= proteinTarget * 0.005
      if (energyDone && proteinDone) break
      if (totals.dryMatter >= referenceDryMatter) break

      const energyWeight =
        energyTarget > 0
          ? Math.max(0, energyDeficit) / energyTarget
          : 0
      const proteinWeight =
        proteinTarget > 0
          ? Math.max(0, proteinDeficit) / proteinTarget
          : 0

      // موازنة العجزين: إن تقدّم عجز على الآخر نُضخّم وزن
      // المتأخر، وإلا ملأ علف رخيص الطاقة (شعير/لب بنجر)
      // المادة الجافة قبل بلوغ البروتين فيتجاوز الطاقة
      // وينقص البروتين. التضخيم متناسب مع فجوة النسبتين.
      const effectiveEnergyWeight =
        energyWeight *
        (1 + 8 * Math.max(0, energyWeight - proteinWeight))
      const effectiveProteinWeight =
        proteinWeight *
        (1 + 8 * Math.max(0, proteinWeight - energyWeight))

      // حارس جدوى المادة الجافة: لا خطوة تجعل عجز البروتين
      // أو الطاقة غير قابل للتغطية بما تبقى من MS عند كثافة
      // مركّز واقعية (PDI ‏130غ/كغ، UFL ‏1.15/كغ)، وإلا ملأ
      // علف رخيص منخفض الكثافة السعةَ قبل بلوغ الاحتياج.
      // إن لم يمرّ أي مرشح سقط الحارس حتى لا يتوقف البناء.
      const remainingDryMatter = Math.max(
        0,
        referenceDryMatter - totals.dryMatter
      )
      const keepsFeasible = (feed: FeedIngredient) => {
        const quantity = Math.min(
          step,
          getRemainingAvailability(feed)
        )
        const proteinAfter =
          proteinDeficit -
          quantity *
            getSafeNonNegativeNumber(feed.digestibleProtein)
        const energyAfter =
          energyDeficit -
          quantity * getSafeNonNegativeNumber(feed.ufl)
        const dryMatterAfter = Math.max(
          0,
          remainingDryMatter - quantity
        )
        return (
          proteinAfter <= dryMatterAfter * 130 + 1e-9 &&
          energyAfter <= dryMatterAfter * 1.15 + 1e-9
        )
      }
      const eligible = concentrateFeeds.filter(
        (feed) =>
          getRemainingAvailability(feed) > 0 &&
          canAddWithinCaps(
            feed,
            Math.min(step, getRemainingAvailability(feed))
          )
      )
      const feasible = eligible.filter(keepsFeasible)
      // عند اكتمال عجز وبقاء الآخر: لا علف يفاقم المكتمل،
      // أي نسبة PDI/UFL عالية إن بقي البروتين (صويا/قطن)
      // ومنخفضة إن بقيت الطاقة (ذرة/لب بنجر/دبس)
      const ratioFiltered = feasible.filter((feed) => {
        const ufl = getSafeNonNegativeNumber(feed.ufl)
        const ratio =
          ufl > 0
            ? getSafeNonNegativeNumber(feed.digestibleProtein) /
              ufl
            : Infinity
        if (
          (energyDone ||
            (energyWeight < 0.05 && proteinWeight > 0.1)) &&
          !proteinDone
        )
          return ratio >= 150
        if (
          (proteinDone ||
            (proteinWeight < 0.05 && energyWeight > 0.1)) &&
          !energyDone
        )
          return ratio <= 100
        return true
      })
      // سقوط حارس الجدوى عن كل المرشحين (كثافة العجز
      // المتبقي فوق سقفي 130غ PDI و1.15 UFL/كغ: بكيرة
      // DIM45 تحتاج بقية مركّزها ~117غ PDI و1.28 UFL/كغ
      // بعد خشن 55%) كان يرجع لقائمة المؤهلين كلها فيملأ
      // أرخص طاقة (لب بنجر/شعير) المادة الجافة ويترك
      // البروتين بعجز −27%. عندها وضع إنقاذ كثافة: يُختار
      // الأكثف في البعد الملزم (PDI إن لزم البروتين، UFL إن
      // لزمت الطاقة) بجذر السعر مقسومًا حتى تتقدم الكثافة
      // على الرخص، مع بقاء عقوبتي المعادن والنشا السريع.
      const guardInfeasible =
        feasible.length === 0 && eligible.length > 0
      // عتبتا الالتزام عمليتان لا سقفا الحارس: بقية مركّز
      // تحتاج >85غ PDI/كغ (فوق كثافة حبوب/لب بنجر 55-75)
      // أو >1.0 UFL/كغ تعني أن الملء الرخيص يفاقم العجز
      const proteinDensityBinding =
        remainingDryMatter > 0 &&
        proteinDeficit / remainingDryMatter > 85
      const energyDensityBinding =
        remainingDryMatter > 0 &&
        energyDeficit / remainingDryMatter > 1.0
      const candidates = (ratioFiltered.length > 0
        ? ratioFiltered
        : feasible.length > 0
          ? feasible
          : eligible
      )
        .sort((first, second) => {
          const score = (feed: FeedIngredient) =>
            guardInfeasible
              ? ((proteinDensityBinding
                  ? getSafeNonNegativeNumber(
                      feed.digestibleProtein
                    ) / 130
                  : 0) +
                  (energyDensityBinding
                    ? getSafeNonNegativeNumber(feed.ufl) / 1.15
                    : 0) +
                  // لا بعد ملزمًا حسابيًا (سقوط الحارس لسبب
                  // آخر): أكثف بروتينًا هو الاحتياط الآمن
                  (!proteinDensityBinding &&
                  !energyDensityBinding
                    ? getSafeNonNegativeNumber(
                        feed.digestibleProtein
                      ) / 130
                    : 0)) /
                (Math.sqrt(getPriceDenominator(feed)) *
                  mineralPenaltyDivisor(feed, totals) *
                  fiberPenaltyDivisor(feed, totals) *
                  fastStarchPenaltyDivisor(feed))
              : (effectiveEnergyWeight *
                  getSafeNonNegativeNumber(feed.ufl) +
                  effectiveProteinWeight *
                    (effectiveProteinDensity(feed) / 100)) /
                (getPriceDenominator(feed) *
                  mineralPenaltyDivisor(feed, totals) *
                  fiberPenaltyDivisor(feed, totals) *
                  fastStarchPenaltyDivisor(feed))
          return score(second) - score(first)
        })

      const chosen = candidates[0]
      if (!chosen) break
      // خطوة أخيرة مضبوطة: لا تتجاوز الكمية ما يغطي أكبر
      // العجزين المتبقيين بهذا العلف، فلا يضيف آخر خطوة
      // صويا مثلًا 90غ PDI و0.3 UFL فوق احتياج شبه مكتمل
      const quantityForEnergy =
        energyDeficit > 0 &&
        getSafeNonNegativeNumber(chosen.ufl) > 0
          ? energyDeficit /
            getSafeNonNegativeNumber(chosen.ufl)
          : 0
      const quantityForProtein =
        proteinDeficit > 0 &&
        getSafeNonNegativeNumber(chosen.digestibleProtein) > 0
          ? proteinDeficit /
            getSafeNonNegativeNumber(chosen.digestibleProtein)
          : 0
      const added = addComponent(
        chosen,
        Math.min(
          step,
          referenceDryMatter - totals.dryMatter,
          Math.max(quantityForEnergy, quantityForProtein)
        )
      )
      if (added <= 0) break
    }
  }

  // ========================================
  // أساسيات الحلوب: ملح ~0.45% MS وبريمكس ~100غ/رأس
  // أساسيات الجافة/العجلة الحامل: ملح مقنَّن ~25غ/رأس
  // وبريمكس تحضير ~75غ/رأس (انظر RATION_CONSTRAINTS) —
  // قصرها على الحلوب كان يترك Close-up دون فيتامين
  // E/Se/A/D مضمونة في أخطر مرحلة
  // ========================================

  const allDryOrPregnantHeifers = safeTargetCows.every(
    (cow) =>
      isDryCowAnimal(cow) ||
      (isHeiferAnimal(cow) &&
        cow.pregnancyStatus === "pregnant")
  )

  if (allLactatingCows || allDryOrPregnantHeifers) {
    const saltFeed = availableFeeds.find(isSaltFeed)
    if (saltFeed) {
      addComponent(
        saltFeed,
        allLactatingCows
          ? nutrientCapKg(constraints.SALT_TARGET_PERCENT)
          : constraints.DRY_SALT_KG_PER_HEAD *
              safeTargetCows.length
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
        (allLactatingCows
          ? constraints.PREMIX_KG_PER_HEAD
          : constraints.DRY_PREMIX_KG_PER_HEAD) *
          safeTargetCows.length
      )
    }
    // منظّم حموضة عند اشتباه SARA (TB/TP<1): بيكربونات
    // صوديوم ~125غ/رأس إن وجدت بالمكتبة (جرعة عملية
    // 100–150غ، انظر CLINICAL_ALERTS)
    if (saraRisk && allLactatingCows) {
      const bicarbonateFeed = availableFeeds.find(isBicarbonateFeed)
      if (bicarbonateFeed) {
        addComponent(
          bicarbonateFeed,
          clinical.BICARBONATE_KG_PER_HEAD * safeTargetCows.length
        )
      }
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
        mineralNeeds.calcium > 0 &&
        isMeaningfulMineralSource(feed, "calcium")
          ? (
              calciumDeficit /
              mineralNeeds.calcium
            ) *
            getSafeNonNegativeNumber(
              feed.calcium
            )
          : 0

      const phosphorusContribution =
        mineralNeeds.phosphorus > 0 &&
        isMeaningfulMineralSource(feed, "phosphorus")
          ? (
              phosphorusDeficit /
              mineralNeeds.phosphorus
            ) *
            getSafeNonNegativeNumber(
              feed.phosphorus
            )
          : 0

      const magnesiumContribution =
        mineralNeeds.magnesium > 0 &&
        isMeaningfulMineralSource(feed, "magnesium")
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
      addComponent(
        selectedMineral,
        meaningfulMineralQuantity(selectedMineral, {
          calcium: calciumDeficit,
          phosphorus: phosphorusDeficit,
          magnesium: magnesiumDeficit,
        })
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
  // تكميل معدني لغير الحلوب: اختيار مكمل واحد أولًا قد
  // يغطي أكبر عجز (Mg عند Nora-G بعد رفع هدف Close-up)
  // ويترك عجزًا آخر (P)؛ حلقة تكميل كالتي للحلوب بعد
  // الاستبدال، بسقف إجمالي الأكبر بين 350غ/رأس و1.8% MS دون ملح/بريمكس
  // ========================================

  if (!allLactatingCows) {
    for (let guard = 0; guard < 3; guard += 1) {
      validation = validateRation(
        safeTargetCows,
        optimized,
        availableFeeds
      )
      const deficits = {
        calcium: mineralNeeds.calcium - validation.totalCalcium,
        phosphorus:
          mineralNeeds.phosphorus - validation.totalPhosphorus,
        magnesium:
          mineralNeeds.magnesium - validation.totalMagnesium,
      }
      if (
        deficits.calcium <= 1 &&
        deficits.phosphorus <= 1 &&
        deficits.magnesium <= 1
      ) {
        break
      }
      const currentMineralKg = optimized
        .filter((component) => {
          const feed = getIngredient(component.ingredientId)
          return (
            feed?.type === "mineral" &&
            !isSaltFeed(feed) &&
            !isPremixFeed(feed)
          )
        })
        .reduce((sum, component) => sum + component.quantity, 0)
      const roomKg =
        Math.max(
          constraints.MINERAL_SUPPLEMENT_MAX_KG_PER_HEAD *
            safeTargetCows.length,
          constraints.MINERAL_SUPPLEMENT_MAX_FRACTION_OF_DM *
            validation.totalDM
        ) - currentMineralKg
      if (roomKg <= 0.001) break

      const candidates = mineralFeeds
        .map((feed) => {
          const quantity = Math.min(
            roomKg,
            meaningfulMineralQuantity(feed, deficits)
          )
          const covered =
            Math.min(
              Math.max(0, deficits.calcium),
              quantity *
                getSafeNonNegativeNumber(feed.calcium)
            ) +
            Math.min(
              Math.max(0, deficits.phosphorus),
              quantity *
                getSafeNonNegativeNumber(feed.phosphorus)
            ) +
            Math.min(
              Math.max(0, deficits.magnesium),
              quantity *
                getSafeNonNegativeNumber(feed.magnesium)
            )
          return { feed, quantity, covered }
        })
        .filter((candidate) => candidate.quantity > 0.001)
        .sort((a, b) => b.covered - a.covered)

      const chosen = candidates[0]
      if (!chosen) break
      if (addComponent(chosen.feed, chosen.quantity) <= 0) break
    }
  }

  // ========================================
  // استبدال خشن←مركّز عند بقاء عجز بعد قيود الإشغال:
  // هدف الخشن الابتدائي (55% لمتوسطة الإنتاج) وقيد
  // الاستبدال Sg قد يتركان بكرة محدودة السعة (CI منخفض
  // بمؤشر النضج) بعجز طاقة/بروتين رغم هامش NDF خشن واسع.
  // عندها تُستبدل خطوات صغيرة من الخشن الأساسي بمركّزات
  // أكثف (ذرة/شعير/صويا) ما دام الخشن ≥45% وNDF الخشن
  // ≥19% وكل سقوف النشا/RDS/السكريات/الدهن/الدبس/القطن
  // محترمة، ولا تُقبل خطوة إلا إن حسّنت العجز فعليًا في
  // التحقق الكامل (بما فيه سعة الإشغال بالاستبدال).
  // ========================================

  if (allLactatingCows) {
    // عجز الطاقة في مرحلتي الاستبدال/التكثيف يُقاس مقابل
    // الاحتياج قبل التعبئة التقديرية (الهدف الإجمالي)، لا
    // الصافي بعد خصمها — وإلا توقفتا مبكرًا عند تجاوز
    // الصافي وبقي عجز متبقٍّ كبير رغم هامش سعة. بلا تعبئة
    // تقديرية يتطابق مع energyBalance تمامًا.
    const grossEnergyBalance = (
      result: ReturnType<typeof validateRation>
    ) => {
      const gross =
        (result.energyNeeds.total + estimatedMobilisation) *
        leadFactor
      return gross > 0
        ? ((result.totalUFL - gross) / gross) * 100
        : result.energyBalance
    }
    // بروتين مقابل هدف القيادة أيضًا: توازن مقابل المتوسط
    // وحده يوقف التكثيف وبقرة القمة عند −5% بروتين
    const leadProteinBalance = (
      result: ReturnType<typeof validateRation>
    ) =>
      ((1 + result.proteinBalance / 100) / leadFactor - 1) * 100
    const deficitScore = (
      result: ReturnType<typeof validateRation>
    ) =>
      Math.max(0, -grossEnergyBalance(result)) +
      Math.max(0, -leadProteinBalance(result))

    for (let guard = 0; guard < 120; guard += 1) {
      validation = validateRation(
        safeTargetCows,
        optimized,
        availableFeeds
      )
      const currentScore = deficitScore(validation)
      if (
        // مجموعة بعامل قيادة: التوقف عند عجز قيادة ~3.5%
        // لا 1% — استهداف المئوي 80 كاملًا في مجموعة صغيرة
        // يفرط في إطعام أدناها فوق +12% (C07/C11)
        currentScore <= (leadFactor > 1 ? 3.5 : 1) ||
        validation.foragePercent <= 45.5 ||
        validation.forageNdfPercent <= 19.5
      ) {
        break
      }

      const forageComponent = [...optimized]
        .filter(
          (component) =>
            getIngredient(component.ingredientId)?.type ===
              "forage" && component.quantity > 0.1
        )
        .sort((a, b) => b.quantity - a.quantity)[0]
      if (!forageComponent) break

      const stepKg = 0.1 * safeTargetCows.length
      let best:
        | {
            components: RationComponent[]
            score: number
          }
        | undefined

      for (const feed of concentrateFeeds) {
        // مكملات دهنية (EE>10%: بذور كتان/دهن محمي) ليست
        // مصادر طاقة أساسية للاستبدال رغم كثافتها
        if (
          getRemainingAvailability(feed) < stepKg ||
          (feed.etherExtract !== undefined &&
            feed.etherExtract > 10) ||
          // لا نسخة ثانية لعلف موجود أصلًا في العليقة
          optimized.some((component) => {
            const existing = getIngredient(component.ingredientId)
            return (
              existing !== undefined &&
              existing.id !== feed.id &&
              baseFeedKey(existing) === baseFeedKey(feed)
            )
          }) ||
          !canAddWithinCaps(feed, stepKg)
        ) {
          continue
        }
        const trial = optimized.map((component) => ({
          ...component,
        }))
        const trialForage = trial.find(
          (component) =>
            component.ingredientId ===
            forageComponent.ingredientId
        )
        if (!trialForage) continue
        trialForage.quantity = Math.max(
          0,
          trialForage.quantity - stepKg
        )
        const trialConcentrate = trial.find(
          (component) => component.ingredientId === feed.id
        )
        if (trialConcentrate) {
          trialConcentrate.quantity += stepKg
        } else {
          trial.push({ ingredientId: feed.id, quantity: stepKg })
        }

        const trialValidation = validateRation(
          safeTargetCows,
          trial,
          availableFeeds
        )
        const withinLimits =
          // هامش فوق 45 لأن التكميل المعدني اللاحق يخفف
          // نسبة الخشن قليلًا (Amal بعد عامل IL: ‏44.9%)
          trialValidation.foragePercent >= 45.25 &&
          trialValidation.forageNdfPercent >= 19 &&
          // NDF الكلي لا ينكسر تحت حد التحقق 32% بهامش
          // تخفيف معدني، ولا يتدهور إن كان أصلًا دونه
          trialValidation.totalNDF >=
            (validation.totalNDF >= 32.3
              ? 32.3
              : validation.totalNDF) &&
          // DM فوق السعة أصلًا (تكثيف/معادن بعد قصّ السعة
          // غيّرا Ind_PDI): لا تُحجب الخطوة إن لم تفاقم
          // التجاوز — استبدال خشن بمركّز يرفع السعة نفسها
          // (Sg<1) فيقلّص التجاوز، وحجبه كان يميت المرحلة
          // كلها عند بكيرة/جيرسي مبكرة بعجز بروتين −27%
          trialValidation.totalDM -
            trialValidation.intakeCapacity <=
            Math.max(
              0.05,
              validation.totalDM - validation.intakeCapacity
            ) &&
          trialValidation.calciumBalance <= 32 &&
          trialValidation.phosphorusBalance <= 32 &&
          trialValidation.magnesiumPercent <= 0.52 &&
          trialValidation.rumenLowerBounds.starchPercent <=
            starchCaps.starchMaxPercent + 0.1 &&
          trialValidation.rumenLowerBounds.rumenDegradableStarchPercent <=
            starchCaps.rumenDegradableStarchMaxPercent +
              0.1 &&
          trialValidation.rumenLowerBounds.sugarsPercent <=
            constraints.SUGARS_MAX_PERCENT + 0.1 &&
          trialValidation.rumenLowerBounds.etherExtractPercent <=
            constraints.ETHER_EXTRACT_MAX_PERCENT + 0.1 &&
          trialValidation.molassesPercent <=
            constraints.MOLASSES_MAX_PERCENT + 0.1 &&
          trialValidation.cottonseedPercent <=
            constraints.COTTONSEED_MAX_PERCENT + 0.1
        if (!withinLimits) continue

        // درجة القبول: العجز أولًا، مع عقوبة خفيفة على فائض
        // بروتين/طاقة جديد وعلى كلفة العليقة حتى لا يختار
        // الاستبدال مكوّنًا غاليًا كثيفًا (بذور كتان) فوق
        // الحاجة بينما ذرة/شعير/صويا أرخص تكفي
        const score =
          deficitScore(trialValidation) +
          0.3 * Math.max(0, trialValidation.proteinBalance - 2) +
          0.3 * Math.max(0, grossEnergyBalance(trialValidation) - 2) +
          0.05 * trialValidation.rationCost
        if (
          deficitScore(trialValidation) < currentScore - 0.01 &&
          (!best || score < best.score)
        ) {
          best = { components: trial, score }
        }
      }

      if (!best) break
      optimized.splice(
        0,
        optimized.length,
        ...best.components.filter(
          (component) => component.quantity > 0
        )
      )
    }
    validation = validateRation(
      safeTargetCows,
      optimized,
      availableFeeds
    )

    // ========================================
    // تكثيف المركّز عند بقاء عجز طاقة عند حد الخشن:
    // بلوغ أرضية الخشن 45% لا يعني انعدام التكثيف؛ مركّز
    // أقل كثافة (شعير 1.15/لب بنجر 1.05 UFL) يمكن استبداله
    // خطوة بخطوة بمركّز أكثف (ذرة 1.23 UFL، ونشاها أبطأ
    // تحللًا كرشيًا 0.78 مقابل شعير 0.95 فلا يرفع RDS بنفس
    // القدر) دون مساس بنسبة الخشن. الدهن المحمي (3.20 UFL)
    // ملاذ أخير فقط عند عجز أعمق وبسقف جرعة 300غ/رأس
    // (نفس سقف محسّن البقرة الواحدة)، لأن كلفته ودهنه
    // أعلى. لا تُقبل خطوة إلا إن حسّنت العجز فعليًا في
    // التحقق الكامل وبقيت كل السقوف: نشا/RDS/سكريات/دهن
    // (تُحسب من القيم المعروفة كحد أدنى عند نقص بيانات
    // الخشن، مع هامش أمان للدهن)، NDF خشن ≥19%، خشن
    // ≥45%، وسعة الإشغال. مثال Bella-J (جيرسي A3): شعير
    // 4.37 وذرة 0.20 وعجز −4.1% عند خشن 45.4%.
    // ========================================

    const knownNutrientPercent = (
      components: RationComponent[],
      pick: (feed: FeedIngredient) => number | undefined,
      totalDM: number
    ): number => {
      if (totalDM <= 0) return 0
      let knownKg = 0
      for (const component of components) {
        const feed = getIngredient(component.ingredientId)
        const percent = feed ? pick(feed) : undefined
        if (percent !== undefined && Number.isFinite(percent)) {
          knownKg +=
            component.quantity *
            (Math.min(100, getSafeNonNegativeNumber(percent)) /
              100)
        }
      }
      return (knownKg / totalDM) * 100
    }

    const protectedFatFeeds = availableFeeds.filter(
      (feed) =>
        feed.type === "supplement" &&
        feed.etherExtract !== undefined &&
        feed.etherExtract >= 50 &&
        getSafeNonNegativeNumber(feed.ufl) > 0
    )

    const densifyConcentrates = (
      allowProtectedFat: boolean,
      energyThresholdPercent: number,
      ndfFloorTargetPercent = 32.3,
      proteinMode = false
    ) => {
      // أرضية NDF الكلي تثبت عند بدء المرحلة حتى لا تنزلق
      // خطوة بعد خطوة تحت حد التحقق
      const startNdfPercent = validateRation(
        safeTargetCows,
        optimized,
        availableFeeds
      ).totalNDF
      // هامش فوق 32 لأن التكميل المعدني اللاحق وتقريب
      // الكميات يخففان النسبة قليلًا بعد التكثيف؛ مرحلة
      // الدهن المحمي بهامش أضيق (32.25) حتى لا تحجبها
      // الأرضية كليًا وهي ملاذ أخير لعجز عميق
      const ndfFloorPercent =
        startNdfPercent >= 32
          ? ndfFloorTargetPercent
          : startNdfPercent
      for (let guard = 0; guard < 160; guard += 1) {
        validation = validateRation(
          safeTargetCows,
          optimized,
          availableFeeds
        )
        const currentScore = deficitScore(validation)
        if (
          proteinMode
            ? leadProteinBalance(validation) >= -5 ||
              validation.forageNdfPercent <= 19.5
            : grossEnergyBalance(validation) >=
                energyThresholdPercent ||
              validation.foragePercent > 47 ||
              validation.forageNdfPercent <= 19.5
        ) {
          break
        }

        const stepKg = 0.1 * safeTargetCows.length
        const outComponents = optimized.filter((component) => {
          const feed = getIngredient(component.ingredientId)
          return (
            feed?.type === "concentrate" &&
            component.quantity >= stepKg
          )
        })
        const inFeeds = [
          ...concentrateFeeds,
          ...(allowProtectedFat ? protectedFatFeeds : []),
        ]
        let best:
          | { components: RationComponent[]; score: number }
          | undefined

        for (const outComponent of outComponents) {
          const outFeed = getIngredient(outComponent.ingredientId)
          if (!outFeed) continue
          for (const feed of inFeeds) {
            const isProtectedFat = protectedFatFeeds.some(
              (fat) => fat.id === feed.id
            )
            if (
              feed.id === outFeed.id ||
              // أكثف فعلًا من الخارج في بعد المرحلة: طاقة
              // للتكثيف الطاقي، وPDI (+50غ/كغ على الأقل)
              // للتكثيف البروتيني — لا استبدال جانبي
              (proteinMode
                ? getSafeNonNegativeNumber(
                    feed.digestibleProtein
                  ) <=
                  getSafeNonNegativeNumber(
                    outFeed.digestibleProtein
                  ) +
                    50
                : getSafeNonNegativeNumber(feed.ufl) <=
                  getSafeNonNegativeNumber(outFeed.ufl) +
                    0.02) ||
              // مكملات دهنية غير محمية (كتان) خارج التكثيف
              (!isProtectedFat &&
                feed.etherExtract !== undefined &&
                feed.etherExtract > 10) ||
              getRemainingAvailability(feed) < stepKg ||
              optimized.some((component) => {
                const existing = getIngredient(
                  component.ingredientId
                )
                return (
                  existing !== undefined &&
                  existing.id !== feed.id &&
                  baseFeedKey(existing) === baseFeedKey(feed)
                )
              })
            ) {
              continue
            }
            // سقف جرعة الدهن المحمي 300غ/رأس
            if (
              isProtectedFat &&
              getUsedQuantity(feed.id) + stepKg >
                constraints.PROTECTED_FAT_MAX_KG_PER_HEAD *
                  safeTargetCows.length +
                  1e-9
            ) {
              continue
            }

            const trial = optimized.map((component) => ({
              ...component,
            }))
            const trialOut = trial.find(
              (component) =>
                component.ingredientId === outComponent.ingredientId
            )
            if (!trialOut) continue
            trialOut.quantity = Math.max(
              0,
              trialOut.quantity - stepKg
            )
            const trialIn = trial.find(
              (component) => component.ingredientId === feed.id
            )
            if (trialIn) {
              trialIn.quantity += stepKg
            } else {
              trial.push({ ingredientId: feed.id, quantity: stepKg })
            }

            const trialValidation = validateRation(
              safeTargetCows,
              trial,
              availableFeeds
            )
            const knownStarch = knownNutrientPercent(
              trial,
              (f) => f.starch,
              trialValidation.totalDM
            )
            const knownRumenStarch = knownNutrientPercent(
              trial,
              (f) => {
                const degradability =
                  getRumenStarchDegradability(f)
                return f.starch !== undefined &&
                  degradability !== null
                  ? f.starch * degradability
                  : undefined
              },
              trialValidation.totalDM
            )
            const knownSugars = knownNutrientPercent(
              trial,
              (f) => f.sugars,
              trialValidation.totalDM
            )
            const knownEtherExtract = knownNutrientPercent(
              trial,
              (f) => f.etherExtract,
              trialValidation.totalDM
            )
            const withinLimits =
              trialValidation.foragePercent >= 45.25 &&
              trialValidation.forageNdfPercent >= 19 &&
              // NDF الكلي لا ينكسر تحت حد التحقق 32% (استبدال
              // لب البنجر الليفي بذرة يخفضه) ولا يتدهور إن كان
              // أصلًا دونه قبل التكثيف
              trialValidation.totalNDF >= ndfFloorPercent &&
              trialValidation.totalDM -
                trialValidation.intakeCapacity <=
                Math.max(
                  0.05,
                  validation.totalDM -
                    validation.intakeCapacity
                ) &&
              trialValidation.calciumBalance <= 32 &&
              trialValidation.phosphorusBalance <= 32 &&
              trialValidation.magnesiumPercent <= 0.52 &&
              Math.max(
                trialValidation.rumenLowerBounds.starchPercent,
                knownStarch
              ) <=
                starchCaps.starchMaxPercent + 0.1 &&
              Math.max(
                trialValidation.rumenLowerBounds.rumenDegradableStarchPercent,
                knownRumenStarch
              ) <=
                starchCaps.rumenDegradableStarchMaxPercent +
                  0.1 &&
              Math.max(
                trialValidation.rumenLowerBounds.sugarsPercent,
                knownSugars
              ) <=
                constraints.SUGARS_MAX_PERCENT + 0.1 &&
              // دهن الخشن غير معروف غالبًا في المكتبة، فالحد
              // الأدنى المعروف يُبقى دون 5% هامشَ أمان تحت
              // سقف 6% ما لم تكتمل البيانات فيُستعمل الفعلي
              (trialValidation.etherExtractPercent !== null
                ? trialValidation.etherExtractPercent <=
                  constraints.ETHER_EXTRACT_MAX_PERCENT + 0.1
                : knownEtherExtract <= 5) &&
              trialValidation.molassesPercent <=
                constraints.MOLASSES_MAX_PERCENT + 0.1 &&
              trialValidation.cottonseedPercent <=
                constraints.COTTONSEED_MAX_PERCENT + 0.1
            if (!withinLimits) continue

            // عقوبة استهلاك ميزانية NDF الكلي: لب بنجر←ذرة
            // يكسب طاقة أسرع خطوةً لكنه يستهلك أرضية NDF
            // 32% بأربعة أضعاف شعير←ذرة، فيُفضَّل الاستبدال
            // الحافظ للألياف ليصل التكثيف أبعد بنفس الميزانية
            const score =
              deficitScore(trialValidation) +
              0.3 *
                Math.max(0, trialValidation.proteinBalance - 2) +
              0.3 *
                Math.max(0, grossEnergyBalance(trialValidation) - 2) +
              0.5 *
                Math.max(
                  0,
                  validation.totalNDF - trialValidation.totalNDF
                ) +
              0.05 * trialValidation.rationCost
            if (
              deficitScore(trialValidation) <
                currentScore - 0.01 &&
              // طاقيًا: تحسّن طاقة فعلي؛ بروتينيًا: لا تدهور
              // طاقة يذكر مقابل مكسب البروتين (شعير←صويا
              // طاقتهما متقاربة أصلًا)
              (proteinMode
                ? grossEnergyBalance(trialValidation) >=
                  grossEnergyBalance(validation) - 0.2
                : grossEnergyBalance(trialValidation) >
                  grossEnergyBalance(validation) + 0.01) &&
              (!best || score < best.score)
            ) {
              best = { components: trial, score }
            }
          }
        }

        if (!best) break
        optimized.splice(
          0,
          optimized.length,
          ...best.components.filter(
            (component) => component.quantity > 0
          )
        )
      }
    }

    // ذرة/مركّزات أكثف أولًا عند عجز أعمق من −1.5%، ثم
    // الدهن المحمي فقط إن بقي العجز أعمق من −2.5%
    densifyConcentrates(false, leadFactor > 1 ? -4 : -1.5)
    // تكثيف بروتيني مركّز←مركّز أكثف PDI (شعير/لب بنجر
    // ←صويا/كولزا/قطن ضمن سقوفها) عند عجز بروتين أعمق
    // من −5% ولو بقي الخشن >47%: نسبة الخشن لا تتغير
    // بهذا الاستبدال، وحصره بحد الخشن كان يترك بكيرة/
    // جيرسي مبكرة بعجز −20..−27% رغم هامش NDF واسع
    densifyConcentrates(false, 0, 32.3, true)
    densifyConcentrates(true, leadFactor > 1 ? -6 : -2.5, 32.15)
    validation = validateRation(
      safeTargetCows,
      optimized,
      availableFeeds
    )

    // تكميل معدني بعد الاستبدال: تقليل الخشن قد يفتح عجز
    // Ca/P لم يكن موجودًا عند اختيار المكمل الأول، فيُزاد
    // مكمل مناسب (كربونات/فوسفات ثنائي الكالسيوم) ضمن سقف
    // عملي إجمالي (الأكبر بين 350غ/رأس و1.8% MS؛ سقف 350 الثابت خنق X05) للمكملات المعدنية غير الملح/البريمكس
    for (let guard = 0; guard < 3; guard += 1) {
      validation = validateRation(
        safeTargetCows,
        optimized,
        availableFeeds
      )
      const deficits = {
        calcium: mineralNeeds.calcium - validation.totalCalcium,
        phosphorus:
          mineralNeeds.phosphorus - validation.totalPhosphorus,
        magnesium:
          mineralNeeds.magnesium - validation.totalMagnesium,
      }
      if (
        deficits.calcium <= 1 &&
        deficits.phosphorus <= 1 &&
        deficits.magnesium <= 1
      ) {
        break
      }
      const currentMineralKg = optimized
        .filter((component) => {
          const feed = getIngredient(component.ingredientId)
          return (
            feed?.type === "mineral" &&
            !isSaltFeed(feed) &&
            !isPremixFeed(feed)
          )
        })
        .reduce((sum, component) => sum + component.quantity, 0)
      const roomKg =
        Math.max(
          constraints.MINERAL_SUPPLEMENT_MAX_KG_PER_HEAD *
            safeTargetCows.length,
          constraints.MINERAL_SUPPLEMENT_MAX_FRACTION_OF_DM *
            validation.totalDM
        ) - currentMineralKg
      if (roomKg <= 0.001) break

      const candidates = mineralFeeds
        .map((feed) => {
          const quantity = Math.min(
            roomKg,
            meaningfulMineralQuantity(feed, deficits)
          )
          const covered =
            Math.min(
              Math.max(0, deficits.calcium),
              quantity *
                getSafeNonNegativeNumber(feed.calcium)
            ) +
            Math.min(
              Math.max(0, deficits.phosphorus),
              quantity *
                getSafeNonNegativeNumber(feed.phosphorus)
            ) +
            Math.min(
              Math.max(0, deficits.magnesium),
              quantity *
                getSafeNonNegativeNumber(feed.magnesium)
            )
          return { feed, quantity, covered }
        })
        .filter((candidate) => candidate.quantity > 0.001)
        .sort((a, b) => b.covered - a.covered)

      const chosen = candidates[0]
      if (!chosen) break
      if (addComponent(chosen.feed, chosen.quantity) <= 0) break
    }
  }


  // ========================================
  // فرض ما بعد الحل (post-solve repair):
  // 1) سقف الدبس ≤5% من kg MS الفعلية قيد صلب لكل
  //    المراحل، لا من مرجع MS النظري وحده.
  // 2) تخفيف الجافات تلقائيًا بقش/دريس فقير/سيلاج ذرة
  //    منخفض PDI (من المكتبة كما هي، بلا قيم مخترعة)
  //    لرفع MS إلى ≥1.5% من الوزن وخفض فائض البروتين،
  //    مع إبقاء الطاقة/المعادن/NDF ضمن حدود التحقق.
  // كل خطوة تجريبية تُقبل فقط إن حسّنت درجة مركبة في
  // التحقق الكامل، فلا تُفرض مقايضة تفسد توازنًا قائمًا.
  // ========================================

  {
    const headCount = safeTargetCows.length
    // تقليم فائض البروتين لفردية خارج بداية الإدرار فقط:
    // بداية الإدرار تستهدف الإجمالي قبل التعبئة قصدًا
    const proteinTrimEligible =
      allLactatingCows &&
      headCount === 1 &&
      getSafeNonNegativeNumber(safeTargetCows[0]?.daysInMilk) >= 60
    // هامش أمان 0.5% فوق أرضية 1.5% حتى لا تستقر
    // الجافة عند 1.4999% بغرام واحد دون الحد (C15)
    const dryDmTargetKg =
      constraints.DRY_DM_MIN_FRACTION_OF_WEIGHT * 1.005 *
      safeTargetCows.reduce(
        (sum, cow) => sum + getSafeNonNegativeNumber(cow.weight),
        0
      )
    const repairScore = (
      result: ReturnType<typeof validateRation>
    ): number => {
      let score = 0
      // الدبس: عقوبة ثقيلة فوق السقف الصلب
      score +=
        6 *
        Math.max(
          0,
          result.molassesPercent - constraints.MOLASSES_MAX_PERCENT
        )
      // الطاقة/البروتين مقابل حدود حكم التحقق نفسها.
      // الفائض يُقاس مقابل الإجمالي قبل التعبئة لا الصافي:
      // بداية الإدرار تستهدف الإجمالي قصدًا، وعقوبة الفائض
      // مقابل الصافي كانت تفضّل التخفيف بالقش على لب البنجر
      const grossBalance =
        result.grossEnergyNeed > 0
          ? ((result.totalUFL - result.grossEnergyNeed) /
              result.grossEnergyNeed) *
            100
          : result.energyBalance
      score += 2.5 * Math.max(0, -5 - result.energyBalance)
      score += 1.5 * Math.max(0, grossBalance - 10)
      score += 3 * Math.max(0, grossBalance - 5)
      score += 0.15 * Math.abs(grossBalance)
      score += 2.5 * Math.max(0, -5 - result.proteinBalance)
      score += 4 * Math.max(0, result.proteinBalance - 15)
      // جودة بروتين للحلوب: فائض فوق +2% هدر آزوت/كلفة،
      // وعجز PDIN المحدِّد دون −5% يسقط حكم التوازن. ظهر
      // بعد اكتمال PDIN الخشنات f1–f5 (2026-12-21) إذ صارت
      // تغطية PDIN ≥90% ففعّلت قيد PDIN في التحقق
      if (proteinTrimEligible) {
        score += 1.0 * Math.max(0, result.proteinBalance - 2)
        if (result.pdinBalance !== null) {
          score += 2 * Math.max(0, -5 - result.pdinBalance)
        }
      }
      score += 0.02 * Math.abs(result.proteinBalance - 5)
      // المعادن ضمن −10..+30 وسقف Mg التركيزي
      for (const balance of [
        result.calciumBalance,
        result.phosphorusBalance,
        result.magnesiumBalance,
      ]) {
        score += 0.8 * Math.max(0, -10 - balance)
        score += 0.5 * Math.max(0, balance - 30)
      }
      score +=
        40 *
        Math.max(
          0,
          result.magnesiumPercent -
            constraints.MAGNESIUM_MAX_FRACTION_OF_DM * 100
        )
      // الألياف/الخشن/السعة
      score +=
        0.8 *
        Math.max(
          0,
          result.totalNDF -
            INRA_STANDARDS.FIBER.NDF_MAX_NON_LACTATING
        )
      score += 0.8 * Math.max(0, 45 - result.foragePercent)
      // أرضية NDF الكلي للحلوب 32.3% (هامش فوق حد التحقق
      // 32%): كسرها بعد تصحيح PDIE كان يترك عليقات بداية
      // الإدرار عند 29.6–31.4% بلا إصلاح
      if (allLactatingCows) {
        score += 4 * Math.max(0, 32.3 - result.totalNDF)
        // فائض فوسفور فوق هدف الجودة +15% (حكم التحقق
        // يسمح +30% لكن الفائض مكلف بيئيًا واقتصاديًا)
        score += 0.4 * Math.max(0, result.phosphorusBalance - 15)
        // لا إصلاح ألياف على حساب عجز إجمالي عميق: عجز
        // مقابل الاحتياج قبل التعبئة أعمق من −5% يُعاقب
        score += 2 * Math.max(0, -5 - grossBalance)
      }
      if (result.intakeCapacity > 0) {
        score +=
          4 *
          Math.max(
            0,
            result.totalDM / headCount -
              (result.intakeCapacity / headCount) * 1.1
          )
      }
      if (allDryCows) {
        // أرضية المادة المادية للجافات
        score +=
          40 * Math.max(0, (dryDmTargetKg - result.totalDM) / headCount)
      }
      score += 0.02 * (result.rationCost / headCount)
      if (result.isBalanced) score -= 1.5
      return score
    }

    let repairStarted = false
    const needsRepair = (
      result: ReturnType<typeof validateRation>
    ): boolean => {
      const hardViolation =
        result.molassesPercent >
          constraints.MOLASSES_MAX_PERCENT + 1e-9 ||
        (allLactatingCows &&
          (result.totalNDF < 32.3 - 1e-9 ||
            result.phosphorusBalance > 15 ||
            (proteinTrimEligible && result.proteinBalance > 2.0) ||
            (result.pdinBalance !== null &&
              result.pdinBalance < -5))) ||
        (allDryCows &&
          (result.totalDM < dryDmTargetKg - 1e-9 ||
            result.proteinBalance > 15 ||
            // MT-08C: DM والبروتين ضمن الحدود لكن Ca
            // ‏+39.7% من سيلاج غني + بريمكس ثابت؛ بلا
            // هذا المشغّل لا يبدأ الإصلاح أصلًا فيبقى
            // الحكم غير متوازنة رغم وجود بديل (سيلاج ذرة)
            result.calciumBalance > 30 ||
            result.phosphorusBalance > 30))
      if (hardViolation) repairStarted = true
      // بعد بدء إصلاح جافة لا نتوقف عند أول رضا للقيود
      // الصلبة إن بقيت الطاقة خارج ±5%: خطوة تخفيف أخيرة
      // تعيدها دون كسر DM/البروتين (far-off allotment)
      return (
        hardViolation ||
        (repairStarted &&
          allDryCows &&
          (result.energyBalance > 5 || result.energyBalance < -5))
      )
    }

    // مخففات من المكتبة: خشن فقير PDI (قش/دريس عشب/سيلاج
    // ذرة) أو مركّز منخفض PDI (لب بنجر) — لا دبس أبدًا،
    // ولا نسخة ثانية لعلف موجود بمفتاح أساسي آخر
    const diluentFeeds = selectableFeeds.filter((feed) => {
      if (isMolassesFeed(feed)) return false
      const pdi = getSafeNonNegativeNumber(feed.digestibleProtein)
      return feed.type === "forage" ? pdi <= 70 : pdi <= 60
    })
    // للحلوب: بدائل الإصلاح عالية الألياف (NDF ≥35%: خشن،
    // لب بنجر، نخالة) لرفع NDF الكلي باستبدال مركّز منخفض
    // الألياف (ذرة/صويا) دون كسر توازن الطاقة/البروتين —
    // الدرجة المركبة تحكم القبول خطوة بخطوة
    const repairInFeeds = allLactatingCows
      ? selectableFeeds.filter(
          (feed) =>
            !isMolassesFeed(feed) &&
            (getSafeNonNegativeNumber(feed.ndf) >= 35 ||
              // مصادر آزوت متحلل لإصلاح عجز PDIN المحدِّد
              getSafeNonNegativeNumber(feed.pdin) >= 150)
        )
      : diluentFeeds

    for (let guard = 0; guard < 240; guard += 1) {
      validation = validateRation(
        safeTargetCows,
        optimized,
        availableFeeds
      )
      if (!needsRepair(validation)) break
      const currentScore = repairScore(validation)
      const stepKg = (allDryCows ? 0.05 : 0.1) * headCount
      let best:
        | { components: RationComponent[]; score: number }
        | undefined

      const consider = (trial: RationComponent[]) => {
        const cleaned = trial.filter(
          (component) => component.quantity > 1e-9
        )
        if (cleaned.length === 0) return
        const trialValidation = validateRation(
          safeTargetCows,
          cleaned,
          availableFeeds
        )
        const score = repairScore(trialValidation)
        if (score < currentScore - 0.005 && (!best || score < best.score)) {
          best = { components: cleaned, score }
        }
      }

      const outComponents = optimized.filter((component) => {
        const feed = getIngredient(component.ingredientId)
        return (
          feed !== undefined &&
          (feed.type === "forage" || feed.type === "concentrate") &&
          component.quantity >= stepKg * 0.99
        )
      })

      for (const diluent of repairInFeeds) {
        if (getRemainingAvailability(diluent) < stepKg) continue
        const duplicateVersion = optimized.some((component) => {
          const existing = getIngredient(component.ingredientId)
          return (
            existing !== undefined &&
            existing.id !== diluent.id &&
            baseFeedKey(existing) === baseFeedKey(diluent)
          )
        })
        if (duplicateVersion) continue

        // إضافة مخفف فقط (رفع MS الجافات)
        if (allDryCows) {
          const trial = optimized.map((component) => ({ ...component }))
          const existing = trial.find(
            (component) => component.ingredientId === diluent.id
          )
          if (existing) existing.quantity += stepKg
          else trial.push({ ingredientId: diluent.id, quantity: stepKg })
          consider(trial)
        }

        // استبدال خطوة من مكوّن قائم بالمخفف
        for (const outComponent of outComponents) {
          if (outComponent.ingredientId === diluent.id) continue
          const trial = optimized.map((component) => ({ ...component }))
          const trialOut = trial.find(
            (component) =>
              component.ingredientId === outComponent.ingredientId
          )
          if (!trialOut) continue
          trialOut.quantity = Math.max(0, trialOut.quantity - stepKg)
          const existing = trial.find(
            (component) => component.ingredientId === diluent.id
          )
          if (existing) existing.quantity += stepKg
          else trial.push({ ingredientId: diluent.id, quantity: stepKg })
          consider(trial)
        }
      }

      // حركة مركبة للجافات (تشخيص X09 حمل241: DM ‏1.35%
      // وبروتين +15.0% بالضبط): إضافة تبن وحدها تكسر
      // سقف البروتين وتفقد مكافأة التوازن، واستبدال
      // سيلاج غني بالتبن وحده لا يرفع DM — optimum محلي
      // للجشع. استبدال خطوة خشن غني بخطوتين مخفف يرفع
      // DM ويخفض البروتين معًا فيعبر الوادي.
      if (allDryCows) {
        for (const diluent of diluentFeeds) {
          if (getRemainingAvailability(diluent) < stepKg * 2) continue
          const duplicateVersion = optimized.some((component) => {
            const existing = getIngredient(component.ingredientId)
            return (
              existing !== undefined &&
              existing.id !== diluent.id &&
              baseFeedKey(existing) === baseFeedKey(diluent)
            )
          })
          if (duplicateVersion) continue
          for (const outComponent of outComponents) {
            if (outComponent.ingredientId === diluent.id) continue
            const outFeed = getIngredient(outComponent.ingredientId)
            if (!outFeed || outFeed.type !== "forage") continue
            if (
              getSafeNonNegativeNumber(outFeed.digestibleProtein) <=
              getSafeNonNegativeNumber(diluent.digestibleProtein)
            ) {
              continue
            }
            const trial = optimized.map((component) => ({ ...component }))
            const trialOut = trial.find(
              (component) =>
                component.ingredientId === outComponent.ingredientId
            )
            if (!trialOut) continue
            trialOut.quantity = Math.max(0, trialOut.quantity - stepKg)
            const existing = trial.find(
              (component) => component.ingredientId === diluent.id
            )
            if (existing) existing.quantity += stepKg * 2
            else
              trial.push({
                ingredientId: diluent.id,
                quantity: stepKg * 2,
              })
            consider(trial)
          }
        }
      }

      // إزالة خطوة دبس/مكوّن فائض دون بديل إن حسّنت الدرجة
      for (const outComponent of outComponents) {
        const outFeed = getIngredient(outComponent.ingredientId)
        if (!outFeed) continue
        if (
          !isMolassesFeed(outFeed) &&
          !(allDryCows && validation.proteinBalance > 15) &&
          // تقليم خطوة مركّز عند فائض بروتين الحلوب
          !(proteinTrimEligible && validation.proteinBalance > 2.0)
        ) {
          continue
        }
        const trial = optimized.map((component) => ({ ...component }))
        const trialOut = trial.find(
          (component) =>
            component.ingredientId === outComponent.ingredientId
        )
        if (!trialOut) continue
        trialOut.quantity = Math.max(0, trialOut.quantity - stepKg)
        consider(trial)
      }

      if (!best) break
      optimized.splice(0, optimized.length, ...best.components)
    }
    validation = validateRation(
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
