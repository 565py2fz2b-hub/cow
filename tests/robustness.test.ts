import assert from "node:assert/strict"
import { test } from "node:test"

import {
  analyzeGroupAllotment,
  analyzeNutritionalGaps,
  calculatePreciseNeeds,
  calculateThreeFeedRation,
  optimizeRationAI,
  parseLocalDate,
  type ThreeFeedInput,
} from "@/lib/nutrition"
import { calculateAge } from "@/lib/utils"
import { withPinnedToday } from "./fixed-clock"
import { parseStoredValue } from "@/hooks/use-local-storage"
import {
  validateStoredCalves,
  validateStoredCows,
  validateStoredRations,
} from "@/lib/storage-schema"
import type { Cow, FeedIngredient } from "@/types"

function cow(overrides: Partial<Cow> = {}): Cow {
  return {
    id: "cow-1",
    name: "Test",
    earTag: "T-001",
    breed: "Holstein",
    birthDate: "2021-01-15",
    weight: 600,
    lactationNumber: 2,
    daysInMilk: 120,
    dailyMilkProduction: 20,
    milkFat: 4,
    milkProtein: 3.3,
    bodyConditionScore: 3,
    pregnancyStatus: "open",
    ...overrides,
  }
}

function feed(overrides: Partial<FeedIngredient> = {}): FeedIngredient {
  return {
    id: "feed-1",
    name: "Test feed",
    type: "forage",
    dryMatter: 88,
    crudeProtein: 12,
    digestibleProtein: 75,
    ufl: 0.85,
    ufv: 0.8,
    ndf: 45,
    adf: 28,
    calcium: 4,
    phosphorus: 2.5,
    magnesium: 1.5,
    potassium: 10,
    sodium: 1,
    fillValue: 1,
    price: 0.2,
    availability: 1000,
    ...overrides,
  }
}

function assertFiniteNumbers(value: unknown, path = "value"): void {
  if (typeof value === "number") {
    assert.ok(Number.isFinite(value), `${path} should be finite, got ${value}`)
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertFiniteNumbers(item, `${path}[${index}]`))
    return
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      assertFiniteNumbers(item, `${path}.${key}`)
    }
  }
}

test("group allotment warns about a heifer recorded as dry", () => {
  const analysis = analyzeGroupAllotment([
    cow({
      animalCategory: "heifer",
      isHeifer: true,
      pregnancyStatus: "dry",
      birthDate: "2023-01-15",
    }),
  ])

  assert.ok(
    analysis.warnings.some((warning) => warning.includes("عجلة مسجلة بحالة جفاف")),
    `expected dry-heifer warning, got: ${analysis.warnings.join(" | ")}`
  )
})

test("parseLocalDate rejects impossible calendar dates instead of rolling over", () => {
  assert.equal(parseLocalDate("2025-02-30"), null)
  assert.equal(parseLocalDate("2025-04-31"), null)
  assert.equal(parseLocalDate("2025-13-01"), null)
  assert.equal(parseLocalDate("not-a-date"), null)
  assert.equal(parseLocalDate("2024-02-29")?.getDate(), 29)
  // سجل أوزان العجول يُحفظ بصيغة ISO كاملة (toISOString) ويجب ألا يُستبعد
  const iso = parseLocalDate("2025-01-15T12:00:00.000Z")
  assert.ok(iso)
  assert.equal(iso.getHours(), 0)
})

test("calculateAge reports completed months/years and handles invalid dates", () => {
  withPinnedToday("2026-06-15", () => {
    // يوم الذكرى لم يحلّ بعد: 11 شهرًا ناقصة يومًا = 10 أشهر مكتملة
    assert.equal(calculateAge("2025-07-16"), "10 mois")
    assert.equal(calculateAge("2025-07-15"), "11 mois")
    assert.equal(calculateAge("2025-06-15"), "1 an")
    assert.equal(calculateAge("2024-06-15"), "2 ans")
    assert.equal(calculateAge("2999-01-01"), "—")
    assert.equal(calculateAge("2025-02-30"), "—")
  })
})

const threeFeedInput: ThreeFeedInput = {
  forageUFL: 0.8,
  forageVE: 1,
  foragePDIE: 70,
  forageCalcium: 4,
  foragePhosphorus: 2.5,
  substitutionRate: 0.44,
  concentrate1UFL: 1.1,
  concentrate1PDIE: 90,
  concentrate1Calcium: 1,
  concentrate1Phosphorus: 3,
  concentrate2UFL: 0.95,
  concentrate2PDIE: 220,
  concentrate2Calcium: 2,
  concentrate2Phosphorus: 6,
  besoinUF: 15,
  besoinPDI: 1400,
  capaciteIngestion: 17,
}

test("three-feed calculator rejects non-finite or non-positive needs/capacity", () => {
  for (const patch of [
    { capaciteIngestion: 0 },
    { capaciteIngestion: Number.NaN },
    { besoinUF: -5 },
    { besoinPDI: Number.POSITIVE_INFINITY },
    { forageUFL: Number.NaN },
    { substitutionRate: -0.2 },
    { concentrate1UFL: Number.NaN },
  ]) {
    const result = calculateThreeFeedRation({ ...threeFeedInput, ...patch })
    assert.equal(result.success, false, JSON.stringify(patch))
    assertFiniteNumbers(result)
  }
})

test("three-feed calculator still solves a valid ration", () => {
  const result = calculateThreeFeedRation(threeFeedInput)
  assert.equal(result.success, true)
  assert.ok(result.qiForage > 0)
  assertFiniteNumbers(result)
})

test("precise needs stay finite and non-negative for invalid cow inputs", () => {
  const needs = calculatePreciseNeeds(
    cow({
      weight: -600,
      dailyMilkProduction: -20,
      milkFat: Number.NaN,
      bodyConditionScore: Number.NaN,
    })
  )

  assertFiniteNumbers(needs)
  assert.ok(needs.energy.total >= 0)
  assert.ok(needs.protein.total >= 0)
  assert.ok(needs.energy.production >= 0)
  assert.ok(needs.protein.production >= 0)
})

test("nutritional gaps ignore invalid quantities and nutrient values", () => {
  const { gaps, recommendations } = analyzeNutritionalGaps(
    cow(),
    [
      { ingredientId: "feed-1", quantity: -5 },
      { ingredientId: "feed-2", quantity: Number.NaN },
      { ingredientId: "feed-3", quantity: 5 },
    ],
    [
      feed(),
      feed({ id: "feed-2" }),
      feed({ id: "feed-3", ufl: Number.NaN, digestibleProtein: -10, calcium: Number.POSITIVE_INFINITY }),
    ]
  )

  assertFiniteNumbers(gaps)
  assert.ok(gaps.dryMatter.provided >= 0)
  assert.ok(recommendations.every((line) => !line.includes("NaN") && !line.includes("Infinity")))
})

test("single-cow optimizer caps supplements by availability and emits finite quantities", () => {
  const ration = optimizeRationAI(cow({ dailyMilkProduction: 40 }), [
    feed({ id: "forage", type: "forage", availability: 100 }),
    feed({
      id: "grain",
      type: "concentrate",
      ufl: 1.1,
      digestibleProtein: 90,
      price: -0.1,
      availability: 100,
    }),
    feed({
      id: "mineral",
      type: "mineral",
      ufl: 0,
      digestibleProtein: 0,
      availability: 0.05,
    }),
  ])

  assertFiniteNumbers(ration)
  assert.ok(ration.every((component) => component.quantity > 0))
  const mineral = ration.find((component) => component.ingredientId === "mineral")
  assert.ok(!mineral || mineral.quantity <= 0.05)
})


test("stored data with wrong shape falls back instead of crashing the app", () => {
  for (const raw of ["{}", "null", '"x"', "123", "{oops", ""]) {
    assert.deepEqual(parseStoredValue(raw, [], validateStoredCows), [])
  }
  assert.deepEqual(parseStoredValue(null, [], validateStoredCows), [])
})

test("stored cows keep valid records and drop corrupt elements", () => {
  const valid = cow()
  const raw = JSON.stringify([
    valid,
    null,
    {},
    { ...valid, id: "bad-weight", weight: "heavy" },
    { ...valid, id: "bad-status", pregnancyStatus: "unknown" },
    { ...valid, id: "cow-2", daysPregnant: "260" },
  ])
  const parsed = parseStoredValue(raw, [], validateStoredCows)
  assert.deepEqual(parsed.map((item) => item.id), ["cow-1"])
})

test("stored rations/calves validators reject nested corruption", () => {
  assert.deepEqual(validateStoredRations([{ id: "r1", components: "nope" }]), [])
  assert.equal(validateStoredRations("{}"), null)
  assert.deepEqual(
    validateStoredCalves([
      {
        id: "c1",
        name: "Calf",
        breed: "Holstein",
        sex: "female",
        birthDate: "2025-01-01",
        birthWeight: 40,
        currentWeight: 80,
        targetWeight: 400,
        targetDailyGain: 0.8,
        healthStatus: "healthy",
        nutritionStandard: "INRA2018",
        weightHistory: [{ date: "2025-02-01T00:00:00.000Z", weight: "80" }],
        createdAt: "2025-01-01T00:00:00.000Z",
        updatedAt: "2025-01-01T00:00:00.000Z",
      },
    ]),
    []
  )
})
