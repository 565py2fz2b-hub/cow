import assert from "node:assert/strict"
import { test } from "node:test"
import {
  calculateAbsorbableMineralNeeds,
  calculateCorrectionE,
  calculateEnergyNeeds,
  calculateMobilisation,
} from "@/lib/nutrition/cow-needs"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { calculateActualIntakeCapacity } from "@/lib/nutrition/ration-totals"
import type { Cow, FeedIngredient } from "@/types"

// حزمة «منهجية الدروس الجامعية» (Agabriel 2007):
// تعبئة احتياطي، تصحيح E، إسكان A1/A2/A3، Ca_abs/P_abs،
// bilan PDIN/PDIE، واستبدال مركّز–خشن.
// المرجع: docs/td-rationnement-analysis.md وdocs/ingestibilite-analysis.md

function cow(overrides: Partial<Cow>): Cow {
  return {
    id: "cow",
    name: "Cow",
    earTag: "T-001",
    breed: "Holstein",
    birthDate: "2020-01-15",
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

function feed(overrides: Partial<FeedIngredient>): FeedIngredient {
  return {
    id: "feed",
    name: "Feed",
    type: "forage",
    dryMatter: 85,
    crudeProtein: 12,
    digestibleProtein: 90,
    ufl: 0.85,
    ufv: 0.8,
    ndf: 50,
    adf: 30,
    calcium: 6,
    phosphorus: 3,
    magnesium: 1.5,
    potassium: 18,
    sodium: 0.5,
    fillValue: 1,
    price: 0.15,
    availability: 1000,
    ...overrides,
  }
}

function near(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: actual ${actual.toFixed(3)} vs expected ${expected} (±${tol})`
  )
}

// بقرة TD: primipare 32 شهرًا، 600 كغ، أسبوع 3، 25 كغ TB40/TP34،
// note ولادة 3، حظيرة حرة A2، كامن 7000/305
const tdCow = cow({
  birthDate: "2023-04-15",
  weight: 600,
  lactationNumber: 1,
  daysInMilk: 21,
  dailyMilkProduction: 25,
  milkFat: 4.0,
  milkProtein: 3.4,
  housingSystem: "A2",
  calvingBodyConditionScore: 3,
  potential305MilkKg: 7000,
  lastCalvingDate: "2025-12-25",
})

const tdHay = feed({
  id: "hay",
  name: "Foin PP demi-montagne",
  digestibleProtein: 97,
  pdin: 96,
  ufl: 0.82,
  calciumAbsorbable: 1.4,
  phosphorusAbsorbable: 1.4,
  fillValue: 0.98,
})

const tdTriticale = feed({
  id: "trit",
  name: "Triticale",
  type: "concentrate",
  digestibleProtein: 96,
  pdin: 72,
  ufl: 1.16,
  calciumAbsorbable: 0.5,
  phosphorusAbsorbable: 3.0,
  fillValue: 0.85,
})

test("TD: تعبئة 4.2 وتصحيح E ‏0.94 وصيانة A2 ‏5.5", () => {
  near(calculateMobilisation(tdCow), 4.2, 0.01, "mobilisation")
  near(calculateCorrectionE(tdCow, 0.98, 0.82), 0.94, 0.02, "correction E")

  const energy = calculateEnergyNeeds(tdCow, {
    forageFillValue: 0.98,
    forageUfl: 0.82,
  })
  near(energy.maintenance, 5.5, 0.01, "maintenance A2")
  near(energy.correctionE ?? 0, 0.94, 0.02, "E in needs")
  near(energy.mobilisation ?? 0, 4.2, 0.01, "mobilisation in needs")
  // الأستاذ 13.24؛ التطبيق 13.84 والفرق نمو primipare ‏0.35
  // وطاقة إنتاج بمعادلة TB/TP ‏11.25 مقابل جدول 11.0
  near(energy.total, 13.84, 0.05, "total to cover")
})

test("TD: bilan يقترب من الأستاذ — طاقة شبه متوازنة وPDIN محدِّد وCa_abs ناقص", () => {
  const v = validateRation(
    [tdCow],
    [
      { ingredientId: "hay", quantity: 10.6 },
      { ingredientId: "trit", quantity: 4.4 },
    ],
    [tdHay, tdTriticale]
  )

  near(v.totalUFL, 13.79, 0.02, "apports UFL")
  // كان −16.9% قبل الحزمة؛ الآن −0.3% (الأستاذ +0.55 UFL)
  assert.ok(
    v.energyBalance > -1 && v.energyBalance < 5,
    `energy balance ${v.energyBalance.toFixed(2)}%`
  )
  near(v.totalPDIN ?? 0, 1335, 2, "apports PDIN")
  near(v.totalPDIE, 1450, 2, "apports PDIE")
  assert.equal(v.limitingProteinSource, "PDIN")
  assert.ok((v.pdinBalance ?? 0) < -20, "PDIN deficit")
  near(v.totalCalciumAbsorbable ?? 0, 17.0, 0.2, "apports Ca_abs")
  near(v.totalPhosphorusAbsorbable ?? 0, 28.0, 0.2, "apports P_abs")
  assert.ok((v.calciumAbsorbableBalance ?? 0) < -50, "Ca_abs deficit")
  assert.equal(v.isBalanced, false)
  assert.ok(v.warnings.some((w) => w.includes("PDIN المحدِّد")))
  assert.ok(v.warnings.some((w) => w.includes("Ca_abs")))
})

test("احتياجات Ca_abs/P_abs قريبة من TD مع بند نمو primipare", () => {
  const needs = calculateAbsorbableMineralNeeds(tdCow)
  // الأستاذ Ca_abs ‏46.7 وP_abs ‏37.0؛ التطبيق يضيف نموًا
  // امتصاصيًا وصيانة بـMSI المتوقعة بدل MSI الجدول 16 كغ
  near(needs.production.calciumAbsorbable, 31.25, 0.1, "Ca_abs production")
  near(needs.production.phosphorusAbsorbable, 22.5, 0.1, "P_abs production")
  near(needs.calciumAbsorbable, 49.0, 1.5, "Ca_abs total")
  near(needs.phosphorusAbsorbable, 40.5, 1.5, "P_abs total")
})

test("إسكان A1 افتراضي لا يغير القديم، وA2/A3 يرفعان الصيانة", () => {
  const base = calculateEnergyNeeds(cow({ weight: 600, daysInMilk: 200 }))
  near(base.maintenance, 5.0, 0.01, "A1 default")
  const a2 = calculateEnergyNeeds(
    cow({ weight: 600, daysInMilk: 200, housingSystem: "A2" })
  )
  near(a2.maintenance, 5.5, 0.01, "A2")
  const a3 = calculateEnergyNeeds(
    cow({ weight: 600, daysInMilk: 200, housingSystem: "A3" })
  )
  near(a3.maintenance, 6.0, 0.01, "A3")
})

test("تعبئة الاحتياطي تتناقص للصفر بعد الأسبوع 12 وللجافة", () => {
  const early = calculateMobilisation(
    cow({ daysInMilk: 21, potential305MilkKg: 7000 })
  )
  const late = calculateMobilisation(
    cow({ daysInMilk: 70, potential305MilkKg: 7000 })
  )
  assert.ok(early > late && late > 0, `${early} > ${late} > 0`)
  assert.equal(
    calculateMobilisation(cow({ daysInMilk: 90, potential305MilkKg: 7000 })),
    0
  )
  assert.equal(
    calculateMobilisation(
      cow({ pregnancyStatus: "dry", dailyMilkProduction: 0, daysInMilk: 21 })
    ),
    0
  )
})

test("استبدال: مثال درس ingestibilité يعطي خشن 15.3 ومجموع 19.9", () => {
  const forage = feed({
    id: "f",
    name: "Foin",
    fillValue: 1.05,
    substitutionRate: 0.4,
  })
  const concentrate = feed({
    id: "c",
    name: "Concentré",
    type: "concentrate",
    fillValue: 0.85,
  })
  const capacity = calculateActualIntakeCapacity(
    18,
    [
      { ingredientId: "f", quantity: 15.3 },
      { ingredientId: "c", quantity: 4.6 },
    ],
    [forage, concentrate]
  )
  near(capacity.forageCapacityKg, 15.3, 0.05, "forage capacity")
  near(capacity.actualCapacityKg, 19.9, 0.05, "total capacity")
  near(capacity.substitutionRate, 0.4, 0.001, "Sg")
})

test("غياب PDIN/Ca_abs يصرّح بفحص ناقص ولا يخترع قيمًا", () => {
  const v = validateRation(
    [cow({})],
    [{ ingredientId: "f", quantity: 15 }],
    [feed({ id: "f", name: "Foin" })]
  )
  assert.equal(v.totalPDIN, null)
  assert.equal(v.totalCalciumAbsorbable, null)
  assert.ok(v.dataQualityNotices.some((w) => w.includes("فحص PDIN/PDIE ناقص")))
  assert.ok(v.dataQualityNotices.some((w) => w.includes("فحص Ca_abs/P_abs ناقص")))
})

test("مثال عالي الإنتاج 680كغ/42كغ DIM60 حظيرة حرة", () => {
  const hi = cow({
    weight: 680,
    daysInMilk: 60,
    dailyMilkProduction: 42,
    milkFat: 4.2,
    milkProtein: 3.4,
    bodyConditionScore: 2.75,
    housingSystem: "A2",
  })
  const energy = calculateEnergyNeeds(hi, {}) // بلا E صراحة
  near(energy.maintenance, 6.03, 0.02, "maintenance A2")
  near(energy.production, 19.36, 0.02, "production")
  // كامن مقدّر 42×240=10080، أسبوع 8.6، BCS ‏2.75
  near(energy.mobilisation ?? 0, 2.81, 0.1, "mobilisation")
  near(energy.total, 22.58, 0.1, "total without correction E")
  const absorbable = calculateAbsorbableMineralNeeds(hi)
  near(absorbable.production.calciumAbsorbable, 52.5, 0.1, "Ca_abs prod")
  near(absorbable.production.phosphorusAbsorbable, 37.8, 0.1, "P_abs prod")
})
