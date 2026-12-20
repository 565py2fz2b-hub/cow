import assert from "node:assert/strict"
import { test } from "node:test"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import type { Cow, FeedIngredient } from "@/types"

// توازن المعادن في المحسّن: عقوبة تجاوز P/Mg/Ca أثناء
// البناء الجشع تفضّل مصادر أفقر بالفوسفور (ذرة/لب بنجر/
// صويا/شعير) على نخالة/رجيع/كسبة قطن، فلا تعود عليقة
// عالية الإنتاج متوازنة طاقة/بروتين وفائضة معادن.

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
    dailyWeightChangeKg: -0.5,
    ...overrides,
  }
}

test("مثال 680كغ/42كغ: P وMg وCa:P متوازنة دون كسر الطاقة/البروتين", () => {
  const animal = cow({})
  const ration = optimizeRation([animal], library)
  const validation = validateRation([animal], ration, library)

  // قبل العقوبة: P ‏+35.7%، Mg ‏+52.6%، Ca:P ‏1.50، غير متوازنة
  assert.ok(
    validation.phosphorusBalance <= 15,
    `phosphorus ${validation.phosphorusBalance}`
  )
  assert.ok(
    validation.phosphorusBalance >= -15,
    `phosphorus ${validation.phosphorusBalance}`
  )
  assert.ok(
    validation.magnesiumBalance <= 30,
    `magnesium ${validation.magnesiumBalance}`
  )
  assert.ok(
    validation.calciumToPhosphorus >= 1.8 &&
      validation.calciumToPhosphorus <= 2.2,
    `Ca:P ${validation.calciumToPhosphorus}`
  )
  assert.ok(
    Math.abs(validation.energyBalance) <= 3,
    `energy ${validation.energyBalance}`
  )
  assert.ok(
    Math.abs(validation.proteinBalance) <= 2,
    `protein ${validation.proteinBalance}`
  )
  assert.equal(validation.isBalanced, true)
  // القيود السابقة باقية
  assert.ok(validation.molassesPercent <= 5)
  assert.ok(validation.cottonseedPercent <= 15)
  assert.ok(validation.foragePercent >= 45)
  assert.ok(validation.forageNdfPercent >= 19)
})

test("مثالا 650/30كغ و640/18 حامل يبقيان متوازنين", () => {
  const examples = [
    cow({
      weight: 650,
      bodyConditionScore: 3,
      daysInMilk: 120,
      dailyMilkProduction: 30,
      milkFat: 3.5,
      milkProtein: 3.0,
      housingSystem: "A1",
      dailyWeightChangeKg: 0,
    }),
    cow({
      weight: 640,
      bodyConditionScore: 3.25,
      daysInMilk: 280,
      dailyMilkProduction: 18,
      milkFat: 4.5,
      milkProtein: 3.6,
      pregnancyStatus: "pregnant",
      daysPregnant: 225,
      housingSystem: "A1",
      dailyWeightChangeKg: 0.3,
    }),
  ]
  for (const animal of examples) {
    const ration = optimizeRation([animal], library)
    const validation = validateRation([animal], ration, library)
    assert.equal(
      validation.isBalanced,
      true,
      `milk ${animal.dailyMilkProduction}: ${validation.warnings.join("; ")}`
    )
    assert.ok(Math.abs(validation.energyBalance) <= 3)
    assert.ok(Math.abs(validation.proteinBalance) <= 2)
    assert.ok(validation.phosphorusBalance <= 15)
    assert.ok(validation.magnesiumBalance <= 30)
  }
})
