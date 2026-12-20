import assert from "node:assert/strict"
import { test } from "node:test"
import { getAggregateNeeds } from "@/lib/nutrition/aggregate-needs"
import {
  calculateMobilisation,
  calculateWaterNeeds,
  getEstimatedMobilisation,
} from "@/lib/nutrition/cow-needs"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import type { Cow, FeedIngredient } from "@/types"

// قواعد Rana-X4 السريرية: بكيرة DIM285، TB/TP ‏0.88
// (انقلاب دهن/بروتين)، حامل 230 يومًا وما زالت تحلب،
// BCS ‏2.5، حرارة صغرى 28°م — عليقة متوازنة رياضيًا
// كانت بلا أي تنبيه وبشعير/قمح نشا سريع 22.3% MS.
const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]

const rana: Cow = {
  id: "rana",
  name: "Rana-X4",
  earTag: "7011",
  breed: "Holstein",
  birthDate: "2024-03-10",
  weight: 560,
  lactationNumber: 1,
  daysInMilk: 285,
  dailyMilkProduction: 20,
  milkFat: 3.0,
  milkProtein: 3.4,
  bodyConditionScore: 2.5,
  pregnancyStatus: "pregnant",
  daysPregnant: 230,
  housingSystem: "A3",
  calvingBodyConditionScore: 3.25,
  potential305MilkKg: 8000,
  lastCalvingDate: "2026-03-10",
}

const qtyOf = (
  components: ReturnType<typeof optimizeRation>,
  namePart: string
) =>
  components
    .filter((component) =>
      library
        .find((feed) => feed.id === component.ingredientId)
        ?.name.includes(namePart)
    )
    .reduce((sum, component) => sum + component.quantity, 0)

test("SARA: TB/TP ‏0.88 تنبيه واضح دون إسقاط الحكم، و0.97 أصفر، و1.20 صامت", () => {
  const ration = optimizeRation([rana], library)
  const validation = validateRation([rana], ration, library)
  assert.ok(
    validation.warnings.some((warning) =>
      warning.includes("انقلاب دهن/بروتين واضح")
    )
  )
  assert.equal(validation.isBalanced, true)

  const yellow = validateRation(
    [{ ...rana, milkFat: 3.3, milkProtein: 3.4 }],
    ration,
    library
  )
  assert.ok(
    yellow.warnings.some(
      (warning) =>
        warning.includes("انقلاب دهن/بروتين") &&
        !warning.includes("واضح")
    )
  )

  const healthy = validateRation(
    [{ ...rana, milkFat: 4.2, milkProtein: 3.5 }],
    ration,
    library
  )
  assert.ok(
    !healthy.warnings.some((warning) =>
      warning.includes("انقلاب دهن/بروتين")
    )
  )
})

test("المحسّن عند SARA: ذرة/لب بنجر بدل شعير/قمح + بيكربونات 125غ", () => {
  const ration = optimizeRation([rana], library)
  const validation = validateRation([rana], ration, library)
  // قبل الإصلاح: شعير 3.70 + قمح 0.18
  assert.ok(qtyOf(ration, "شعير") + qtyOf(ration, "قمح") < 0.5)
  // ذرة+لب بنجر مصدرا الطاقة البطيئان (بعد إصلاح تكثيف
  // البروتين صارت الذرة 0.35 ولب البنجر 3.35 مع قطن/
  // رجيع للبروتين، والنشا السريع بقي منخفضًا)
  assert.ok(qtyOf(ration, "ذرة") + qtyOf(ration, "لب بنجر") > 3)
  assert.ok(Math.abs(qtyOf(ration, "بيكربونات") - 0.125) < 0.001)
  assert.equal(validation.isBalanced, true)
  assert.ok(Math.abs(validation.energyBalance) < 2)
  assert.ok(Math.abs(validation.proteinBalance) < 2)
  assert.ok(validation.forageNdfPercent >= 19)

  // بلا انقلاب TB/TP لا بيكربونات تلقائية
  const normal = optimizeRation(
    [{ ...rana, milkFat: 4.2, milkProtein: 3.5 }],
    library
  )
  assert.equal(qtyOf(normal, "بيكربونات"), 0)
})

test("تجفيف: 220 نافذة، 230 عاجل للبكيرة، 200 صامت", () => {
  const ration = optimizeRation([rana], library)
  const late = validateRation([rana], ration, library)
  assert.ok(
    late.warnings.some((warning) => warning.includes("تجفيف متأخر"))
  )
  assert.ok(
    late.warnings.some((warning) => warning.includes("البكيرة"))
  )
  const window = validateRation(
    [{ ...rana, daysPregnant: 220 }],
    ration,
    library
  )
  assert.ok(
    window.warnings.some((warning) =>
      warning.includes("نافذة تجفيف")
    )
  )
  const early = validateRation(
    [{ ...rana, daysPregnant: 200 }],
    ration,
    library
  )
  assert.ok(
    !early.warnings.some(
      (warning) =>
        warning.includes("نافذة تجفيف") ||
        warning.includes("تجفيف متأخر")
    )
  )
})

test("استعادة BCS: نحيفة آخر الموسم توصية ΔBW، وتسكت إن أُدخل موجب", () => {
  const ration = optimizeRation([rana], library)
  const validation = validateRation([rana], ration, library)
  assert.ok(
    validation.warnings.some((warning) =>
      warning.includes("استعادة حالة جسم")
    )
  )
  assert.ok(
    validation.recommendations.some((recommendation) =>
      recommendation.includes("+0.3 إلى +0.5")
    )
  )
  const restoring = validateRation(
    [{ ...rana, dailyWeightChangeKg: 0.4 }],
    ration,
    library
  )
  assert.ok(
    !restoring.warnings.some((warning) =>
      warning.includes("استعادة حالة جسم")
    )
  )
  const fit = validateRation(
    [{ ...rana, bodyConditionScore: 3.25 }],
    ration,
    library
  )
  assert.ok(
    !fit.warnings.some((warning) =>
      warning.includes("استعادة حالة جسم")
    )
  )
})

test("حرارة صغرى: 28°م ترفع ماء Murphy ‏15.6 لتر وتنبيه عالٍ، وغيابها افتراض موسوم", () => {
  const assumed = getAggregateNeeds([rana])
  assert.equal(assumed.waterTemperatureAssumed, true)
  const hot = getAggregateNeeds([{ ...rana, minTemperatureC: 28 }])
  assert.equal(hot.waterTemperatureAssumed, false)
  assert.ok(
    Math.abs(hot.waterLiters - assumed.waterLiters - 15.6) < 0.01
  )
  assert.ok(
    Math.abs(
      calculateWaterNeeds({ ...rana, minTemperatureC: 28 }) -
        calculateWaterNeeds(rana) -
        15.6
    ) < 0.01
  )

  const ration = optimizeRation([rana], library)
  const hotValidation = validateRation(
    [{ ...rana, minTemperatureC: 28 }],
    ration,
    library
  )
  assert.ok(
    hotValidation.warnings.some((warning) =>
      warning.includes("إجهاد حراري عالٍ")
    )
  )
  const warmValidation = validateRation(
    [{ ...rana, minTemperatureC: 22 }],
    ration,
    library
  )
  assert.ok(
    warmValidation.warnings.some(
      (warning) =>
        warning.includes("إجهاد حراري") &&
        !warning.includes("عالٍ")
    )
  )
  const mildValidation = validateRation(
    [{ ...rana, minTemperatureC: 15 }],
    ration,
    library
  )
  assert.ok(
    !mildValidation.warnings.some((warning) =>
      warning.includes("إجهاد حراري")
    )
  )
})

test("جانبي: Amal بكامن 2500 وΔBW فارغ تعبئة 0.00 لا سالبة", () => {
  const amalLowPotential: Cow = {
    id: "amal",
    name: "Amal-D21",
    earTag: "5009",
    breed: "Holstein",
    birthDate: "2021-06-15",
    weight: 650,
    lactationNumber: 3,
    daysInMilk: 21,
    dailyMilkProduction: 36,
    milkFat: 4.2,
    milkProtein: 2.9,
    bodyConditionScore: 2.75,
    pregnancyStatus: "open",
    daysPregnant: 0,
    housingSystem: "A2",
    calvingBodyConditionScore: 3.5,
    potential305MilkKg: 2500,
    lastCalvingDate: "2026-11-29",
  }
  assert.equal(calculateMobilisation(amalLowPotential), 0)
  assert.equal(getEstimatedMobilisation(amalLowPotential), 0)
  assert.equal(
    getAggregateNeeds([amalLowPotential]).energy.mobilisation,
    0
  )
})
