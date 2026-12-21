import type { Cow, FeedIngredient, RationComponent } from "@/types"

import { INRA_STANDARDS } from "@/data/nutrition"

import { getSafeNonNegativeNumber, getSafeNumber, clampNumber } from "./numeric"
import { isCloseUpAnimal, isDryCowAnimal, isHeiferAnimal, getEffectiveDaysPregnant } from "./animal-classification"
import { getAggregateNeeds } from "./aggregate-needs"
import { calculateDryCowWaterNeeds, calculateWaterNeeds, getEstimatedMobilisation } from "./cow-needs"
import { analyzeGroupAllotment } from "./group-allotment"
import { analyzeSubstitution, calculateActualIntakeCapacity, calculateRationCost, dedupeFeeds } from "./ration-totals"
import type { RationValidationResult } from "./types"
import {
  getRumenStarchDegradability,
  isCottonseedFeed,
  isMolassesFeed,
  isPremixFeed,
  isSaltFeed,
} from "./feed-classification"
import { isLactatingCowAnimal } from "./animal-classification"
import { getEffectiveStarchCaps } from "./clinical-risk"

// ==========================================
// التحقق من توازن العليقة
// ==========================================

export function validateRation(
  targetCows: Cow[],
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): RationValidationResult {
  const warnings: string[] = []
  const dataQualityNotices: string[] = []
  const recommendations: string[] = []

  const safeTargetCows =
    Array.isArray(targetCows)
      ? targetCows.filter(Boolean)
      : []

  const safeComponents =
    Array.isArray(components)
      ? components.filter(Boolean)
      : []

  const safeFeedLibrary = dedupeFeeds(
    Array.isArray(feedLibrary)
      ? feedLibrary.filter(Boolean)
      : []
  )

  let totalDM = 0
  let totalUFL = 0
  let totalPDI = 0
  let totalNDFKg = 0
  let totalCalcium = 0
  let totalPhosphorus = 0
  let totalMagnesium = 0
  let totalSodium = 0
  let totalPotassium = 0
  // تغطية بيانات الكرش (PR #27): DM معروف لكل مؤشر
  let pdinKnownDm = 0
  let starchKnownDm = 0
  let rumenStarchKnownDm = 0
  let sugarsKnownDm = 0
  let etherKnownDm = 0
  let forageNdfKnownDm = 0
  let totalAsFedKg = 0
  let totalCrudeProteinKg = 0
  let forageDryMatter = 0
  // PDIN وCa_abs/P_abs: تُجمع فقط إن توفرت لكل مكوّن مستعمل،
  // وإلا null مع تصريح بأن الفحص ناقص (لا تخمين قيم)
  let totalPDIN = 0
  let forageNdfKg = 0
  let starchKg = 0
  let rumenDegradableStarchKg = 0
  let rumenStarchComplete = true
  let groundForageKg = 0
  let concentrateKg = 0
  let sugarsKg = 0
  let etherExtractKg = 0
  let starchComplete = true
  let sugarsComplete = true
  let etherExtractComplete = true
  let molassesKg = 0
  let cottonseedKg = 0
  let saltKg = 0
  let premixKg = 0
  let hasPremix = false
  // بوابة بيانات ناقصة: اسم العلف + العنصر الناقص،
  // تُجمع مرة لكل علف حتى لا تغرق التحذيرات بالتكرار
  const dcadMissingByFeed = new Map<string, string[]>()
  const starchMissingFeeds = new Map<string, string>()
  const rumenStarchMissingFeeds = new Map<string, string>()
  let totalCalciumAbsorbable = 0
  let totalPhosphorusAbsorbable = 0
  let absorbableComplete = true

  safeComponents.forEach(
    (component) => {
      const ingredient =
        safeFeedLibrary.find(
          (feed) =>
            feed.id ===
            component.ingredientId
        )

      if (!ingredient) {
        warnings.push(
          `⚠️ مكوّن غير موجود في مكتبة الأعلاف: ${component.ingredientId}`
        )

        return
      }

      const quantity =
        getSafeNonNegativeNumber(
          component.quantity
        )

      if (quantity <= 0) {
        return
      }

      const feedLabel = ingredient.nameAr || ingredient.name || ingredient.id
      const dcadMissing = (
        [
          ["sodium", "Na الصوديوم"],
          ["potassium", "K البوتاسيوم"],
          ["chloride", "Cl الكلور"],
          ["sulfur", "S الكبريت"],
        ] as const
      )
        .filter(
          ([key]) =>
            ingredient[key] === undefined ||
            !Number.isFinite(ingredient[key])
        )
        .map(([, label]) => label)
      if (dcadMissing.length > 0) {
        dcadMissingByFeed.set(feedLabel, dcadMissing)
      }
      if (
        (ingredient.type === "forage" || ingredient.type === "concentrate") &&
        (ingredient.starch === undefined || !Number.isFinite(ingredient.starch))
      ) {
        starchMissingFeeds.set(feedLabel, "starch النشا")
      }

      const ufl =
        getSafeNonNegativeNumber(
          ingredient.ufl
        )

      const digestibleProtein =
        getSafeNonNegativeNumber(
          ingredient.digestibleProtein
        )

      const ndfPercent =
        clampNumber(
          getSafeNonNegativeNumber(
            ingredient.ndf
          ),
          0,
          100
        )

      const calcium =
        getSafeNonNegativeNumber(
          ingredient.calcium
        )

      const phosphorus =
        getSafeNonNegativeNumber(
          ingredient.phosphorus
        )

      const magnesium =
        getSafeNonNegativeNumber(
          ingredient.magnesium
        )

      totalDM += quantity
      const dmFraction =
        clampNumber(getSafeNonNegativeNumber(ingredient.dryMatter), 1, 100) / 100
      totalAsFedKg += quantity / dmFraction
      totalCrudeProteinKg +=
        quantity *
        (clampNumber(getSafeNonNegativeNumber(ingredient.crudeProtein), 0, 100) / 100)

      totalUFL +=
        quantity *
        ufl

      totalPDI +=
        quantity *
        digestibleProtein

      totalNDFKg +=
        quantity *
        (
          ndfPercent /
          100
        )

      totalCalcium +=
        quantity *
        calcium

      totalPhosphorus +=
        quantity *
        phosphorus

      totalMagnesium +=
        quantity *
        magnesium

      // صوديوم فعلي (غ/كغ MS؛ ملح الطعام ~390 في المكتبة)
      totalSodium +=
        quantity *
        getSafeNonNegativeNumber(
          ingredient.sodium
        )
      totalPotassium +=
        quantity *
        getSafeNonNegativeNumber(ingredient.potassium)

      if (
        ingredient.pdin !== undefined &&
        Number.isFinite(ingredient.pdin)
      ) {
        totalPDIN +=
          quantity *
          getSafeNonNegativeNumber(ingredient.pdin)
        pdinKnownDm += quantity
      } else {
      }

      if (
        ingredient.calciumAbsorbable !== undefined &&
        Number.isFinite(ingredient.calciumAbsorbable) &&
        ingredient.phosphorusAbsorbable !== undefined &&
        Number.isFinite(ingredient.phosphorusAbsorbable)
      ) {
        totalCalciumAbsorbable +=
          quantity *
          getSafeNonNegativeNumber(
            ingredient.calciumAbsorbable
          )
        totalPhosphorusAbsorbable +=
          quantity *
          getSafeNonNegativeNumber(
            ingredient.phosphorusAbsorbable
          )
      } else {
        absorbableComplete = false
      }

      if (
        ingredient.type ===
        "forage"
      ) {
        forageDryMatter +=
          quantity
        if (
          ingredient.ndf !== undefined &&
          Number.isFinite(ingredient.ndf)
        ) {
          forageNdfKnownDm += quantity
        }
        forageNdfKg += quantity * (ndfPercent / 100)
        if (ingredient.forageForm === "ground") {
          groundForageKg += quantity
        }
      }
      if (ingredient.type === "concentrate") {
        concentrateKg += quantity
      }

      const nutrientKg = (percent: number | undefined) =>
        percent !== undefined && Number.isFinite(percent)
          ? quantity *
            (clampNumber(
              getSafeNonNegativeNumber(percent),
              0,
              100
            ) /
              100)
          : null
      const starchPart = nutrientKg(ingredient.starch)
      if (starchPart === null) {
        starchComplete = false
        rumenStarchComplete = false
      } else {
        starchKnownDm += quantity
        starchKg += starchPart
        // نشا متحلل كرشيًا: يحتاج معامل تحلل الحبة؛
        // نشا صفري لا يحتاج معاملًا
        const degradability =
          getRumenStarchDegradability(ingredient)
        if (starchPart > 0 && degradability === null) {
          rumenStarchComplete = false
          // التحذير الصريح لمصادر النشا المؤثرة (≥10% MS)؛
          // صويا/لب بنجر منخفضا النشا لا يغرقان القائمة
          if ((ingredient.starch ?? 0) >= 10) rumenStarchMissingFeeds.set(
            ingredient.nameAr || ingredient.name || ingredient.id,
            "معامل تحلل النشا كرشيًا"
          )
        } else {
          rumenStarchKnownDm += quantity
          rumenDegradableStarchKg +=
            starchPart * (degradability ?? 0)
        }
      }
      const sugarsPart = nutrientKg(ingredient.sugars)
      if (sugarsPart === null) sugarsComplete = false
      else {
        sugarsKnownDm += quantity
        sugarsKg += sugarsPart
      }
      const etherPart = nutrientKg(ingredient.etherExtract)
      if (etherPart === null) etherExtractComplete = false
      else {
        etherKnownDm += quantity
        etherExtractKg += etherPart
      }

      if (isMolassesFeed(ingredient)) molassesKg += quantity
      if (isCottonseedFeed(ingredient)) cottonseedKg += quantity
      if (isSaltFeed(ingredient)) saltKg += quantity
      if (isPremixFeed(ingredient)) {
        hasPremix = true
        premixKg += quantity
      }
    }
  )

  const percentOfDm = (kg: number) =>
    totalDM > 0 ? (kg / totalDM) * 100 : 0
  const starchPercent = starchComplete
    ? percentOfDm(starchKg)
    : null
  const rumenDegradableStarchPercent = rumenStarchComplete
    ? percentOfDm(rumenDegradableStarchKg)
    : null
  const groundForagePercent = percentOfDm(groundForageKg)
  const concentratePercent = percentOfDm(concentrateKg)
  const sugarsPercent = sugarsComplete
    ? percentOfDm(sugarsKg)
    : null
  const etherExtractPercent = etherExtractComplete
    ? percentOfDm(etherExtractKg)
    : null
  const forageNdfPercent = percentOfDm(forageNdfKg)
  // تغطية DM لكل مؤشر كرش وحدود دنيا معروفة (PR #27):
  // الناقص لا يُعامل صفرًا؛ المعروف حد أدنى مصرّح به
  const coverageOf = (knownDm: number) =>
    totalDM > 0 ? Math.min(100, (knownDm / totalDM) * 100) : 0
  const rumenCoverage = {
    pdinPercent: coverageOf(pdinKnownDm),
    starchPercent: coverageOf(starchKnownDm),
    rumenDegradableStarchPercent: coverageOf(rumenStarchKnownDm),
    sugarsPercent: coverageOf(sugarsKnownDm),
    etherExtractPercent: coverageOf(etherKnownDm),
    forageNdfPercent: coverageOf(forageNdfKnownDm),
  }
  const rumenLowerBounds = {
    pdinGrams: totalPDIN,
    starchPercent: percentOfDm(starchKg),
    rumenDegradableStarchPercent: percentOfDm(
      rumenDegradableStarchKg
    ),
    sugarsPercent: percentOfDm(sugarsKg),
    etherExtractPercent: percentOfDm(etherExtractKg),
  }
  const potassiumPercent =
    totalDM > 0 ? totalPotassium / (totalDM * 10) : 0
  const molassesPercent = percentOfDm(molassesKg)
  const cottonseedPercent = percentOfDm(cottonseedKg)
  const saltPercent = percentOfDm(saltKg)

  const foragePercent =
    totalDM > 0
      ? (
          forageDryMatter /
          totalDM
        ) *
        100
      : 0

  const ndfPercent =
    totalDM > 0
      ? (
          totalNDFKg /
          totalDM
        ) *
        100
      : 0

  const energyDensity =
    totalDM > 0
      ? totalUFL /
        totalDM
      : 0

  const proteinDensity =
    totalDM > 0
      ? totalPDI /
        totalDM
      : 0

  // العلف الخشن الأساسي لتصحيح E (منهجية TD): أكبر خشن كمية
  const substitutionAnalysis = analyzeSubstitution(
    safeComponents,
    safeFeedLibrary
  )
  const primaryForage = substitutionAnalysis.primaryForage

  const {
    energy: energyNeeds,
    protein: proteinNeeds,
    minerals: mineralNeeds,
    mineralsAbsorbable: absorbableMineralNeeds,
    // سعة الإشغال UEL (INRA) — لا سعة الكغ NRC:
    // سعة الكغ الفعلية بنموذج الاستبدال أدناه
    intakeCapacityUEL:
      theoreticalIntakeCapacityUEL,
  } = getAggregateNeeds(
    safeTargetCows,
    // نسبة PDI/UFL العليقة لمؤشر Ind_PDI في CI (INRA 2018)
    totalUFL > 0
      ? totalPDI / totalUFL
      : undefined,
    primaryForage
      ? {
          forageFillValue:
            primaryForage.fillValue !== undefined &&
            Number.isFinite(primaryForage.fillValue)
              ? primaryForage.fillValue
              : substitutionAnalysis.forageFillValue,
          forageUfl: primaryForage.ufl,
        }
      // لا خشن أساسي: E=0 صراحة، لا التقدير المرجعي للعرض
      : {}
  )

  const {
    actualCapacityKg:
      actualIntakeCapacity,
    dietFillValue,
    forageCapacityKg,
    substitutionRate,
  } = calculateActualIntakeCapacity(
    theoreticalIntakeCapacityUEL,
    safeComponents,
    safeFeedLibrary
  )

  // ========================================
  // تحليل إدارة المجموعة Allotement
  // ========================================

  const allotmentAnalysis =
    analyzeGroupAllotment(
      safeTargetCows
    )

  /*
   * نعرض تحذيرات Allotement فقط
   * عند تحليل مجموعة حقيقية.
   * الحيوان الفردي لا يحتاج تنبيه
   * بخصوص تجانس المجموعة.
   */
  if (
    safeTargetCows.length > 1
  ) {
    warnings.push(
      ...allotmentAnalysis.warnings
    )

    recommendations.push(
      ...allotmentAnalysis
        .recommendations
    )
  }

  const closeUpAnimals =
    safeTargetCows.filter(
      isCloseUpAnimal
    )

  const nonCloseUpAnimals =
    safeTargetCows.filter(
      (cow) =>
        !isCloseUpAnimal(cow)
    )

  const hasMixedCloseUpGroup =
    closeUpAnimals.length > 0 &&
    nonCloseUpAnimals.length > 0

  if (
    safeTargetCows.length > 1 &&
    hasMixedCloseUpGroup
  ) {
    warnings.push(
      "⚠️ المجموعة تجمع حيوانات في مرحلة التحضير للولادة مع حيوانات خارج المرحلة الانتقالية"
    )

    recommendations.push(
      "خصص مجموعة تحضير للولادة / Préparation au vêlage للأبقار الجافة المتأخرة والعجلات العشار في آخر 30 يومًا"
    )
  }

  // ========================================
  // التحقق من بيانات الهدف والعليقة
  // ========================================

  if (
    safeTargetCows.length === 0
  ) {
    warnings.push(
      "⚠️ لم يتم اختيار أي حيوان أو مجموعة"
    )

    recommendations.push(
      "اختر حيوانًا أو مجموعة قبل تحليل العليقة"
    )
  }

  if (totalDM <= 0) {
    warnings.push(
      "⚠️ العليقة فارغة أو جميع الكميات تساوي صفرًا"
    )

    recommendations.push(
      "أضف مكونات بكميات مادة جافة أكبر من صفر"
    )
  }

  // ========================================
  // فحص سعة الاستهلاك
  // ========================================

  if (
    totalDM > 0 &&
    actualIntakeCapacity > 0
  ) {
    if (
      totalDM >
      actualIntakeCapacity *
        1.1
    ) {
      const excessPercent =
        (
          (
            totalDM -
            actualIntakeCapacity
          ) /
          actualIntakeCapacity
        ) *
        100

      warnings.push(
        `⚠️ العليقة تتجاوز سعة الاستهلاك بنسبة ${excessPercent.toFixed(
          1
        )}% (${totalDM.toFixed(
          1
        )} مقابل ${actualIntakeCapacity.toFixed(
          1
        )} كغ MS)`
      )

      recommendations.push(
        "قلل الأعلاف مرتفعة الإشغال أو ارفع الكثافة الغذائية تدريجيًا"
      )
    } else if (
      // للجافة/العجلة السعة حد أقصى لا هدف استهلاك:
      // عليقة تحضير مقيدة الطاقة تكتمل دون ملء السعة،
      // فلا تحذير «غير مستغلة» ما دامت الاحتياجات تُحكم
      // بتوازنات الطاقة/البروتين/المعادن نفسها
      safeTargetCows.some(isLactatingCowAnimal) &&
      totalDM <
      actualIntakeCapacity *
        0.85
    ) {
      const unusedCapacity =
        actualIntakeCapacity -
        totalDM

      warnings.push(
        `⚠️ سعة استهلاك غير مستغلة: ${unusedCapacity.toFixed(
          1
        )} كغ MS تقريبًا`
      )

      recommendations.push(
        "راجع كميات العليقة لاستغلال سعة الاستهلاك دون تجاوز الاحتياجات"
      )
    }
  }

  if (
    dietFillValue > 1.15
  ) {
    warnings.push(
      `⚠️ قيمة إشغال العليقة مرتفعة: ${dietFillValue.toFixed(
        2
      )} UEL/kg MS`
    )

    recommendations.push(
      "قلل الأعلاف منخفضة الهضم أو استبدل جزءًا منها بعلف أفضل جودة"
    )
  }

  if (
    totalDM > 0 &&
    dietFillValue < 0.65
  ) {
    warnings.push(
      `⚠️ قيمة إشغال العليقة منخفضة جدًا: ${dietFillValue.toFixed(
        2
      )} UEL/kg MS`
    )

    recommendations.push(
      "تحقق من نسبة المركزات وحافظ على كمية كافية من الأعلاف الخشنة"
    )
  }

  // ========================================
  // توازن الطاقة
  // ========================================

  const energyBalance =
    energyNeeds.total > 0
      ? (
          (
            totalUFL -
            energyNeeds.total
          ) /
          energyNeeds.total
        ) *
        100
      : 0

  // تعبئة تقديرية بداية الإدرار (ΔBW غائب، DIM≤60):
  // الاحتياج قبل خصمها هو الهدف الغذائي، والتعبئة الفعلية
  // عجز متبقٍّ بعد العليقة. فائض فوق الصافي حتى الإجمالي
  // ليس فائضًا بل تقليص للتعبئة، والعجز الحقيقي ما نزل
  // دون الصافي (عجز متبقٍّ فوق أقصى تعبئة مسموحة).
  const maxMobilisationUfl = safeTargetCows.reduce(
    (sum, cow) => sum + getEstimatedMobilisation(cow),
    0
  )
  // ائتمان فقد وزن صريح ΔBW<0 يدخل الإجمالي قبل الخصم
  // بنفس معيار التعبئة التقديرية: الصافي خصم 1.45 UFL/كغ
  // فقد، فالإجمالي = الصافي + الائتمان، والعجز المتبقي
  // مقابل الإجمالي قابل للمقارنة بين ريم/شيماء (صريح)
  // وسارة/بثينة/Amal (تلقائي) دون حكمين متناقضين.
  const explicitWeightLossCreditUfl = safeTargetCows.reduce(
    (sum, cow) => {
      const weightChange = getSafeNumber(
        cow.dailyWeightChangeKg,
        Number.NaN
      )
      if (!Number.isFinite(weightChange) || weightChange >= 0) {
        return sum
      }
      const clamped = clampNumber(
        weightChange,
        -INRA_STANDARDS.WEIGHT_CHANGE.MAX_ABS_KG_PER_DAY,
        INRA_STANDARDS.WEIGHT_CHANGE.MAX_ABS_KG_PER_DAY
      )
      return (
        sum +
        -clamped *
          INRA_STANDARDS.WEIGHT_CHANGE.LOSS_CREDIT_UFL_PER_KG
      )
    },
    0
  )
  const grossEnergyNeed =
    energyNeeds.total +
    maxMobilisationUfl +
    explicitWeightLossCreditUfl
  const residualMobilisationUflPerHead =
    (maxMobilisationUfl > 0 ||
      explicitWeightLossCreditUfl > 0) &&
    safeTargetCows.length > 0
      ? Math.max(0, grossEnergyNeed - totalUFL) /
        safeTargetCows.length
      : 0
  // توازن مقابل الإجمالي قبل التعبئة: رقم العرض عند وجود
  // تعبئة (عجز متبقٍّ كنسبة من الإجمالي)، لا مقابل الصافي
  const energyBalanceVsGrossPercent =
    grossEnergyNeed > 0
      ? ((totalUFL - grossEnergyNeed) / grossEnergyNeed) * 100
      : 0
  // عجز طاقة حرج في العليقة (PR #28، MT-05A): التعبئة
  // التقديرية المبكرة (Sara/Amal) تُحكم مقابل الإجمالي
  // قبل الخصم كما كانت، أما ΔBW السالب الصريح فهو هدف
  // فيزيولوجي مخطط اختاره المستخدم: إن غطّت العليقة
  // الهدف الصافي بعد الائتمان (ضمن −5%) فليست «عجزًا
  // حرجًا في العليقة» مهما بلغ الائتمان، ويُعالج أثره
  // بتنبيه سريري منفصل أدناه. يبقى حرجًا إن نزلت العليقة
  // دون الصافي نفسه بأكثر من 5% (C02/Reem: عجز فوق
  // الائتمان المخطط)، أو بلا أي خصم (إجمالي = صافي).
  // ΔBW صريح داخل أول 60 يومًا (C02/Reem) ليس «مخططًا»
  // بل تعبئة بداية إدرار بمسمى آخر، فيبقى بمعيار
  // الإجمالي؛ الاستثناء لما بعدها فقط (MT-05A DIM120).
  const explicitEarlyWeightLoss = safeTargetCows.some((cow) => {
    const weightChange = getSafeNumber(
      cow.dailyWeightChangeKg,
      Number.NaN
    )
    return (
      Number.isFinite(weightChange) &&
      weightChange < 0 &&
      isLactatingCowAnimal(cow) &&
      getSafeNonNegativeNumber(cow.daysInMilk) <= 60
    )
  })
  const criticalEnergyDeficit =
    totalDM > 0 &&
    grossEnergyNeed > 0 &&
    (((maxMobilisationUfl > 0 || explicitEarlyWeightLoss) &&
      (residualMobilisationUflPerHead >
        INRA_STANDARDS.MOBILISATION
          .CRITICAL_DEFICIT_UFL_PER_HEAD ||
        energyBalanceVsGrossPercent <
          INRA_STANDARDS.MOBILISATION
            .CRITICAL_DEFICIT_VS_GROSS_PERCENT)) ||
      energyBalance < -5)
  if (criticalEnergyDeficit) {
    const deficitVsGrossPerHead =
      safeTargetCows.length > 0
        ? Math.max(0, grossEnergyNeed - totalUFL) /
          safeTargetCows.length
        : 0
    warnings.push(
      `🟡 عجز طاقة حرج: عجز متبقٍّ ${deficitVsGrossPerHead.toFixed(2)} UFL/رأس/يوم مقابل الإجمالي قبل الخصم (${energyBalanceVsGrossPercent.toFixed(1)}% من ${grossEnergyNeed.toFixed(2)} UFL) — أفضل ممكن ضمن السعة لا توازن كامل؛ املأ سعة الاستهلاك الآمنة أكثر أو كثّف الطاقة ضمن حدود النشا/NDF`
    )
    recommendations.push(
      "راقب BCS والكيتونات: عجز متبقٍّ بهذا الحجم يرفع خطر الكيتوزية وتدهن الكبد"
    )
  }

  if (
    energyNeeds.total > 0 &&
    energyBalance < -5
  ) {
    warnings.push(
      `⚠️ نقص في الطاقة ${Math.abs(
        energyBalance
      ).toFixed(
        1
      )}% (${totalUFL.toFixed(
        1
      )} مقابل ${energyNeeds.total.toFixed(
        1
      )} UFL)`
    )

    recommendations.push(
      "زد مصادر الطاقة تدريجيًا مع الحفاظ على مستوى الألياف"
    )
  } else if (
    energyNeeds.total > 0 &&
    energyBalance > 10 &&
    // فوق الصافي لكن دون الإجمالي قبل التعبئة: تقليص
    // تعبئة لا فائض (Amal-D21: ‏+20% فوق الصافي وعجز
    // متبقٍّ 1.8 UFL فقط)
    totalUFL > grossEnergyNeed * 1.1
  ) {
    warnings.push(
      `⚠️ فائض في الطاقة ${energyBalance.toFixed(
        1
      )}%`
    )

    recommendations.push(
      "قلل مصادر الطاقة الزائدة أو أعد توزيع مكونات العليقة"
    )
  }

  // تنبيه أصفر بداية الإدرار: عجز طاقة أعمق من −3% داخل
  // أول 60 يومًا يبقى داخل هامش الحكم ±5% فلا يغيّر
  // isBalanced، لكنه عمليًا يعني حليبًا مفقودًا أو خسارة
  // احتياطي إضافية في مرحلة نزلت فيها الحالة أصلًا، فيُصرَّح
  // به مع معادله التقريبي بكغ حليب/رأس/يوم (عجز UFL/رأس ÷
  // UFL كغ الحليب من مكوّن الإنتاج في الاحتياج).
  const earlyLactationCows = safeTargetCows.filter(
    (cow) =>
      isLactatingCowAnimal(cow) &&
      getSafeNonNegativeNumber(cow.daysInMilk) <= 60 &&
      getSafeNonNegativeNumber(cow.dailyMilkProduction) > 0
  )
  if (
    energyNeeds.total > 0 &&
    energyBalance < -3 &&
    earlyLactationCows.length > 0 &&
    safeTargetCows.length > 0
  ) {
    const deficitUflPerHead =
      (energyNeeds.total - totalUFL) / safeTargetCows.length
    const totalMilkKg = safeTargetCows.reduce(
      (sum, cow) =>
        sum + getSafeNonNegativeNumber(cow.dailyMilkProduction),
      0
    )
    const uflPerKgMilk =
      totalMilkKg > 0 && energyNeeds.production > 0
        ? energyNeeds.production / totalMilkKg
        : 0
    const milkEquivalentKg =
      uflPerKgMilk > 0
        ? deficitUflPerHead / uflPerKgMilk
        : 0
    warnings.push(
      `🟡 عجز طاقة في بداية الإدرار (≤60 يومًا): ${Math.abs(
        energyBalance
      ).toFixed(1)}% (${deficitUflPerHead.toFixed(
        2
      )} UFL/رأس/يوم ≈ ${milkEquivalentKg.toFixed(
        1
      )} كغ حليب/يوم أو خسارة احتياطي إضافية) — داخل هامش الحكم ±5% لكنه يستحق المتابعة في هذه المرحلة`
    )
    recommendations.push(
      "كثّف مصادر الطاقة (ذرة/دهن محمي ضمن الحدود) أو راقب نزول حالة الجسم في بداية الإدرار"
    )
  }

  // عتبات FPR موحدة حسب المرجع (PR #27): طبيعي
  // 1.20–1.40، أصفر >1.40–1.50 أول 100 يوم (وترقية
  // 1.33–1.40 لمراقبة صفراء إن اجتمعت مع هبوط BCS
  // >0.5، وترقية >1.40–1.50 لأحمر مع هبوط BCS >0.5
  // حفظًا للرتابة: لا حالة أعلى FPR وأكبر هبوط أخفّ)،
  // أحمر >1.50 مع فحص BHB. هبوط BCS وحده
  // يبقى تنبيهًا أول 60 يومًا كما كان.
  for (const cow of safeTargetCows) {
    if (!isLactatingCowAnimal(cow)) continue
    const dim = getSafeNonNegativeNumber(cow.daysInMilk)
    const label = cow.name || cow.earTag || "بقرة"
    const tb = getSafeNonNegativeNumber(cow.milkFat)
    const tp = getSafeNonNegativeNumber(cow.milkProtein)
    const calvingBcs = getSafeNumber(
      cow.calvingBodyConditionScore,
      Number.NaN
    )
    const currentBcs = getSafeNumber(cow.bodyConditionScore, Number.NaN)
    const bcsDrop =
      Number.isFinite(calvingBcs) && Number.isFinite(currentBcs)
        ? calvingBcs - currentBcs
        : 0
    if (
      tb > 0 &&
      tp > 0 &&
      dim <= INRA_STANDARDS.MOBILISATION.KETOSIS_FPR_WINDOW_DAYS
    ) {
      const ratio = tb / tp
      const high = INRA_STANDARDS.MOBILISATION.KETOSIS_TB_TP_HIGH
      const watch = INRA_STANDARDS.MOBILISATION.KETOSIS_TB_TP_RATIO
      const earlyMin =
        INRA_STANDARDS.MOBILISATION.KETOSIS_TB_TP_EARLY_MIN
      // حد 1.400 شامل في الطبيعي (1.20–1.40): ‏4.2/3.0
      // في الفاصلة العائمة 1.4000000000000001 فكانت FPR-B
      // صفراء بينما X06 بقيم أخرى عند 1.40 صامتة؛ تسامح
      // 1e-9 يوحّد الحد دون تحريك العتبة سريريًا.
      const EPS = 1e-9
      if (ratio > high + EPS) {
        warnings.push(
          `🔴 خطر كيتوزية مرتفع (${label}): TB/TP = ${ratio.toFixed(2)} فوق ${high.toFixed(2)} في أول 100 يوم — افحص BHB بالدم فورًا وراجع طاقة بداية الإدرار`
        )
        recommendations.push(
          "فحص BHB بالدم اليوم، وكثافة طاقة أعلى ضمن حدود الألياف، ومراقبة ابتلاع/BCS يوميًا"
        )
      } else if (
        ratio > watch + EPS &&
        bcsDrop > INRA_STANDARDS.MOBILISATION.BCS_DROP_WARN
      ) {
        warnings.push(
          `🔴 خطر كيتوزية مرتفع مرقّى (${label}): TB/TP = ${ratio.toFixed(2)} في مجال ${watch.toFixed(2)}–${high.toFixed(2)} مع هبوط BCS ‏${bcsDrop.toFixed(2)} نقطة (>0.5) في أول 100 يوم — افحص BHB بالدم فورًا وراجع طاقة بداية الإدرار`
        )
        recommendations.push(
          "فحص BHB بالدم اليوم، وكثافة طاقة أعلى ضمن حدود الألياف، ومراقبة ابتلاع/BCS يوميًا"
        )
      } else if (ratio > watch + EPS) {
        warnings.push(
          `🟡 مراقبة كيتوزية (${label}): TB/TP = ${ratio.toFixed(2)} في مجال ${watch.toFixed(2)}–${high.toFixed(2)} في أول 100 يوم (الطبيعي 1.20–1.40)`
        )
        recommendations.push(
          "راقب BHB وBCS والابتلاع أسبوعيًا، وكثّف طاقة بداية الإدرار ضمن حدود الألياف إن استمر الارتفاع"
        )
      } else if (
        ratio >= earlyMin &&
        bcsDrop > INRA_STANDARDS.MOBILISATION.BCS_DROP_WARN
      ) {
        warnings.push(
          `🟡 مراقبة كيتوزية مرقّاة (${label}): TB/TP = ${ratio.toFixed(2)} مع هبوط BCS ‏${bcsDrop.toFixed(2)} نقطة (>0.5) في أول 100 يوم`
        )
        recommendations.push(
          "افحص BHB وراقب BCS والابتلاع أسبوعيًا رغم بقاء النسبة داخل الطبيعي"
        )
      }
    }
    if (
      dim <= INRA_STANDARDS.MOBILISATION.EARLY_LACTATION_DAYS &&
      bcsDrop > INRA_STANDARDS.MOBILISATION.BCS_DROP_WARN
    ) {
      const strong =
        bcsDrop >= INRA_STANDARDS.MOBILISATION.KETOSIS_BCS_DROP
      warnings.push(
        strong
          ? `🔴 هبوط حالة جسم سريع (${label}): من ${calvingBcs.toFixed(2)} عند الولادة إلى ${currentBcs.toFixed(2)} (−${bcsDrop.toFixed(2)} نقطة) خلال أول 60 يومًا — عند/فوق 0.75، وتيرة تعبئة خطرة مرتبطة بفرط الكيتونيات`
          : `🟡 فقدان حالة جسم (${label}): من ${calvingBcs.toFixed(2)} عند الولادة إلى ${currentBcs.toFixed(2)} (−${bcsDrop.toFixed(2)} نقطة) خلال أول 60 يومًا — فوق 0.5، راقب الكيتونات والابتلاع`
      )
      recommendations.push(
        "قلّل تعبئة الاحتياطي برفع سحب الطاقة من العليقة وراقب BCS وBHB أسبوعيًا"
      )
    }
  }

  // تنبيه فيزيولوجي منفصل عن حكم العليقة (MT-05A):
  // ΔBW سالب صريح = فقدان مخطط؛ عند BCS مرتفع ملاحظة
  // فقط، وعند BCS متدنٍّ بعد بداية الإدرار تعبئة مستمرة
  // تستحق أصفر ولو غطّت العليقة الهدف الصافي تمامًا.
  for (const cow of safeTargetCows) {
    const weightChange = getSafeNumber(
      cow.dailyWeightChangeKg,
      Number.NaN
    )
    if (!Number.isFinite(weightChange) || weightChange >= 0) {
      continue
    }
    const label = cow.name || cow.earTag || "بقرة"
    const bcs = getSafeNumber(cow.bodyConditionScore, Number.NaN)
    const dim = getSafeNonNegativeNumber(cow.daysInMilk)
    if (Number.isFinite(bcs) && bcs >= 3.5) {
      warnings.push(
        `ℹ️ فقدان وزن مخطط (${label}): ΔBW ‏${weightChange.toFixed(2)} كغ/يوم عند BCS ‏${bcs.toFixed(2)} — العليقة تُحكم على الهدف الصافي بعد الائتمان، راقب وتيرة النزول`
      )
    } else if (
      Number.isFinite(bcs) &&
      bcs <= 2.75 &&
      dim > 90 &&
      isLactatingCowAnimal(cow)
    ) {
      warnings.push(
        `🟡 تعبئة مستمرة عند BCS متدنٍ (${label}): ΔBW ‏${weightChange.toFixed(2)} كغ/يوم عند BCS ‏${bcs.toFixed(2)} وDIM ‏${Math.round(dim)} — فقدان احتياطي بعد بداية الإدرار رغم تغطية الهدف الصافي، راجع كثافة الطاقة والخصوبة`
      )
      recommendations.push(
        "أوقف فقدان الوزن عند BCS متدنٍّ برفع كثافة طاقة العليقة أو خفض هدف الإنتاج"
      )
    }
  }

  // تنبيهات سريرية/إدارية (Rana-X4) — عتباتها في
  // INRA_STANDARDS.CLINICAL_ALERTS، وكلها تحذيرات لا
  // تغيّر isBalanced: انقلاب TB/TP (SARA)، تأخر تجفيف
  // الحامل الحلوب، استعادة BCS قبل التجفيف، إجهاد حراري
  {
    const clinical = INRA_STANDARDS.CLINICAL_ALERTS
    for (const cow of safeTargetCows) {
      const label = cow.name || cow.earTag || "بقرة"
      const lactating = isLactatingCowAnimal(cow)
      const milk = getSafeNonNegativeNumber(cow.dailyMilkProduction)
      const daysPregnant = getEffectiveDaysPregnant(cow)
      const tb = getSafeNonNegativeNumber(cow.milkFat)
      const tp = getSafeNonNegativeNumber(cow.milkProtein)

      if (lactating && milk > 0 && tb > 0 && tp > 0) {
        const ratio = tb / tp
        if (ratio < clinical.SARA_TB_TP_YELLOW) {
          const strong =
            ratio < clinical.SARA_TB_TP_STRONG ||
            tb < clinical.SARA_TB_MIN_PERCENT
          warnings.push(
            strong
              ? `🔴 انقلاب دهن/بروتين واضح (${label}): TB/TP = ${ratio.toFixed(2)} (TB ${tb.toFixed(1)}%) — اشتباه حماض كرش تحت سريري SARA/هبوط دهن حليب`
              : `🟡 انقلاب دهن/بروتين (${label}): TB/TP = ${ratio.toFixed(2)} تحت 1.00 — اشتباه حماض كرش تحت سريري أو خلل ألياف فعّالة/نشا سريع التخمّر`
          )
          recommendations.push(
            "راجع نسبة الشعير/القمح (نشا سريع) لصالح ذرة مجروشة/لب بنجر، وتجانس TMR وطول ألياف الخشن، وأضف منظّم حموضة (بيكربونات صوديوم ~100–150غ/رأس)"
          )
        }
      }

      if (
        lactating &&
        milk > 0 &&
        daysPregnant !== undefined &&
        daysPregnant >= clinical.DRY_OFF_WINDOW_PREGNANT_DAYS
      ) {
        const remaining = Math.max(
          0,
          INRA_STANDARDS.GESTATION.LENGTH_DAYS - daysPregnant
        )
        if (daysPregnant >= clinical.DRY_OFF_LATE_PREGNANT_DAYS) {
          warnings.push(
            `🔴 تجفيف متأخر (${label}): حامل ${Math.round(daysPregnant)} يومًا وما زالت تحلب ${milk.toFixed(1)} كغ (متبقٍّ ~${Math.round(remaining)} يومًا للولادة) — يضر بتجدّد نسيج الضرع وإنتاج الموسم القادم${cow.lactationNumber <= 1 ? "، وأشد أهمية على البكيرة في موسمها الأول" : ""}`
          )
          recommendations.push(
            "جفّف الآن ولا تمدّد الإدرار: فترة جفاف كافية شرط لضرع ولبأ الموسم القادم"
          )
        } else {
          warnings.push(
            `🟡 نافذة تجفيف (${label}): حامل ${Math.round(daysPregnant)} يومًا وتحلب ${milk.toFixed(1)} كغ (متبقٍّ ~${Math.round(remaining)} يومًا للولادة) — خطّط للتجفيف الآن`
          )
          recommendations.push(
            "حدّد تاريخ التجفيف وخفّض الإدرار تدريجيًا قبل موعده"
          )
        }
      }

      // مدة تجفيف مثلى 40–60 يومًا (مرجع فيزيولوجيا 2026):
      // جافة أصلًا ومتبقٍّ للولادة <40 = تجفيف قصير،
      // ومتبقٍّ >70 وهي جافة = تجفيف طويل؛ كلاهما يخفض
      // إنتاج الموسم التالي. الاستنتاج من أيام الحمل عند
      // غياب تاريخ تجفيف صريح في بيانات البقرة.
      if (
        isDryCowAnimal(cow) &&
        daysPregnant !== undefined &&
        daysPregnant > 0
      ) {
        const remainingDry =
          INRA_STANDARDS.GESTATION.LENGTH_DAYS - daysPregnant
        if (
          remainingDry >= 0 &&
          remainingDry < clinical.DRY_PERIOD_MIN_DAYS
        ) {
          warnings.push(
            `🟡 تجفيف قصير (${label}): متبقٍّ ~${Math.round(remainingDry)} يومًا للولادة وهي جافة — دون مدى 40–60 يومًا الأمثل، خطر انخفاض إنتاج الموسم القادم ولبأ أضعف`
          )
          recommendations.push(
            "راقب الضرع واللبأ عند الولادة، وخطّط تجفيف الموسم القادم قبل الولادة بـ40–60 يومًا"
          )
        } else if (remainingDry > clinical.DRY_PERIOD_LONG_DAYS) {
          warnings.push(
            `🟡 تجفيف طويل (${label}): متبقٍّ ~${Math.round(remainingDry)} يومًا للولادة وهي جافة أصلًا — فوق 70 يومًا، خطر سمنة وانخفاض إنتاج الموسم القادم`
          )
          recommendations.push(
            "عليقة جفاف مخففة مضبوطة الطاقة بلا تسمين، ومراقبة BCS حتى الولادة؛ لا تنحيف قسري في الجفاف"
          )
        }
      }

      // قصّ ΔBW جافة بالغة آخر شهر (PR #27، X14)
      if (
        isDryCowAnimal(cow) &&
        !isHeiferAnimal(cow) &&
        daysPregnant !== undefined &&
        daysPregnant >= INRA_STANDARDS.GESTATION.LENGTH_DAYS - 30
      ) {
        const rawGain = getSafeNumber(
          cow.dailyWeightChangeKg,
          Number.NaN
        )
        if (Number.isFinite(rawGain) && rawGain > 0.25) {
          warnings.push(
            `🟡 زيادة وزن عالية آخر شهر جفاف (${label}): ΔBW مدخل +${rawGain.toFixed(2)} كغ/يوم عند حمل ${Math.round(daysPregnant)} يومًا — قُصّ حسابيًا عند +0.25 كغ/يوم؛ لا دفعة وزن في آخر 30 يومًا، ركّز على كثافة متوازنة ومراقبة ولادة`
          )
          recommendations.push(
            "لا تستهدف كسب وزن سريعًا في آخر شهر؛ استرجاع الحالة مبكرًا في الموسم القادم أأمن"
          )
        }
      }

      const bcs = getSafeNumber(cow.bodyConditionScore, Number.NaN)
      const weightChange = getSafeNumber(
        cow.dailyWeightChangeKg,
        Number.NaN
      )
      if (
        lactating &&
        Number.isFinite(bcs) &&
        bcs <= clinical.BCS_RESTORE_MAX &&
        ((daysPregnant !== undefined &&
          daysPregnant >= clinical.BCS_RESTORE_PREGNANT_DAYS) ||
          getSafeNonNegativeNumber(cow.daysInMilk) >=
            clinical.BCS_RESTORE_DIM_DAYS) &&
        !(Number.isFinite(weightChange) && weightChange >= 0.3)
      ) {
        warnings.push(
          `🟡 استعادة حالة جسم قبل التجفيف (${label}): BCS ${bcs.toFixed(2)} نحيفة مع ${daysPregnant !== undefined && daysPregnant >= clinical.BCS_RESTORE_PREGNANT_DAYS ? `حمل ${Math.round(daysPregnant)} يومًا` : `DIM ${Math.round(getSafeNonNegativeNumber(cow.daysInMilk))}`} — أدخل ΔBW موجبًا الآن`
        )
        recommendations.push(
          "استهدف ΔBW ‏+0.3 إلى +0.5 كغ/يوم في آخر الإدرار: ترميم الحالة الآن أكفأ وأأمن من تعويضها في الجفاف أو الولادة نحيفة"
        )
      }

      // إنذارات X-herd: لا تغيّر حكم التوازن الرياضي
      const dim = getSafeNonNegativeNumber(cow.daysInMilk)
      const weightKg = getSafeNonNegativeNumber(cow.weight)
      if (
        lactating &&
        milk > 0 &&
        weightKg > 0 &&
        dim >= clinical.EARLY_LOW_MILK_DIM_MIN &&
        dim <= clinical.EARLY_LOW_MILK_DIM_MAX &&
        milk / weightKg < clinical.EARLY_LOW_MILK_FRACTION_OF_WEIGHT
      ) {
        warnings.push(
          `🟡 إنتاج منخفض غير متوقع بداية الإدرار (${label}): ${milk.toFixed(1)} كغ عند DIM ${Math.round(dim)} (${((milk / weightKg) * 100).toFixed(1)}% من الوزن) — افحص الصحة والابتلاع والضرع والعرج والكيتوز ووصول العلف ودقة التسجيل`
        )
        recommendations.push(
          "فحص بيطري/تغذوي لإنتاج بداية إدرار منخفض: صحة، ابتلاع فعلي، منافسة على المعلف، وتسجيل الحليب"
        )
      }

      if (
        Number.isFinite(bcs) &&
        bcs >= clinical.OBESITY_BCS_WARN &&
        ((lactating && dim >= clinical.BCS_RESTORE_DIM_DAYS) ||
          isDryCowAnimal(cow) ||
          (daysPregnant !== undefined &&
            daysPregnant >= clinical.BCS_RESTORE_PREGNANT_DAYS))
      ) {
        const severe = bcs >= clinical.OBESITY_BCS_HIGH
        warnings.push(
          `${severe ? "🔴" : "🟡"} سمنة قبل التجفيف (${label}): BCS ${bcs.toFixed(2)} — خطر كبد دهني وكيتوز وعسر ولادة بعد الولادة القادمة`
        )
        recommendations.push(
          "لا تنحّفها أثناء الجفاف (يزيد تعبئة الدهن): اضبط الطاقة قبل التجفيف، عليقة جفاف مخففة مضبوطة، ومراقبة انتقال مشددة بعد الولادة"
        )
      }

      if (
        lactating &&
        (cow.pregnancyStatus === "open" || daysPregnant === undefined || daysPregnant === 0) &&
        dim >= clinical.OPEN_FERTILITY_DIM_WARN
      ) {
        const severe = dim >= clinical.OPEN_FERTILITY_DIM_HIGH
        warnings.push(
          `${severe ? "🔴" : "🟡"} تأخر حمل/تكرار تلقيح (${label}): مفتوحة عند DIM ${Math.round(dim)} — راجع سجل التلقيحات وكشف الشبق وصحة الرحم والطاقة/BCS`
        )
        recommendations.push(
          "فحص خصب بيطري وبروتوكول تزامن/قرار اقتصادي (استمرار أو استبعاد) لبقرة مفتوحة متأخرة"
        )
      }

      if (
        (isDryCowAnimal(cow) || isHeiferAnimal(cow)) &&
        isCloseUpAnimal(cow) &&
        Number.isFinite(bcs) &&
        bcs <= clinical.CLOSE_UP_THIN_BCS_MAX
      ) {
        warnings.push(
          `🔴 نحافة Close-up (${label}): BCS ${bcs.toFixed(2)}${daysPregnant !== undefined ? ` وحمل ${Math.round(daysPregnant)} يومًا` : ""} — خطر نقص طاقة/كالسيوم ومناعة لبأ ضعيفة بعد الولادة`
        )
        recommendations.push(
          "لا تدفع ΔBW عاليًا في آخر 14–21 يومًا: كثافة طاقة متوازنة بلا إفراط، مراقبة ولادة ولبأ، واسترجاع BCS مبكرًا في الموسم القادم"
        )
      }

      const minTemp = getSafeNumber(cow.minTemperatureC, Number.NaN)
      if (
        Number.isFinite(minTemp) &&
        minTemp >= clinical.HEAT_STRESS_MIN_TEMP_C
      ) {
        const high = minTemp >= clinical.HEAT_STRESS_HIGH_MIN_TEMP_C
        warnings.push(
          `${high ? "🔴 إجهاد حراري عالٍ" : "🟡 إجهاد حراري"} (${label}): حرارة صغرى ${minTemp.toFixed(0)}°م — هبوط ابتلاع وحليب محتمل، وماء الشرب مرتفع بمعادلة Murphy`
        )
        recommendations.push(
          "برّد الحظيرة (ظل/مراوح/رذاذ)، ماء نظيف بارد متاح دائمًا، وارفع البوتاسيوم والصوديوم والمغنيسيوم في العليقة مع تغذية في ساعات أبرد"
        )
      }

      if (
        Number.isFinite(minTemp) &&
        minTemp <= clinical.COLD_MIN_TEMP_C
      ) {
        warnings.push(
          `🟡 برد (${label}): حرارة صغرى ${minTemp.toFixed(0)}°م — افحص تجمد المشارب ووفر ماءً غير متجمد وفرشة جافة وحماية من الريح/البلل؛ لا رفع تلقائي لطاقة الصيانة عند هذا المستوى وحده`
        )
        recommendations.push(
          "اكسر جليد المشارب/دفّئ الماء، فرشة جافة، ومراقبة ابتلاع؛ تعديل طاقة البرد الشديد مع ريح/بلل قرار موثق منفصل"
        )
      }
    }
  }

  // ========================================
  // توازن البروتين
  // ========================================

  const proteinBalance =
    proteinNeeds.total > 0
      ? (
          (
            totalPDI -
            proteinNeeds.total
          ) /
          proteinNeeds.total
        ) *
        100
      : 0

  if (
    proteinNeeds.total > 0 &&
    proteinBalance < -5
  ) {
    warnings.push(
      `⚠️ نقص في البروتين ${Math.abs(
        proteinBalance
      ).toFixed(
        1
      )}% (${totalPDI.toFixed(
        0
      )} مقابل ${proteinNeeds.total.toFixed(
        0
      )} g PDI، عجز متبقٍّ ${(
        (proteinNeeds.total - totalPDI) /
        Math.max(1, safeTargetCows.length)
      ).toFixed(0)} g PDI/رأس/يوم)`
    )

    recommendations.push(
      "عجز بروتين متبقٍّ بعد حدود السعة/الألياف: تكملة بروتينية فردية (صويا/كولزا) أو نقل البقرة لمجموعة أغنى بالبروتين، ولا تُرفع نسبة المركّز فوق حدود NDF الخشن/النشا لسدّه"
    )
  } else if (
    proteinNeeds.total > 0 &&
    proteinBalance > 15
  ) {
    warnings.push(
      `⚠️ فائض في البروتين ${proteinBalance.toFixed(
        1
      )}%`
    )

    recommendations.push(
      "قلل مصادر البروتين الزائدة لخفض التكلفة"
    )
  }

  // ========================================
  // Bilan PDIN/PDIE المزدوج (Agabriel 2007)
  // القيمة الفعلية هي الأصغر (المحدِّد) بينهما
  // ========================================

  // قيد PDIN يعمل عند تغطية ≥90% DM (PR #27): المعروف
  // حد أدنى، فكسره مؤكد إن نزل حتى الحد الأدنى عن
  // الاحتياج؛ دون 90% حكم مبدئي لا متوازنة بالكامل
  const pdinCoverageSufficient =
    rumenCoverage.pdinPercent >=
    INRA_STANDARDS.RATION_CONSTRAINTS.RUMEN_COVERAGE_MIN_PERCENT
  const pdinAvailable = totalDM > 0 && pdinCoverageSufficient
  const totalPDINValue = pdinAvailable ? totalPDIN : null
  const limitingProtein = pdinAvailable
    ? Math.min(totalPDIN, totalPDI)
    : null
  const limitingProteinSource = pdinAvailable
    ? totalPDIN <= totalPDI
      ? ("PDIN" as const)
      : ("PDIE" as const)
    : null
  const pdinBalance =
    pdinAvailable && proteinNeeds.total > 0
      ? ((totalPDIN - proteinNeeds.total) / proteinNeeds.total) * 100
      : null

  if (totalDM > 0 && !pdinCoverageSufficient) {
    dataQualityNotices.push(
      `ℹ️ فحص PDIN/PDIE ناقص التغطية (${rumenCoverage.pdinPercent.toFixed(0)}% من DM): المعروف حد أدنى ${totalPDIN.toFixed(0)} غ، وقد يكون PDIN هو المحدِّد فعليًا`
    )
    recommendations.push(
      "أدخل قيم PDIN من جداول INRA في مكتبة الأعلاف لإكمال bilan البروتين"
    )
  } else if (
    pdinBalance !== null &&
    pdinBalance < -5 &&
    limitingProteinSource === "PDIN"
  ) {
    warnings.push(
      `⚠️ نقص PDIN المحدِّد ${Math.abs(pdinBalance).toFixed(1)}% (${totalPDIN.toFixed(0)} مقابل ${proteinNeeds.total.toFixed(0)} g PDI، وPDIE ${totalPDI.toFixed(0)} g)`
    )
    recommendations.push(
      "النيتروجين القابل للتحلل في الكرش هو المحدِّد: أضف مصدر بروتين قابلًا للتحلل (كسب/يوريا بحذر) لا طاقة فقط"
    )
  }

  // ========================================
  // Bilan Ca_abs/P_abs (الأساس الامتصاصي)
  // بجانب الإجمالي الموسوم أدناه، لا بديلًا صامتًا عنه
  // ========================================

  const absorbableAvailable = totalDM > 0 && absorbableComplete
  const totalCalciumAbsorbableValue = absorbableAvailable
    ? totalCalciumAbsorbable
    : null
  const totalPhosphorusAbsorbableValue = absorbableAvailable
    ? totalPhosphorusAbsorbable
    : null
  const calciumAbsorbableBalance =
    absorbableAvailable &&
    absorbableMineralNeeds.calciumAbsorbable > 0
      ? ((totalCalciumAbsorbable -
          absorbableMineralNeeds.calciumAbsorbable) /
          absorbableMineralNeeds.calciumAbsorbable) *
        100
      : null
  const phosphorusAbsorbableBalance =
    absorbableAvailable &&
    absorbableMineralNeeds.phosphorusAbsorbable > 0
      ? ((totalPhosphorusAbsorbable -
          absorbableMineralNeeds.phosphorusAbsorbable) /
          absorbableMineralNeeds.phosphorusAbsorbable) *
        100
      : null

  if (totalDM > 0 && !absorbableComplete) {
    dataQualityNotices.push(
      "ℹ️ فحص Ca_abs/P_abs ناقص: بعض المكونات بلا قيم امتصاصية، فيُعرض أساس Ca/P الإجمالي فقط"
    )
    recommendations.push(
      "أدخل قيم Ca_abs/P_abs من جداول INRA في مكتبة الأعلاف لإكمال bilan المعادن الامتصاصي"
    )
  } else {
    if (
      calciumAbsorbableBalance !== null &&
      calciumAbsorbableBalance < -10
    ) {
      warnings.push(
        `⚠️ نقص Ca_abs (${totalCalciumAbsorbable.toFixed(1)} مقابل ${absorbableMineralNeeds.calciumAbsorbable.toFixed(1)} g قابل للامتصاص)`
      )
      recommendations.push(
        "اختر مكملًا معدنيًا بنسبة Ca/P تناسب عجزَي Ca_abs وP_abs (R_minéral في حاسبة الأعلاف الثلاثة)"
      )
    }
    if (
      phosphorusAbsorbableBalance !== null &&
      phosphorusAbsorbableBalance < -10
    ) {
      warnings.push(
        `⚠️ نقص P_abs (${totalPhosphorusAbsorbable.toFixed(1)} مقابل ${absorbableMineralNeeds.phosphorusAbsorbable.toFixed(1)} g قابل للامتصاص)`
      )
      recommendations.push(
        "اختر مكملًا معدنيًا بنسبة Ca/P تناسب عجزَي Ca_abs وP_abs (R_minéral في حاسبة الأعلاف الثلاثة)"
      )
    }
  }

  // ========================================
  // الألياف ونسبة الأعلاف الخشنة
  // ========================================

  const minimumNDF =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .FIBER.NDF_MIN
    )

  const allNonLactating =
    safeTargetCows.length > 0 &&
    safeTargetCows.every(
      (cow) => !isLactatingCowAnimal(cow)
    )
  const maximumNDF = Math.max(
    minimumNDF,
    getSafeNonNegativeNumber(
      allNonLactating
        ? INRA_STANDARDS.FIBER.NDF_MAX_NON_LACTATING
        : INRA_STANDARDS.FIBER.NDF_MAX,
      minimumNDF
    )
  )

  const rationConstraints =
    INRA_STANDARDS.RATION_CONSTRAINTS
  const averageMilkProduction =
    safeTargetCows.length > 0
      ? safeTargetCows.reduce(
          (sum, cow) =>
            sum +
            getSafeNonNegativeNumber(cow.dailyMilkProduction),
          0
        ) / safeTargetCows.length
      : 0
  // أرضية الخشن 45% للحلوب (هدف البناء أعلى) مع NDF خشن
  // ≥19% قيدًا صلبًا منفصلًا — انظر RATION_CONSTRAINTS
  const minimumForage =
    averageMilkProduction >
    rationConstraints.HIGH_PRODUCER_MILK_KG
      ? rationConstraints.FORAGE_MIN_HIGH_PRODUCER_PERCENT
      : rationConstraints.FORAGE_MIN_PERCENT

  if (totalDM > 0) {
    if (
      ndfPercent <
      minimumNDF
    ) {
      warnings.push(
        `⚠️ NDF منخفض: ${ndfPercent.toFixed(
          1
        )}% مقابل الحد الأدنى ${minimumNDF}%`
      )

      recommendations.push(
        "زد الأعلاف الخشنة الليفية تدريجيًا"
      )
    } else if (
      ndfPercent >
      maximumNDF
    ) {
      warnings.push(
        `⚠️ NDF مرتفع: ${ndfPercent.toFixed(
          1
        )}% مقابل الحد الأعلى ${maximumNDF}%`
      )

      recommendations.push(
        "استبدل جزءًا من العلف شديد الألياف بمكونات أعلى هضمًا"
      )
    }

    if (
      foragePercent <
      minimumForage
    ) {
      warnings.push(
        `⚠️ نسبة الأعلاف الخشنة منخفضة: ${foragePercent.toFixed(
          1
        )}% مقابل الحد الأدنى ${minimumForage}%`
      )

      recommendations.push(
        "زد نسبة الأعلاف الخشنة في المادة الجافة للعليقة"
      )
    }
  }
  const confirmedRumenCapBreaches: string[] = []
  // قيود مكوّنات/مغذيات عملية (دبس/قطن/نشا/سكريات/دهن/NDF خشن)
  if (totalDM > 0) {
    // سقوف كرش بحدود دنيا معروفة (PR #27): تجاوز الحد
    // الأدنى وحده للسقف تجاوز مؤكد يُسقط «متوازنة
    // بالكامل»؛ ودون السقف مع تغطية ناقصة يُعرض حدًا
    // أدنى/ناقص التغطية لا قيمة مكتملة صامتة
    // سقوف النشا الفعالة: مشددة عند بقرة طازجة عالية خطر
    // الكيتوزية، فتجاوزها المؤكد يُسقط «متوازنة» كأي سقف
    // كرش آخر بدل وسم مطمئن على نشا عدواني (H-01)
    const starchCaps = getEffectiveStarchCaps(safeTargetCows)
    const starchLabel = starchCaps.freshKetosisRisk
      ? "النشا (سقف طازجة كيتوزية)"
      : "النشا"
    const rumenStarchLabel = starchCaps.freshKetosisRisk
      ? "النشا المتحلل كرشيًا (سقف طازجة كيتوزية)"
      : "النشا المتحلل كرشيًا"
    const capWarnings: Array<
      [number, number, string, number]
    > = [
      [molassesPercent, rationConstraints.MOLASSES_MAX_PERCENT, "الدبس", 100],
      [cottonseedPercent, rationConstraints.COTTONSEED_MAX_PERCENT, "كسبة القطن", 100],
      [rumenLowerBounds.starchPercent, starchCaps.starchMaxPercent, starchLabel, rumenCoverage.starchPercent],
      [rumenLowerBounds.rumenDegradableStarchPercent, starchCaps.rumenDegradableStarchMaxPercent, rumenStarchLabel, rumenCoverage.rumenDegradableStarchPercent],
      [rumenLowerBounds.sugarsPercent, rationConstraints.SUGARS_MAX_PERCENT, "السكريات", rumenCoverage.sugarsPercent],
      [rumenLowerBounds.etherExtractPercent, rationConstraints.ETHER_EXTRACT_MAX_PERCENT, "الدهن الخام", rumenCoverage.etherExtractPercent],
    ]
    for (const [percent, cap, label, coverage] of capWarnings) {
      if (percent > cap) {
        confirmedRumenCapBreaches.push(
          `${label} حد أدنى معروف ${percent.toFixed(1)}% DM (تغطية ${coverage.toFixed(0)}%) فوق سقف ${cap}%`
        )
        warnings.push(
          `⚠️ ${label} مرتفع مؤكدًا: حد أدنى معروف ${percent.toFixed(1)}% من المادة الجافة (تغطية بيانات ${coverage.toFixed(0)}%) مقابل حد عملي ${cap}%`
        )
        recommendations.push(
          `خفّض ${label} أو استبدله بمصدر طاقة/بروتين أأمن للكرش`
        )
      } else if (
        coverage <
        rationConstraints.RUMEN_COVERAGE_MIN_PERCENT
      ) {
        dataQualityNotices.push(
          `ℹ️ ${label}: حد أدنى معروف ${percent.toFixed(1)}% DM — ناقص التغطية (${coverage.toFixed(0)}% من DM)، فلا يُحسم بقاؤه دون سقف ${cap}%`
        )
      }
    }
    if (starchCaps.freshKetosisRisk) {
      warnings.push(
        `🔴 بقرة طازجة عالية خطر الكيتوزية: سقفا نشا مشددان مطبقان (نشا ≤${starchCaps.starchMaxPercent}% ونشا متحلل كرشيًا ≤${starchCaps.rumenDegradableStarchMaxPercent}% DM؛ الحد الأدنى المعروف ${rumenLowerBounds.starchPercent.toFixed(1)}%/${rumenLowerBounds.rumenDegradableStarchPercent.toFixed(1)}%) — لا تُسدّ الطاقة بنشا ذرة عدواني، وافحص BHB وراقب الابتلاع وBCS`
      )
      recommendations.push(
        "فضّل لب البنجر والدهن المحمي ضمن سقوفهما والخشن الفعّال على رفع الذرة/الشعير، وأعد فحص BHB قبل أي رفع نشا"
      )
    }
    // تضاد K×Mg (PR #27): بوتاسيوم مرتفع يضعف امتصاص Mg
    if (
      potassiumPercent >
      rationConstraints.POTASSIUM_MG_WARN_PERCENT
    ) {
      warnings.push(
        `🟡 تضاد K×Mg: بوتاسيوم العليقة ${potassiumPercent.toFixed(2)}% DM فوق ${rationConstraints.POTASSIUM_MG_WARN_PERCENT.toFixed(1)}% — امتصاص المغنيسيوم الكرشي أضعف، فراقب Mg الفعلي وأعراض نقصه خاصة مع خشن غني بالبوتاسيوم`
      )
      recommendations.push(
        "ارفع هامش Mg ضمن سقف الحذر أو خفّض مصادر البوتاسيوم (سيلاج/بقوليات غنية بـK) في فترة الخطر"
      )
    }
    if (
      forageNdfPercent <
      rationConstraints.FORAGE_NDF_MIN_PERCENT
    ) {
      warnings.push(
        `⚠️ NDF الخشن منخفض: ${forageNdfPercent.toFixed(1)}% مقابل أرضية ${rationConstraints.FORAGE_NDF_MIN_PERCENT}% لصحة الكرش`
      )
      recommendations.push(
        "زد العلف الخشن الليفي أو ارفع نسبته في المادة الجافة"
      )
    }
    // خشن مطحون + مركّز عالٍ: اجترار ولعاب منظم أقل
    // (مقرر Nutrition animale) — خطر حماض رغم كفاية NDF
    if (
      groundForagePercent > 0 &&
      concentratePercent >
        rationConstraints.GROUND_FORAGE_CONCENTRATE_WARN_PERCENT
    ) {
      warnings.push(
        `⚠️ علف خشن مطحون (${groundForagePercent.toFixed(1)}% MS) مع مركّز مرتفع (${concentratePercent.toFixed(1)}% MS): اجترار ولعاب منظم أقل وخطر حماض`
      )
      recommendations.push(
        "استعمل خشنًا طويلًا/مقطعًا بدل المطحون أو خفّض نسبة المركّز"
      )
    }
    // أساسيات الحلوب: ملح وبريمكس
    const hasLactating =
      safeTargetCows.length > 0 &&
      safeTargetCows.every(isLactatingCowAnimal)
    if (hasLactating) {
      if (saltPercent < rationConstraints.SALT_MIN_PERCENT) {
        warnings.push(
          `⚠️ ملح الطعام ناقص أو غائب: ${saltPercent.toFixed(2)}% مقابل نحو ${rationConstraints.SALT_TARGET_PERCENT}% من المادة الجافة`
        )
        recommendations.push(
          "أضف ملح طعام (NaCl) بنحو 0.4–0.5% من المادة الجافة"
        )
      }
      if (!hasPremix) {
        warnings.push(
          "⚠️ لا بريمكس فيتامينات/معادن دقيقة في العليقة"
        )
        recommendations.push(
          "أضف بريمكسًا قياسيًا (نحو 100غ/بقرة/يوم) للفيتامينات A/D/E والعناصر الدقيقة"
        )
      }
    }
    // أساسيات التحضير للولادة: بريمكس جفاف وملح مقنَّن
    // (فيتامين E/Se/A/D لمنع احتباس المشيمة ودعم مناعة
    // اللبأ؛ ملح أقل من الحلوب لحد وذمة ضرع البكائر)
    const allCloseUp =
      safeTargetCows.length > 0 &&
      safeTargetCows.every(isCloseUpAnimal)
    if (allCloseUp) {
      const headCountForBasics = safeTargetCows.length
      if (
        saltKg <
        rationConstraints.DRY_SALT_KG_PER_HEAD *
          0.8 *
          headCountForBasics
      ) {
        warnings.push(
          "⚠️ ملح التحضير للولادة ناقص أو غائب: الهدف نحو 25غ/رأس/يوم مقنَّنًا"
        )
        recommendations.push(
          "أضف ملحًا مقنَّنًا (~20–30غ/رأس/يوم) دون إفراط يزيد وذمة الضرع في البكائر"
        )
      }
      if (
        premixKg <
        rationConstraints.DRY_PREMIX_KG_PER_HEAD *
          0.8 *
          headCountForBasics
      ) {
        warnings.push(
          "⚠️ لا بريمكس جفاف/تحضير كافٍ في عليقة Close-up: الهدف نحو 75غ/رأس/يوم"
        )
        recommendations.push(
          "أضف بريمكس تحضير (فيتامينات E/A/D والسيلينيوم والنحاس والزنك) بنحو 50–100غ/رأس/يوم"
        )
      }
    }
  }

  // بوابة البيانات الناقصة: DCAD والنشا لا يُحسبان
  // بافتراض صفر؛ التحذير يسمي العلف والعنصر الناقص.
  // DCAD حرج خصوصًا في Close-up (حمى الحليب)، والنشا
  // السريع حرج خصوصًا عند اشتباه SARA (TB/TP<1).
  if (totalDM > 0 && dcadMissingByFeed.size > 0) {
    const closeUp = safeTargetCows.some(isCloseUpAnimal)
    const details = [...dcadMissingByFeed.entries()]
      .map(([feed, missing]) => `${feed}: ينقص ${missing.join("، ")}`)
      .join("؛ ")
    const dcadMessage = `${closeUp ? "🔴" : "ℹ️"} فحص DCAD ناقص${closeUp ? " — حرج في Close-up" : ""}: تعذّر حساب DCAD لعدم اكتمال Na/K/Cl/S (${details}) — لا يُفترض صفر لأي عنصر`
    if (closeUp) warnings.push(dcadMessage)
    else dataQualityNotices.push(dcadMessage)
    recommendations.push(
      "أدخل قيم Cl/S (وNa/K إن نقصا) من جداول INRA أو تحليل مخبر للأعلاف المذكورة لإكمال فحص DCAD"
    )
  }
  if (
    totalDM > 0 &&
    (starchMissingFeeds.size > 0 || rumenStarchMissingFeeds.size > 0)
  ) {
    const saraRisk = safeTargetCows.some((cow) => {
      const tb = getSafeNonNegativeNumber(cow.milkFat)
      const tp = getSafeNonNegativeNumber(cow.milkProtein)
      return (
        isLactatingCowAnimal(cow) &&
        getSafeNonNegativeNumber(cow.dailyMilkProduction) > 0 &&
        tb > 0 &&
        tp > 0 &&
        tb / tp < INRA_STANDARDS.CLINICAL_ALERTS.SARA_TB_TP_YELLOW
      )
    })
    const details = [
      ...[...starchMissingFeeds.entries()].map(
        ([feed, missing]) => `${feed}: ينقص ${missing}`
      ),
      ...[...rumenStarchMissingFeeds.entries()].map(
        ([feed, missing]) => `${feed}: ينقص ${missing}`
      ),
    ].join("؛ ")
    const starchMessage = `${saraRisk ? "🔴" : "ℹ️"} فحص النشا/النشا السريع ناقص${saraRisk ? " — حرج مع اشتباه SARA" : ""}: تعذّر حساب النشا الكلي/المتحلل كرشيًا (${details}) — لا يُفترض صفر`
    if (saraRisk) warnings.push(starchMessage)
    else dataQualityNotices.push(starchMessage)
    recommendations.push(
      "أدخل starch ومعامل تحلله كرشيًا من جداول INRA/Feedipedia أو تحليل مخبر للأعلاف المذكورة لإكمال فحص SARA"
    )
  }

// ========================================
  // الكالسيوم والفوسفور
  // ========================================

  const calciumBalance =
    mineralNeeds.calcium > 0
      ? (
          (
            totalCalcium -
            mineralNeeds.calcium
          ) /
          mineralNeeds.calcium
        ) *
        100
      : 0

  const phosphorusBalance =
    mineralNeeds.phosphorus > 0
      ? (
          (
            totalPhosphorus -
            mineralNeeds.phosphorus
          ) /
          mineralNeeds.phosphorus
        ) *
        100
      : 0

  if (
    mineralNeeds.calcium > 0 &&
    calciumBalance < -10
  ) {
    warnings.push(
      `⚠️ نقص في الكالسيوم (${totalCalcium.toFixed(
        1
      )} مقابل ${mineralNeeds.calcium.toFixed(
        1
      )} g)`
    )

    recommendations.push(
      "اختر مكملًا معدنيًا يوفر الكالسيوم حسب مقدار العجز"
    )
  } else if (
    mineralNeeds.calcium > 0 &&
    calciumBalance > 30
  ) {
    warnings.push(
      `⚠️ فائض في الكالسيوم ${calciumBalance.toFixed(
        1
      )}% (${totalCalcium.toFixed(
        1
      )} مقابل ${mineralNeeds.calcium.toFixed(
        1
      )} g)`
    )

    recommendations.push(
      "راجع مصادر الكالسيوم المرتفعة قبل إضافة مكمل معدني جديد"
    )
    if (safeTargetCows.some(isCloseUpAnimal)) {
      warnings.push(
        `🔴 كالسيوم مرتفع في Close-up: فائض ${calciumBalance.toFixed(1)}% قبل الولادة يرفع خطر حمى الحليب — خفّض مصادر Ca (برسيم/كربونات/بريمكس حلوب) وراجع DCAD`
      )
    }
  }

  if (
    mineralNeeds.phosphorus > 0 &&
    phosphorusBalance < -10
  ) {
    warnings.push(
      `⚠️ نقص في الفوسفور (${totalPhosphorus.toFixed(
        1
      )} مقابل ${mineralNeeds.phosphorus.toFixed(
        1
      )} g)`
    )

    recommendations.push(
      "اختر مكملًا معدنيًا يوفر الفوسفور حسب مقدار العجز"
    )
  } else if (
    mineralNeeds.phosphorus > 0 &&
    phosphorusBalance > 30
  ) {
    warnings.push(
      `⚠️ فائض في الفوسفور ${phosphorusBalance.toFixed(
        1
      )}% (${totalPhosphorus.toFixed(
        1
      )} مقابل ${mineralNeeds.phosphorus.toFixed(
        1
      )} g)`
    )

    recommendations.push(
      "راجع مصادر الفوسفور المرتفعة لتجنب التكلفة والإفراز المعدني الزائد"
    )
  }

  // المغنيسيوم: فحص فعلي مقابل الاحتياج (كان غائبًا قبل المرحلة 1)
  const magnesiumBalance =
    mineralNeeds.magnesium > 0
      ? (
          (
            totalMagnesium -
            mineralNeeds.magnesium
          ) /
          mineralNeeds.magnesium
        ) *
        100
      : 0

  // تركيز Mg في العليقة % MS: فائضه فوق الاحتياج بهامش
  // يبقى تحذيرًا، ولا يُسقط حكم التوازن إلا فوق سقف
  // الحذر 0.50% MS (انظر RATION_CONSTRAINTS) — نسبة
  // مئوية فوق احتياج منخفض وحدها حكم زائف (Nora-G)
  const magnesiumPercent =
    totalDM > 0
      ? (totalMagnesium / (totalDM * 1000)) * 100
      : 0
  const magnesiumCeilingPercent =
    INRA_STANDARDS.RATION_CONSTRAINTS
      .MAGNESIUM_MAX_FRACTION_OF_DM * 100

  if (
    mineralNeeds.magnesium > 0 &&
    magnesiumBalance < -10
  ) {
    warnings.push(
      `⚠️ نقص في المغنيسيوم (${totalMagnesium.toFixed(
        1
      )} مقابل ${mineralNeeds.magnesium.toFixed(
        1
      )} g)`
    )

    recommendations.push(
      "أضف مصدر مغنيسيوم (أكسيد المغنيسيوم مثلًا) حسب مقدار العجز، خاصة مع أعلاف غنية بالبوتاسيوم"
    )
  } else if (
    mineralNeeds.magnesium > 0 &&
    magnesiumPercent > magnesiumCeilingPercent
  ) {
    warnings.push(
      `⚠️ مغنيسيوم فوق سقف الحذر: ${magnesiumPercent.toFixed(
        2
      )}% من المادة الجافة مقابل سقف ${magnesiumCeilingPercent.toFixed(
        2
      )}% (${totalMagnesium.toFixed(
        1
      )} مقابل ${mineralNeeds.magnesium.toFixed(
        1
      )} g)`
    )

    recommendations.push(
      "خفّض مصادر المغنيسيوم المرتفعة (أكسيد المغنيسيوم/CMV) قبل إضافة مكمل معدني جديد"
    )
  } else if (
    mineralNeeds.magnesium > 0 &&
    magnesiumBalance > 50
  ) {
    // فائض نسبي فوق الاحتياج لكن التركيز ضمن سقف الحذر:
    // تحذير فقط، لا إسقاط لحكم التوازن
    warnings.push(
      `⚠️ فائض في المغنيسيوم ${magnesiumBalance.toFixed(
        1
      )}% فوق الاحتياج (${totalMagnesium.toFixed(
        1
      )} مقابل ${mineralNeeds.magnesium.toFixed(
        1
      )} g، أي ${magnesiumPercent.toFixed(
        2
      )}% MS ضمن سقف الحذر ${magnesiumCeilingPercent.toFixed(
        2
      )}%)`
    )

    recommendations.push(
      "راجع مصادر المغنيسيوم المرتفعة قبل إضافة مكمل معدني جديد"
    )
  }

  const calciumToPhosphorus =
    totalPhosphorus > 0
      ? totalCalcium /
        totalPhosphorus
      : 0

  const minimumCaToP =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .MINERALS.RATIOS
        .CA_TO_P_MIN
    )

  const maximumCaToP =
    Math.max(
      minimumCaToP,
      getSafeNonNegativeNumber(
        INRA_STANDARDS
          .MINERALS.RATIOS
          .CA_TO_P_MAX,
        minimumCaToP
      )
    )

  const optimalCaToP =
    getSafeNonNegativeNumber(
      INRA_STANDARDS
        .MINERALS.RATIOS
        .CA_TO_P_OPTIMAL
    )

  const hasInvalidMineralRatio =
    totalDM > 0 &&
    (
      totalPhosphorus <= 0 ||
      calciumToPhosphorus <
        minimumCaToP ||
      calciumToPhosphorus >
        maximumCaToP
    )

  if (
    hasInvalidMineralRatio
  ) {
    warnings.push(
      `⚠️ نسبة Ca:P إجمالي غير متوازنة (${calciumToPhosphorus.toFixed(
        2
      )} مقابل المثلى ${optimalCaToP})`
    )

    if (
      calciumToPhosphorus <
      minimumCaToP
    ) {
      recommendations.push(
        "ارفع الكالسيوم أو خفّض مصادر الفوسفور للوصول إلى نسبة Ca:P متوازنة"
      )
    } else {
      recommendations.push(
        "راجع مصادر الكالسيوم المرتفعة أو مقدار الفوسفور قبل تعديل المكمل المعدني"
      )
    }
  }

  // ========================================
  // تنبيه خاص بمجموعة التحضير للولادة
  // ========================================

  const targetContainsOnlyCloseUpAnimals =
    safeTargetCows.length > 0 &&
    safeTargetCows.every(
      isCloseUpAnimal
    )

  if (
    targetContainsOnlyCloseUpAnimals
  ) {
    recommendations.push(
      "هذه مجموعة تحضير للولادة / Préparation au vêlage: استخدم عليقة انتقالية مناسبة وراجع توازن المعادن بعناية"
    )
  }

  // تنبيه قرب الولادة ≤3 أيام (حمل ≥277 = 280−3 على
  // ثابت مدة الحمل الموحد) للجافة/العجلة الحامل: مراقبة
  // ولادة ولبأ وكالسيوم — تحذير إداري لا يغيّر الحكم
  for (const cow of safeTargetCows) {
    const daysPregnant = getEffectiveDaysPregnant(cow)
    if (
      (isDryCowAnimal(cow) || isHeiferAnimal(cow)) &&
      daysPregnant !== undefined &&
      daysPregnant >=
        INRA_STANDARDS.GESTATION.LENGTH_DAYS -
          INRA_STANDARDS.GESTATION.CALVING_ALERT_DAYS_BEFORE
    ) {
      const label = cow.name || cow.earTag || "حيوان"
      const gestationLength = INRA_STANDARDS.GESTATION.LENGTH_DAYS
      const overdueDays = Math.round(daysPregnant) - gestationLength
      warnings.push(
        overdueDays > 0
          ? `🔴 تأخر ولادة (${label}): حمل ${Math.round(daysPregnant)} يومًا — متأخرة عن الموعد المتوقع بـ${overdueDays} ${overdueDays === 1 ? "يوم" : "أيام"} (مدة الحمل ${gestationLength} يومًا): راقب علامات الولادة عن قرب، جهّز اللبأ، واتصل بالبيطري إن غابت العلامات أو طال التأخر`
          : `🟡 قرب الولادة (${label}): حمل ${Math.round(daysPregnant)} يومًا — الولادة متوقعة خلال ≤${Math.max(0, gestationLength - Math.round(daysPregnant))} أيام: راقب علامات الولادة، جهّز اللبأ، وراجع كالسيوم عليقة التحضير وخطر حمى الحليب`
      )
      recommendations.push(
        "انقلها لحظيرة الولادة وراقبها كل بضع ساعات مع تجهيز لبأ عالي الجودة للعجل"
      )
    }
  }

  // ========================================
  // حالة التوازن النهائية
  // ========================================

  // حد السعة الأدنى (85%) للحلوب فقط؛ للجافة/العجلة
  // السعة سقف لا هدف (طاقة مقيدة في التحضير)، فيكفي
  // عدم تجاوزها ويُحكم بالتوازنات الغذائية نفسها
  const intakeIsBalanced =
    actualIntakeCapacity > 0 &&
    (safeTargetCows.every(
      (cow) => !isLactatingCowAnimal(cow)
    ) ||
      totalDM >=
        actualIntakeCapacity *
          0.85) &&
    totalDM <=
      actualIntakeCapacity *
        1.1

  const energyIsBalanced =
    energyNeeds.total > 0 &&
    energyBalance >= -5 &&
    // الحد الأعلى الإجمالي قبل التعبئة التقديرية +10%:
    // التغذية نحو الإجمالي مقصودة في بداية الإدرار
    totalUFL <= grossEnergyNeed * 1.1

  const proteinIsBalanced =
    proteinNeeds.total > 0 &&
    proteinBalance >= -5 &&
    proteinBalance <= 15 &&
    // PDIN المحدِّد يدخل الحكم عند توفره؛ غيابه فحص ناقص
    // مصرّح به في التحذيرات دون إسقاط الحكم وحده
    (pdinBalance === null || pdinBalance >= -5)

  const fiberIsBalanced =
    totalDM > 0 &&
    ndfPercent >=
      minimumNDF &&
    ndfPercent <=
      maximumNDF &&
    foragePercent >=
      minimumForage &&
    forageNdfPercent >=
      rationConstraints.FORAGE_NDF_MIN_PERCENT

  const mineralsAreBalanced =
    calciumBalance >= -10 &&
    calciumBalance <= 30 &&
    phosphorusBalance >= -10 &&
    phosphorusBalance <= 30 &&
    magnesiumBalance >= -10 &&
    // فائض Mg يُسقط الحكم فقط فوق سقف 0.50% MS، لا بنسبة
    // فوق الاحتياج وحدها (انظر magnesiumPercent أعلاه)
    magnesiumPercent <= magnesiumCeilingPercent &&
    !hasInvalidMineralRatio &&
    (calciumAbsorbableBalance === null ||
      calciumAbsorbableBalance >= -10) &&
    (phosphorusAbsorbableBalance === null ||
      phosphorusAbsorbableBalance >= -10)

  const allotmentIsAcceptable =
    safeTargetCows.length <= 1 ||
    !allotmentAnalysis
      .hasMixedPhysiologicalStages

  // أواخر الإدرار (C14: DIM320 وحليب 10): استغلال سعة
  // دون 85% وحده لا يُسقط الحكم إن توازنت الطاقة
  // والبروتين والألياف والمعادن — ملء السعة قسرًا عندها
  // يعني فائض طاقة/سمنة قبل التجفيف. يبقى ملاحظة في
  // التحذيرات وتنبيه التجفيف المتأخر كما هو. مجموعة
  // مختلطة فيها مبكرة/عالية لا تستفيد من الإعفاء.
  const lateLactationOnly =
    safeTargetCows.length > 0 &&
    safeTargetCows.every(
      (cow) =>
        isLactatingCowAnimal(cow) &&
        // AND لا OR (فخ X04: DIM45 وحليب13 أخذت ملاحظة
        // أواخر إدرار بـOR)؛ C14 ‏DIM320 وحليب10 تبقى
        getSafeNonNegativeNumber(cow.daysInMilk) >= 250 &&
        getSafeNonNegativeNumber(cow.dailyMilkProduction) <= 15
    )
  const capacityUnderuseExempt =
    lateLactationOnly &&
    actualIntakeCapacity > 0 &&
    totalDM < actualIntakeCapacity * 0.85 &&
    totalDM <= actualIntakeCapacity * 1.1 &&
    energyIsBalanced &&
    proteinIsBalanced &&
    fiberIsBalanced &&
    mineralsAreBalanced &&
    allotmentIsAcceptable
  const effectiveIntakeBalanced =
    intakeIsBalanced || capacityUnderuseExempt
  if (capacityUnderuseExempt) {
    warnings.push(
      `🟡 ملاحظة سعة أواخر إدرار: استغلال ${((totalDM / actualIntakeCapacity) * 100).toFixed(0)}% من السعة دون حد 85%، لكن الطاقة والبروتين والألياف والمعادن متوازنة — لا يُسقط الحكم وحده، ولا تملأ السعة قسرًا قبل التجفيف`
    )
  }

  // أسباب الرفض صراحة بجانب الحكم: كل قيد فرعي ساقط
  // بقيمته وحدّه (Amal-D21 قبل الإصلاح: «غير متوازنة»
  // وسببها الوحيد استغلال سعة 71% دون أي تصريح)
  const balanceReasons: string[] = []
  if (safeTargetCows.length === 0) {
    balanceReasons.push("لا حيوان أو مجموعة مختارة")
  }
  if (totalDM <= 0) {
    balanceReasons.push("العليقة فارغة")
  }
  if (!effectiveIntakeBalanced && totalDM > 0) {
    balanceReasons.push(
      actualIntakeCapacity > 0
        ? `استغلال سعة الاستهلاك ${((totalDM / actualIntakeCapacity) * 100).toFixed(0)}% (${totalDM.toFixed(1)} من ${actualIntakeCapacity.toFixed(1)} كغ MS، المطلوب 85–110% للحلوب)`
        : "سعة الاستهلاك غير معروفة"
    )
  }
  if (!energyIsBalanced && totalDM > 0) {
    balanceReasons.push(
      `طاقة ${totalUFL.toFixed(2)} UFL مقابل صافي ${energyNeeds.total.toFixed(2)} وإجمالي قبل التعبئة ${grossEnergyNeed.toFixed(2)} (توازن مقابل الإجمالي ${energyBalanceVsGrossPercent.toFixed(1)}%، المطلوب ≥−5% مقابل الصافي ودون الإجمالي+10%)`
    )
  }
  if (!proteinIsBalanced && totalDM > 0) {
    balanceReasons.push(
      `بروتين ${totalPDI.toFixed(0)} مقابل ${proteinNeeds.total.toFixed(0)} g PDI (توازن ${proteinBalance.toFixed(1)}%${pdinBalance !== null ? `، PDIN ${pdinBalance.toFixed(1)}%` : ""}، المطلوب −5% إلى +15%)`
    )
  }
  if (!fiberIsBalanced && totalDM > 0) {
    balanceReasons.push(
      `ألياف: NDF ${ndfPercent.toFixed(1)}% (المطلوب ${minimumNDF}–${maximumNDF}%)، خشن ${foragePercent.toFixed(1)}% (≥${minimumForage}%)، NDF خشن ${forageNdfPercent.toFixed(1)}% (≥${rationConstraints.FORAGE_NDF_MIN_PERCENT}%)`
    )
  }
  if (!mineralsAreBalanced && totalDM > 0) {
    balanceReasons.push(
      `معادن (أساس إجمالي): Ca ${calciumBalance.toFixed(1)}%، P ${phosphorusBalance.toFixed(1)}%، Mg ${magnesiumBalance.toFixed(1)}% (${magnesiumPercent.toFixed(2)}% MS، سقف ${magnesiumCeilingPercent.toFixed(2)}%)، Ca:P إجمالي ${calciumToPhosphorus.toFixed(2)} (المطلوب ${minimumCaToP}–${maximumCaToP})`
    )
  }
  if (!allotmentIsAcceptable) {
    balanceReasons.push("مجموعة غير متجانسة المراحل الفسيولوجية")
  }
  for (const breach of confirmedRumenCapBreaches) {
    balanceReasons.push(`سقف كرش منكسر مؤكدًا: ${breach}`)
  }

  const isBalanced =
    safeTargetCows.length > 0 &&
    totalDM > 0 &&
    effectiveIntakeBalanced &&
    energyIsBalanced &&
    proteinIsBalanced &&
    fiberIsBalanced &&
    mineralsAreBalanced &&
    allotmentIsAcceptable &&
    confirmedRumenCapBreaches.length === 0

  // بيانات كرش ناقصة جوهرية (PR #27): تغطية PDIN أو
  // نشا دون 90% DM تمنع «متوازنة بالكامل» ولو مرّت
  // قيود التركيب — حكم مبدئي مصرّح به
  const rumenDataIncomplete =
    totalDM > 0 &&
    (rumenCoverage.pdinPercent <
      rationConstraints.RUMEN_COVERAGE_MIN_PERCENT ||
      rumenCoverage.starchPercent <
        rationConstraints.RUMEN_COVERAGE_MIN_PERCENT)
  if (isBalanced && rumenDataIncomplete && !criticalEnergyDeficit) {
    balanceReasons.push(
      `بيانات كرش ناقصة: تغطية PDIN ‏${rumenCoverage.pdinPercent.toFixed(0)}% ونشا ${rumenCoverage.starchPercent.toFixed(0)}% من DM (العتبة ${rationConstraints.RUMEN_COVERAGE_MIN_PERCENT}%)`
    )
  }

  // حكم العرض الموحد: عجز حرج يتقدم على «متوازنة» حتى
  // لو مرّت قيود التركيب مقابل الصافي (تعبئة تلقائية)،
  // وريم/شيماء ΔBW صريح بنفس الحالة لا «غير متوازنة»
  // وحدها؛ غير ذلك متوازنة بالكامل أو غير متوازنة.
  const verdict: RationValidationResult["verdict"] =
    criticalEnergyDeficit
      ? "critical_deficit"
      : isBalanced && rumenDataIncomplete
        ? "balanced_provisional"
        : isBalanced
          ? "balanced"
          : "unbalanced"
  const verdictLabel =
    verdict === "critical_deficit"
      ? "أفضل ممكن ضمن السعة — عجز حرج"
      : verdict === "balanced_provisional"
        ? "متوازنة مبدئيًا — بيانات كرش ناقصة"
        : verdict === "balanced"
          ? "متوازنة بالكامل"
          : "غير متوازنة"

  // MS جافات/تحضير دون 1.5% من الوزن رغم توازن الطاقة:
  // مادة مادية قليلة قد تسبب جوعًا وتنافس معلف؛ اقتراح
  // تخفيف بقش/دريس منخفض الطاقة لرفع الحجم دون طاقة.
  {
    const nonLactating = safeTargetCows.filter(
      (cow) => !isLactatingCowAnimal(cow)
    )
    if (
      nonLactating.length > 0 &&
      nonLactating.length === safeTargetCows.length &&
      totalDM > 0
    ) {
      const avgWeight =
        nonLactating.reduce(
          (sum, cow) =>
            sum + getSafeNonNegativeNumber(cow.weight),
          0
        ) / nonLactating.length
      const dmPerHead = totalDM / safeTargetCows.length
      const dmFraction =
        avgWeight > 0 ? dmPerHead / avgWeight : 0
      if (
        dmFraction > 0 &&
        dmFraction <
          rationConstraints.DRY_DM_MIN_FRACTION_OF_WEIGHT
      ) {
        warnings.push(
          `🟡 مادة جافة الجافات منخفضة: ${dmPerHead.toFixed(2)} كغ MS/رأس = ${(dmFraction * 100).toFixed(2)}% من الوزن (دون ${(rationConstraints.DRY_DM_MIN_FRACTION_OF_WEIGHT * 100).toFixed(1)}%) رغم توازن الطاقة — مادة مادية قليلة قد تسبب جوعًا وتنافسًا عند المعلف`
        )
        recommendations.push(
          "خفّف عليقة الجافات بقش/دريس منخفض الطاقة لرفع الحجم والمادة المادية دون رفع الطاقة"
        )
      }
    }
  }

  // توزيع المجموعة: حصة الرأس الواحدة مقابل احتياج كل
  // فرد (طاقة صافية وبروتين) — تنبيه إن نزل فرد تحت
  // −5% رغم توازن المتوسط (قمة مجوّعة بالتجميع)
  const groupDistribution =
    safeTargetCows.length > 1 && totalDM > 0
      ? (() => {
          const perHeadUfl = totalUFL / safeTargetCows.length
          const perHeadPdi = totalPDI / safeTargetCows.length
          const rows = safeTargetCows.map((cow) => {
            const needs = getAggregateNeeds(
              [cow],
              totalUFL > 0 ? totalPDI / totalUFL : undefined,
              primaryForage
                ? {
                    forageFillValue:
                      primaryForage.fillValue !== undefined &&
                      Number.isFinite(primaryForage.fillValue)
                        ? primaryForage.fillValue
                        : substitutionAnalysis.forageFillValue,
                    forageUfl: primaryForage.ufl,
                  }
                : {}
            )
            return {
              label: cow.name || cow.earTag || "بقرة",
              energy:
                needs.energy.total > 0
                  ? ((perHeadUfl - needs.energy.total) /
                      needs.energy.total) *
                    100
                  : 0,
              protein:
                needs.protein.total > 0
                  ? ((perHeadPdi - needs.protein.total) /
                      needs.protein.total) *
                    100
                  : 0,
            }
          })
          const lowest = [...rows].sort(
            (a, b) => a.energy - b.energy
          )[0]
          const highest = [...rows].sort(
            (a, b) => b.energy - a.energy
          )[0]
          if (lowest.energy < -5) {
            warnings.push(
              `⚠️ توزيع المجموعة: ${lowest.label} ناقصة طاقة ${lowest.energy.toFixed(1)}% على حصة الرأس رغم متوسط المجموعة — فصّل حديثات الولادة/القمة أو فعّل عامل القيادة Lead Factor`
            )
          }
          if (
            highest.energy >
            rationConstraints.ALLOTMENT_MAX_INDIVIDUAL_EXCESS_PERCENT
          ) {
            warnings.push(
              `⚠️ توزيع المجموعة: ${highest.label} فائضة طاقة +${highest.energy.toFixed(1)}% على حصة الرأس فوق عتبة +${rationConstraints.ALLOTMENT_MAX_INDIVIDUAL_EXCESS_PERCENT}% بعد عامل القيادة — مجموعة واسعة الانتشار؛ قسّمها حسب FCM/الكثافة الطاقية أو راجع عامل القيادة حتى لا يتسمّن الطرف الأدنى إنتاجًا`
            )
            recommendations.push(
              "أعد تجميع الحلوب حسب FCM أو الكثافة الطاقية لا السلالة/المرحلة وحدها عند انتشار واسع داخل المجموعة"
            )
          }
          return {
            minEnergyBalancePercent: lowest.energy,
            maxEnergyBalancePercent: highest.energy,
            minProteinBalancePercent: Math.min(
              ...rows.map((row) => row.protein)
            ),
            maxProteinBalancePercent: Math.max(
              ...rows.map((row) => row.protein)
            ),
            lowestCowLabel: lowest.label,
            highestCowLabel: highest.label,
          }
        })()
      : null

  // ========================================
  // متوسط الرأس الواحد
  // ========================================

  const headCount =
    safeTargetCows.length

  const safeHeadCount =
    Math.max(
      1,
      headCount
    )

  // ماء شرب فعلي (Murphy 1983): DMI وصوديوم العليقة
  // الفعليان لكل رأس، وحليب كل بقرة — لا افتراض Na ‏0.2%
  const waterLiters =
    totalDM > 0
      ? safeTargetCows.reduce(
          (sum, cow) =>
            sum +
            calculateWaterNeeds(cow, {
              dryMatterIntakeKg:
                totalDM / safeHeadCount,
              sodiumIntakeG:
                totalSodium / safeHeadCount,
            }),
          0
        )
      : 0

  // ماء الجافة Holter & Urban للمقارنة: يحتاج DM% وCP%
  // العليقة الفعليين، متوفران هنا من المكونات؛ للجافة/
  // العجلة العشار فقط، وMurphy يبقى المعتمد أعلاه.
  const allDryOrPregnantHeifer =
    safeTargetCows.length > 0 &&
    safeTargetCows.every(
      (cow) =>
        isDryCowAnimal(cow) ||
        (isHeiferAnimal(cow) && cow.pregnancyStatus === "pregnant")
    )
  const dryCowWaterLitersPerHead =
    allDryOrPregnantHeifer && totalDM > 0 && totalAsFedKg > 0
      ? calculateDryCowWaterNeeds({
          dryMatterIntakeKg: totalDM / safeHeadCount,
          dietDryMatterPercent: (totalDM / totalAsFedKg) * 100,
          dietCrudeProteinPercent:
            (totalCrudeProteinKg / totalDM) * 100,
        })
      : null

  const averagePerHead = {
    dryMatter:
      totalDM /
      safeHeadCount,

    energy:
      totalUFL /
      safeHeadCount,

    protein:
      totalPDI /
      safeHeadCount,

    calcium:
      totalCalcium /
      safeHeadCount,

    phosphorus:
      totalPhosphorus /
      safeHeadCount,

    magnesium:
      totalMagnesium /
      safeHeadCount,

    calciumAbsorbable:
      totalCalciumAbsorbableValue !== null
        ? totalCalciumAbsorbableValue / safeHeadCount
        : null,

    phosphorusAbsorbable:
      totalPhosphorusAbsorbableValue !== null
        ? totalPhosphorusAbsorbableValue / safeHeadCount
        : null,

    pdin:
      totalPDINValue !== null
        ? totalPDINValue / safeHeadCount
        : null,

    intakeCapacity:
      actualIntakeCapacity /
      safeHeadCount,

    rationCost:
      calculateRationCost(
        safeComponents,
        safeFeedLibrary
      ) /
      safeHeadCount,

    waterLiters:
      waterLiters /
      safeHeadCount,
  }

  // ========================================
  // نتيجة التحليل
  // ========================================

  return {
    totalDM,
    totalUFL,
    totalPDI,

    totalNDF:
      ndfPercent,

    totalCalcium,
    totalPhosphorus,
    totalMagnesium,
    totalSodium,
    waterLiters,
    dryCowWaterLitersPerHead,
    totalPDIN: totalPDINValue,
    totalPDIE: totalPDI,
    limitingProtein,
    limitingProteinSource,
    pdinBalance,
    totalCalciumAbsorbable: totalCalciumAbsorbableValue,
    totalPhosphorusAbsorbable: totalPhosphorusAbsorbableValue,
    absorbableMineralNeeds,
    calciumAbsorbableBalance,
    phosphorusAbsorbableBalance,
    forageCapacityKg,
    substitutionRate,
    foragePercent,
    starchPercent,
    rumenDegradableStarchPercent,
    groundForagePercent,
    concentratePercent,
    sugarsPercent,
    etherExtractPercent,
    forageNdfPercent,
    molassesPercent,
    cottonseedPercent,
    saltPercent,
    saltKg,
    premixKg,
    hasPremix,
    magnesiumPercent,

    energyDensity,
    proteinDensity,

    energyNeeds,
    proteinNeeds,
    mineralNeeds,

    intakeCapacity:
      actualIntakeCapacity,

    intakeCapacityUEL:
      theoreticalIntakeCapacityUEL,

    dietFillValue,
    energyBalance,
    proteinBalance,
    calciumBalance,
    phosphorusBalance,
    magnesiumBalance,
    calciumToPhosphorus,
    calciumToPhosphorusBasis: "total" as const,
    calciumToPhosphorusAbsorbable:
      totalCalciumAbsorbableValue !== null &&
      totalPhosphorusAbsorbableValue !== null &&
      totalPhosphorusAbsorbableValue > 0
        ? totalCalciumAbsorbableValue /
          totalPhosphorusAbsorbableValue
        : null,
    totalPotassium,
    potassiumPercent,
    rumenCoverage,
    rumenLowerBounds,

    headCount,
    averagePerHead,

    allotmentAnalysis,

    targetContainsOnlyCloseUpAnimals,

    rationCost:
      calculateRationCost(
        safeComponents,
        safeFeedLibrary
      ),

    isBalanced,
    verdict,
    verdictLabel,
    criticalEnergyDeficit,
    explicitWeightLossCreditUfl,
    balanceReasons,
    grossEnergyNeed,
    energyBalanceVsGrossPercent,
    maxMobilisationUfl,
    residualMobilisationUflPerHead,
    groupDistribution,

    warnings:
      Array.from(
        new Set(
          warnings
        )
      ),

    dataQualityNotices: Array.from(new Set(dataQualityNotices)),

    recommendations:
      Array.from(
        new Set(
          recommendations
        )
      ),
  }
}
