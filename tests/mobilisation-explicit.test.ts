import assert from "node:assert/strict"
import { test } from "node:test"
import { calculateEnergyNeeds } from "@/lib/nutrition/cow-needs"
import type { Cow } from "@/types"

// ΔBW الصريح يلغي التعبئة التقديرية تمامًا.
// الخلل السابق: max(تقديرية، ائتمان فقدان) ضخّم الخصم —
// مثال 680/42 DIM60 فقدان -0.5 أعطى 2.81 بدل ائتمانه الصريح وحده.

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

test("فقدان صريح -0.5: تعبئة 1.445 بالضبط (0.5×2.89) لا 2.81", () => {
  const energy = calculateEnergyNeeds(
    cow({ dailyWeightChangeKg: -0.5 })
  )
  assert.ok(
    Math.abs((energy.mobilisation ?? 0) - 1.445) < 0.001,
    `mobilisation ${energy.mobilisation}`
  )
})

test("صفر صريح عند DIM21 إنتاج عالٍ: لا تعبئة", () => {
  const energy = calculateEnergyNeeds(
    cow({ daysInMilk: 21, dailyWeightChangeKg: 0 })
  )
  assert.equal(energy.mobilisation, 0)
})

test("غياب الحقل: التعبئة التقديرية تبقى (مثال TD ‏4.2)", () => {
  const tdCow = cow({
    weight: 600,
    lactationNumber: 1,
    daysInMilk: 21,
    dailyMilkProduction: 25,
    milkFat: 4.0,
    milkProtein: 3.4,
    bodyConditionScore: 3,
    calvingBodyConditionScore: 3,
    potential305MilkKg: 7000,
    housingSystem: "A2",
    birthDate: "2023-06-15",
  })
  const energy = calculateEnergyNeeds(tdCow)
  assert.ok(
    Math.abs((energy.mobilisation ?? 0) - 4.2) < 0.01,
    `mobilisation ${energy.mobilisation}`
  )
})

test("كسب صريح +0.3: كلفة كسب بلا تعبئة", () => {
  const energy = calculateEnergyNeeds(
    cow({ dailyWeightChangeKg: 0.3 })
  )
  assert.equal(energy.mobilisation, 0)
  assert.ok(
    Math.abs((energy.weightChangeAdjustment ?? 0) - 0.903) <
      0.001
  )
})
