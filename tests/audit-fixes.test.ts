import assert from "node:assert/strict"
import { test } from "node:test"

import { POST as rationUpdatePOST } from "@/app/api/ration/update/route"
import { extractRationAction } from "@/lib/ai/ration-action"
import { parseRationReviewResponse } from "@/lib/ai/ration-review"
import {
  analyzeNutritionalGaps,
  calculateCalfMineralNeeds,
  calculateEnergyNeeds,
  calculateMineralNeeds,
  calculatePreciseNeeds,
  calculateThreeFeedRation,
  clampNumber,
  getAggregateNeeds,
  getLactationStage,
  getSafeNonNegativeNumber,
  optimizeRation,
  type ThreeFeedInput,
} from "@/lib/nutrition"
import type { Calf, Cow, FeedIngredient } from "@/types"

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
    digestibleProtein: 80,
    ufl: 0.85,
    ufv: 0.8,
    ndf: 35,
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

async function postRation(body: unknown) {
  const response = await rationUpdatePOST(
    new Request("http://localhost/api/ration/update", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  )
  return { status: response.status, data: await response.json() }
}

const rationBody = {
  action: "create_ration",
  name: "Test ration",
  targetGroup: "cow-1",
  components: [{ ingredientId: "feed-1", quantity: 10 }],
  feedLibrary: [feed()],
  currentRations: [],
  energyNeeds: { maintenance: 5, production: 3.5, pregnancy: 0, growth: 0, total: 8.5 },
  proteinNeeds: { maintenance: 400, production: 400, pregnancy: 0, growth: 0, total: 800 },
  milkProduction: 20,
}

test("API ration PDI uses g/kg DM without a spurious x10", async () => {
  const { status, data } = await postRation(rationBody)
  assert.equal(status, 200)
  assert.equal(data.ration.totalPDI, 800)
  assert.ok(!data.ration.warnings.some((w: string) => w.includes("PDI يتجاوز")))
})

test("API ration is not balanced when needs are unknown", async () => {
  const { data } = await postRation({
    ...rationBody,
    energyNeeds: undefined,
    proteinNeeds: undefined,
  })
  assert.equal(data.ration.isBalanced, false)
})

test("API ration rejects overflow quantities and malformed JSON as 400", async () => {
  const overflow = await postRation({
    ...rationBody,
    components: [{ ingredientId: "feed-1", quantity: 1e308 }],
    feedLibrary: [feed({ ufl: 1e308 })],
  })
  assert.ok(overflow.status >= 400)
  assert.notEqual(overflow.data.ration?.totalUFL, null)

  const malformed = await postRation("not-json")
  assert.equal(malformed.status, 400)
  assert.equal(malformed.data.details, undefined)
})

test("API ration drops corrupt current rations and duplicate ids", async () => {
  const validRation = {
    id: "r1",
    name: "Old",
    targetGroup: "cow-1",
    components: [{ ingredientId: "feed-1", quantity: 5 }],
    totalDryMatter: 5,
    totalUFL: 4.25,
    totalPDI: 400,
    totalNDF: 35,
    totalCalcium: 20,
    totalPhosphorus: 12.5,
    energyNeeds: { maintenance: 5, production: 0, pregnancy: 0, growth: 0, total: 5 },
    proteinNeeds: { maintenance: 400, production: 0, pregnancy: 0, growth: 0, total: 400 },
    isBalanced: false,
    warnings: [],
    recommendations: [],
    costPerDay: 1,
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
  }
  const { data } = await postRation({
    ...rationBody,
    currentRations: [
      validRation,
      { ...validRation, name: "Duplicate" },
      { id: "bad", name: "Bad", components: [], totalPDI: "boom" },
      null,
    ],
  })
  const ids = data.rations.map((ration: { id: string }) => ration.id)
  assert.deepEqual(ids.filter((id: string) => id === "r1").length, 1)
  assert.ok(!ids.includes("bad"))
})

test("ration action parser rejects unknown actions and id-less update/delete", () => {
  const wrap = (obj: unknown) =>
    `text <RATION_ACTION>${JSON.stringify(obj)}</RATION_ACTION>`
  assert.equal(
    extractRationAction(wrap({ action: "delete", name: "x", targetGroup: "y", canSave: true })).proposal,
    null
  )
  assert.equal(
    extractRationAction(
      wrap({
        action: "update_ration",
        name: "x",
        targetGroup: "y",
        canSave: true,
        components: [{ ingredientId: "f", quantity: 1 }],
      })
    ).proposal,
    null
  )
  assert.equal(
    extractRationAction(wrap({ action: "delete_ration", name: "x", canSave: true })).proposal,
    null
  )
})

test("ration action parser strips all blocks and flags dropped components", () => {
  const block = (quantity: unknown) =>
    `<RATION_ACTION>${JSON.stringify({
      action: "create_ration",
      name: "x",
      targetGroup: "y",
      canSave: true,
      components: [
        { ingredientId: "f1", quantity: 5 },
        { ingredientId: "f2", quantity },
      ],
    })}</RATION_ACTION>`
  const result = extractRationAction(`hello ${block("5")} middle ${block(2)} tail`)
  assert.ok(!result.displayText.includes("RATION_ACTION"))
  assert.ok(!result.displayText.includes("ingredientId"))
  assert.equal(result.proposal?.canSave, false)
  assert.ok(result.proposal?.warnings.some((w) => w.includes("مكون")))
})

test("ration review response validates every ration element", () => {
  assert.equal(
    parseRationReviewResponse({
      success: true,
      action: "create_ration",
      message: "ok",
      rations: [null],
    }),
    null
  )
})

test("precise needs match cow-needs for dry cows and extreme BCS", () => {
  for (const animal of [
    cow({ pregnancyStatus: "dry", dailyMilkProduction: 20 }),
    cow({ bodyConditionScore: 5 }),
    cow({ animalCategory: "heifer", isHeifer: true, dailyMilkProduction: 20 }),
  ]) {
    const precise = calculatePreciseNeeds(animal)
    const shared = calculateEnergyNeeds(animal)
    assert.equal(precise.energy.total, shared.total)
    assert.equal(precise.energy.production, shared.production)
  }
})

const threeFeed: ThreeFeedInput = {
  forageUFL: 0.8,
  forageVE: 1,
  foragePDIE: 80,
  forageCalcium: 4,
  foragePhosphorus: 2.5,
  substitutionRate: 0.44,
  concentrate1UFL: 1.2,
  concentrate1PDIE: 60,
  concentrate1Calcium: 1,
  concentrate1Phosphorus: 3,
  concentrate2UFL: 1.18,
  concentrate2PDIE: 50,
  concentrate2Calcium: 2,
  concentrate2Phosphorus: 6,
  besoinUF: 14,
  besoinPDI: 1500,
  capaciteIngestion: 15,
}

test("three-feed similar-UF case with weaker C2 protein does not explode", () => {
  const result = calculateThreeFeedRation(threeFeed)
  assert.ok(result.qiConcentrate1 < 20, `qiC1=${result.qiConcentrate1}`)
  assert.ok(result.warnings.length > 0)
})

test("optimizer does not use supplements as bulk protein/energy", () => {
  const ration = optimizeRation(
    [cow({ dailyMilkProduction: 40 })],
    [
      feed({ id: "forage", type: "forage" }),
      feed({ id: "yeast", type: "supplement", digestibleProtein: 400, ufl: 1.2, price: 0.01 }),
      feed({ id: "fat", type: "supplement", digestibleProtein: 0, ufl: 2.5, price: 0.01 }),
    ]
  )
  for (const component of ration) {
    if (component.ingredientId === "yeast" || component.ingredientId === "fat") {
      assert.ok(component.quantity <= 0.5, `${component.ingredientId}=${component.quantity}`)
    }
  }
})

test("pregnant heifer minerals include pregnancy; close-up override respects known days", () => {
  const late = calculateMineralNeeds(
    cow({ animalCategory: "heifer", isHeifer: true, pregnancyStatus: "pregnant", daysPregnant: 270, weight: 600 })
  )
  const early = calculateMineralNeeds(
    cow({ animalCategory: "heifer", isHeifer: true, pregnancyStatus: "pregnant", daysPregnant: 100, weight: 600 })
  )
  assert.ok(late.calcium > early.calcium)

  const overrideEarly = calculateEnergyNeeds(
    cow({ pregnancyStatus: "dry", daysPregnant: 100, dryPhaseOverride: "close-up" })
  )
  assert.ok(overrideEarly.pregnancy < 2.6)
})

test("numeric helpers, null entries, stage, calf standard robustness", () => {
  assert.equal(clampNumber(Number.NaN, 0, 100), 0)
  assert.equal(getSafeNonNegativeNumber(-5, 40), 40)
  assert.doesNotThrow(() => getAggregateNeeds([null as unknown as Cow]))
  assert.doesNotThrow(() =>
    analyzeNutritionalGaps(cow(), [null as never], [null as never])
  )
  assert.equal(
    getLactationStage(cow({ animalCategory: "dryCow", pregnancyStatus: "pregnant", daysInMilk: 10 })),
    "DRY"
  )

  const calf = {
    id: "c1",
    name: "Calf",
    breed: "Holstein",
    sex: "female",
    birthDate: "invalid",
    birthWeight: 40,
    currentWeight: 0,
    targetWeight: 400,
    targetDailyGain: 0.8,
    healthStatus: "healthy",
    nutritionStandard: "XYZ",
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
  } as unknown as Calf
  const minerals = calculateCalfMineralNeeds(calf)
  assert.equal(minerals.total.calcium, 0)
})
