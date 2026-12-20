import assert from "node:assert/strict"
import { test } from "node:test"
import {
  calculateEnergyNeeds,
  calculateProteinNeeds,
  calculateMineralNeeds,
  calculateIntakeCapacityUEL,
} from "@/lib/nutrition/cow-needs"
import { validateRation } from "@/lib/nutrition/ration-validation"
import type { Cow, FeedIngredient } from "@/types"

// المرحلة 1 من خطة تدقيق INRA 2018 (docs/inra-2018-gap-audit.md):
// طاقة حليب بتصحيح TB/TP متماثل، بروتين حليب من TP الحقيقي
// بكفاءة effPDI ثابتة 0.64، حد أدنى عملي للمغنيسيوم وفحصه في
// التحقق، وسعة استهلاك CI بصيغة INRA 2018 المنشورة مع Ind_PDI.

function cow(overrides: Partial<Cow>): Cow {
  return {
    id: "cow",
    name: "Cow",
    earTag: "T-001",
    breed: "Holstein",
    // بالغة تمامًا: Ind_mat ≈ 1 في اختبار CI
    birthDate: "2015-01-15",
    weight: 650,
    lactationNumber: 3,
    daysInMilk: 120,
    dailyMilkProduction: 30,
    milkFat: 3.5,
    milkProtein: 3.0,
    bodyConditionScore: 3,
    pregnancyStatus: "open",
    ...overrides,
  }
}

function near(
  actual: number,
  expected: number,
  tolerance: number,
  label: string
) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}: actual ${actual.toFixed(2)} vs expected ${expected} (±${tolerance})`
  )
}

test("المثال المرجعي 650كغ/30كغ/دهن3.5/بروتين3.0: طاقة وبروتين ومغنيسيوم مصححة", () => {
  const c = cow({})
  const energy = calculateEnergyNeeds(c, {}) // بلا E صراحة: مجموع البنود الأساسية
  // UFL/kg = 0.44 + 0.0055×(35−40) + 0.0033×(30−31) = 0.4092
  near(energy.production, 12.28, 0.02, "UFL production")
  near(energy.maintenance, 5.3, 0.01, "UFL maintenance")
  near(energy.total, 17.58, 0.02, "UFL total")

  const protein = calculateProteinNeeds(c)
  // PDI إنتاج = 30 × 30 ÷ 0.64 = 1406
  near(protein.production, 1406, 2, "PDI production")
  near(protein.total, 1824, 3, "PDI total")

  const minerals = calculateMineralNeeds(c)
  // حد أدنى عملي 0.20% من DMI المتوقع (≈22.4 كغ) ≈ 44.7 غ
  assert.ok(
    minerals.magnesium >= 40,
    `Mg ${minerals.magnesium} g`
  )
})

test("تصحيح الدهن متماثل: 5% يرفع و3.5% ينقّص عن 13.2", () => {
  const low = calculateEnergyNeeds(cow({ milkFat: 3.5 }))
  const high = calculateEnergyNeeds(
    cow({ milkFat: 5.0, milkProtein: 3.1 })
  )
  assert.ok(low.production < 13.2)
  assert.ok(high.production > 13.2)
  // دهن 5% وبروتين مرجعي: (0.44+0.0055×10)×30 = 14.85
  near(high.production, 14.85, 0.02, "UFL at 5% fat")
})

test("غياب/فساد الدهن والبروتين يرجع للافتراضي TB=40 وTP=31", () => {
  const missing = calculateEnergyNeeds(
    cow({ milkFat: 0, milkProtein: 0 })
  )
  near(missing.production, 13.2, 0.01, "UFL default")
  const missingProtein = calculateProteinNeeds(
    cow({ milkProtein: Number.NaN })
  )
  // 30 × 31 ÷ 0.64 = 1453
  near(missingProtein.production, 1453, 2, "PDI default")
  const corrupt = calculateEnergyNeeds(
    cow({ milkFat: 99, milkProtein: -1 })
  )
  near(corrupt.production, 13.2, 0.01, "UFL corrupt")
})

test("CI بصيغة INRA 2018: المثال المرجعي = 17.8 UEL دون نسبة عليقة", () => {
  // [14.25 + 0.015×50 + 0.11×30 + (2.5−3)] × 1 × 1 × 1 = 17.8
  near(
    calculateIntakeCapacityUEL(cow({})),
    17.8,
    0.01,
    "CI 2018"
  )
})

test("فحص المغنيسيوم في التحقق: عليقة فقيرة Mg تُنبَّه ولا تتوازن", () => {
  const feed: FeedIngredient = {
    id: "hay",
    name: "Hay",
    type: "forage",
    dryMatter: 88,
    crudeProtein: 12,
    digestibleProtein: 75,
    ufl: 0.85,
    ufv: 0.8,
    ndf: 45,
    adf: 28,
    calcium: 8,
    phosphorus: 4,
    magnesium: 0.5,
    potassium: 10,
    sodium: 1,
    fillValue: 1.0,
    price: 0.18,
    availability: 1000,
  }
  const result = validateRation(
    [cow({})],
    [{ ingredientId: "hay", quantity: 20 }],
    [feed]
  )
  near(result.totalMagnesium, 10, 0.01, "total Mg")
  assert.ok(result.magnesiumBalance < -10)
  assert.ok(
    result.warnings.some((w) => w.includes("المغنيسيوم")),
    `warnings: ${result.warnings.join(" | ")}`
  )
  assert.equal(result.isBalanced, false)
})
