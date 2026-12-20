import assert from "node:assert/strict"
import { test } from "node:test"
import { calculateEnergyNeeds } from "@/lib/nutrition/cow-needs"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { baseFeedKey, isPremixFeed, isSaltFeed } from "@/lib/nutrition/feed-classification"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import type { Cow, FeedIngredient } from "@/types"

// المرحلة 1 (المحسّن ومكتبة الأعلاف) + ΔBW:
// قيود مكوّن/مغذّي بدل السقف الموحّد، منع ازدواج نسخ العلف،
// ملح وبريمكس للحلوب، وخشن ≥45% لعالي الإنتاج.

const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]

function cow(overrides: Partial<Cow>): Cow {
  return {
    id: "cow",
    name: "Cow",
    earTag: "T-001",
    breed: "Holstein",
    birthDate: "2020-01-15",
    weight: 680,
    lactationNumber: 3,
    daysInMilk: 60,
    dailyMilkProduction: 42,
    milkFat: 4.2,
    milkProtein: 3.4,
    bodyConditionScore: 2.75,
    pregnancyStatus: "open",
    housingSystem: "A2",
    ...overrides,
  }
}

test("مثال 680كغ/42كغ: عليقة مقيدة بلا ازدواج وبها ملح وبريمكس وتوازن أفضل", () => {
  const animal = cow({})
  const ration = optimizeRation([animal], library)
  const validation = validateRation([animal], ration, library)

  assert.ok(ration.length > 0)
  // لا ازدواج نسخ العلف نفسه (سيلاج عشب + مخبريه مثلًا)
  const keys = ration.map((component) => {
    const feed = library.find((item) => item.id === component.ingredientId)
    assert.ok(feed)
    return baseFeedKey(feed)
  })
  assert.equal(new Set(keys).size, keys.length)

  assert.ok(
    validation.molassesPercent <= 5,
    `molasses ${validation.molassesPercent}`
  )
  assert.ok(
    validation.cottonseedPercent <= 15,
    `cottonseed ${validation.cottonseedPercent}`
  )
  assert.ok(validation.foragePercent >= 45)
  assert.ok(validation.forageNdfPercent >= 19)
  assert.ok(validation.saltPercent >= 0.4)
  assert.equal(validation.hasPremix, true)
  assert.ok(
    ration.some((component) => {
      const feed = library.find((item) => item.id === component.ingredientId)
      return feed !== undefined && isSaltFeed(feed)
    })
  )
  assert.ok(
    ration.some((component) => {
      const feed = library.find((item) => item.id === component.ingredientId)
      return feed !== undefined && isPremixFeed(feed)
    })
  )
  // أفضل من -6.8% طاقة و-1.9% بروتين قبل القيود والمكتبة
  assert.ok(
    validation.energyBalance > -6.8,
    `energy ${validation.energyBalance}`
  )
  assert.ok(
    validation.proteinBalance > -1.9,
    `protein ${validation.proteinBalance}`
  )
})

test("ΔBW ‏-0.5 يخصم نحو 1.45 UFL (0.5×2.89 NRC) دون ازدواج مع التعبئة", () => {
  // DIM بعيد: لا تعبئة تقديرية، فيظهر ائتمان الفقدان وحده
  const base = cow({ daysInMilk: 200, dailyMilkProduction: 30 })
  const without = calculateEnergyNeeds(base)
  const withLoss = calculateEnergyNeeds({
    ...base,
    dailyWeightChangeKg: -0.5,
  })
  assert.ok(Math.abs(without.total - withLoss.total - 1.445) < 0.01)

  // في بداية الحلب: ΔBW الصريح يلغي التعبئة التقديرية
  // تمامًا — الخصم ائتمان الفقدان وحده لا الأكبر بينهما
  const early = cow({})
  const earlyWithout = calculateEnergyNeeds(early)
  const earlyWithLoss = calculateEnergyNeeds({
    ...early,
    dailyWeightChangeKg: -0.5,
  })
  assert.ok(earlyWithout.mobilisation! > 1.445)
  assert.ok(
    Math.abs(earlyWithLoss.mobilisation! - 1.445) < 0.001
  )
  assert.ok(earlyWithLoss.total > earlyWithout.total)

  // صفر صريح: لا تعبئة إطلاقًا حتى في بداية الحلب
  const earlyZero = calculateEnergyNeeds({
    ...early,
    dailyWeightChangeKg: 0,
  })
  assert.equal(earlyZero.mobilisation, 0)

  // اكتساب صريح: كلفة مضافة وإلغاء التعبئة
  const withGain = calculateEnergyNeeds({
    ...early,
    dailyWeightChangeKg: 0.5,
  })
  assert.equal(withGain.mobilisation, 0)
  assert.ok(Math.abs(withGain.weightChangeAdjustment! - 1.505) < 0.01)
})

test("التحقق يحذّر عند تجاوز سقوف الدبس والنشا وغياب الملح والبريمكس", () => {
  const animal = cow({ dailyMilkProduction: 30, daysInMilk: 120 })
  const molasses = library.find((feed) => feed.id === "c11")
  const corn = library.find((feed) => feed.id === "c1")
  const forage = library.find((feed) => feed.id === "f2")
  assert.ok(molasses && corn && forage)
  const validation = validateRation(
    [animal],
    [
      { ingredientId: forage.id, quantity: 10 },
      { ingredientId: molasses.id, quantity: 3 },
      { ingredientId: corn.id, quantity: 8 },
    ],
    library
  )
  assert.ok(validation.molassesPercent > 5)
  assert.ok(
    validation.warnings.some((warning) => warning.includes("الدبس"))
  )
  assert.ok(
    validation.warnings.some((warning) =>
      warning.includes("ملح الطعام")
    )
  )
  assert.ok(
    validation.warnings.some((warning) =>
      warning.includes("بريمكس")
    )
  )
})

test("المكتبة الافتراضية: أعلاف قياسية وحقول نشا/سكريات/دهن", () => {
  const names = library.map((feed) => feed.nameFr ?? "").join(" | ")
  for (const expected of [
    "Maïs grain concassé",
    "Orge grain",
    "Pulpe de betterave déshydratée",
    "Son de blé",
    "Tourteau de soja",
    "Tourteau de colza",
    "Sel",
    "Prémix oligo-vitamines",
  ]) {
    assert.ok(names.includes(expected), expected)
  }
  const molasses = library.find((feed) => feed.id === "c11")
  assert.equal(molasses?.sugars, 64.1)
  const cotton = library.find((feed) => feed.id === "c8")
  assert.equal(cotton?.etherExtract, 3.0)
})
