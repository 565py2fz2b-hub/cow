import assert from "node:assert/strict"
import { test } from "node:test"
import { getAggregateNeeds } from "@/lib/nutrition/aggregate-needs"
import {
  calculateIntakeCapacityUEL,
  calculateMineralNeeds,
  getEarlyLactationIntakeFactor,
  getMagnesiumFractionOfDmi,
} from "@/lib/nutrition/cow-needs"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import type { Cow, FeedIngredient } from "@/types"

// ملاحظات Amal الميدانية: عليقة 21.59كغ MS عند DIM21
// متفائلة حظيريًا (NRC توقعت 19.0)، وعرض «طاقة +20%»
// مقابل الصافي مربك، وتنبيه قرب الولادة ≤3 أيام، وتأكيد
// شمول الجافة البالغة برفع Mg.
const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]

const amal: Cow = {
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
  potential305MilkKg: 10500,
  lastCalvingDate: "2026-11-29",
}

test("عامل IL المنشور مطبّعًا عند أسبوع8: ~0.764 عند الولادة، ~0.888 عند DIM21، 1 من DIM56 (PR26)", () => {
  assert.ok(
    Math.abs(
      getEarlyLactationIntakeFactor({ ...amal, daysInMilk: 0 }) -
        0.764
    ) < 0.002
  )
  assert.ok(
    Math.abs(getEarlyLactationIntakeFactor(amal) - 0.888) < 0.002
  )
  assert.equal(
    getEarlyLactationIntakeFactor({ ...amal, daysInMilk: 56 }),
    1
  )
  assert.equal(
    getEarlyLactationIntakeFactor({ ...amal, daysInMilk: 120 }),
    1
  )
  // الجافة والعجلة لا عامل لهما
  assert.equal(
    getEarlyLactationIntakeFactor({
      ...amal,
      animalCategory: "dryCow",
      pregnancyStatus: "dry",
      dailyMilkProduction: 0,
      daysInMilk: 0,
    }),
    1
  )
  // CI عند DIM21 أخفض بنحو 11.2% من قيمته بلا عامل (DIM56)
  const ci21 = calculateIntakeCapacityUEL(amal)
  const ci56 = calculateIntakeCapacityUEL({
    ...amal,
    daysInMilk: 56,
  })
  assert.ok(Math.abs(ci21 / ci56 - 0.888) < 0.002)
  assert.ok(ci21 > 16.2 && ci21 < 16.9, `CI ${ci21}`)
})

test("Amal: عليقة واقعية ~19.6كغ وعرض مقابل الإجمالي لا الصافي", () => {
  const ration = optimizeRation([amal], library)
  const validation = validateRation([amal], ration, library)
  assert.ok(
    validation.totalDM > 19 && validation.totalDM < 20.5,
    `DM ${validation.totalDM}`
  )
  assert.equal(validation.isBalanced, true)
  // النسبة المعروضة مقابل الإجمالي سالبة (عجز متبقٍّ)،
  // لا +20% مقابل الصافي
  assert.ok(validation.energyBalanceVsGrossPercent < 0)
  assert.ok(
    Math.abs(
      validation.energyBalanceVsGrossPercent -
        ((validation.totalUFL - validation.grossEnergyNeed) /
          validation.grossEnergyNeed) *
          100
    ) < 0.01
  )
  // بلا تعبئة تتطابق النسبتان
  const late = validateRation(
    [{ ...amal, daysInMilk: 120 }],
    ration,
    library
  )
  assert.ok(
    Math.abs(
      late.energyBalanceVsGrossPercent - late.energyBalance
    ) < 0.01
  )
})

test("Bella DIM45: أثر IL صغير وتبقى متوازنة", () => {
  const bella: Cow = {
    ...amal,
    id: "bella",
    name: "Bella-J",
    breed: "Jersey",
    birthDate: "2021-11-15",
    weight: 450,
    daysInMilk: 45,
    dailyMilkProduction: 20,
    milkFat: 5.2,
    milkProtein: 3.8,
    bodyConditionScore: 3,
    housingSystem: "A3",
    calvingBodyConditionScore: 3.25,
    potential305MilkKg: 6500,
    dailyWeightChangeKg: 0,
  }
  assert.ok(
    Math.abs(getEarlyLactationIntakeFactor(bella) - 0.974) < 0.002
  )
  const validation = validateRation(
    [bella],
    optimizeRation([bella], library),
    library
  )
  assert.equal(validation.isBalanced, true)
  assert.ok(validation.energyBalance > -3)
})

test("تنبيه قرب الولادة ≤3 أيام للجافة/العجلة ≥277 يوم حمل", () => {
  const dryClose: Cow = {
    ...amal,
    id: "dry",
    name: "Dry-Close",
    animalCategory: "dryCow",
    pregnancyStatus: "dry",
    dailyMilkProduction: 0,
    daysInMilk: 0,
    daysPregnant: 278,
  }
  const near = validateRation(
    [dryClose],
    optimizeRation([dryClose], library),
    library
  )
  assert.ok(near.warnings.some((w) => w.includes("قرب الولادة")))

  const heiferClose: Cow = {
    ...dryClose,
    id: "heifer",
    animalCategory: "heifer",
    isHeifer: true,
    pregnancyStatus: "pregnant",
    lactationNumber: 0,
    daysPregnant: 277,
  }
  const heiferNear = validateRation(
    [heiferClose],
    optimizeRation([heiferClose], library),
    library
  )
  assert.ok(
    heiferNear.warnings.some((w) => w.includes("قرب الولادة"))
  )

  // عند 260 يومًا لا تنبيه قرب ولادة
  const earlier = validateRation(
    [{ ...dryClose, daysPregnant: 260 }],
    optimizeRation([{ ...dryClose, daysPregnant: 260 }], library),
    library
  )
  assert.ok(!earlier.warnings.some((w) => w.includes("قرب الولادة")))
})

test("رفع Mg يشمل الجافة البالغة: far-off ‏0.22% وclose-up ‏0.35%", () => {
  const dryFar: Cow = {
    ...amal,
    animalCategory: "dryCow",
    pregnancyStatus: "dry",
    dailyMilkProduction: 0,
    daysInMilk: 0,
    daysPregnant: 220,
  }
  const dryClose: Cow = { ...dryFar, daysPregnant: 265 }
  assert.equal(getMagnesiumFractionOfDmi(dryFar), 0.0022)
  assert.equal(getMagnesiumFractionOfDmi(dryClose), 0.0035)
  const farMg = calculateMineralNeeds(dryFar).magnesium
  const closeMg = calculateMineralNeeds(dryClose).magnesium
  // لا عودة لرقم 11غ المنخفض: كلاهما فوق 25غ والتحضير أعلى
  assert.ok(farMg > 25, `far Mg ${farMg}`)
  assert.ok(closeMg > farMg, `close Mg ${closeMg} vs ${farMg}`)
  const needs = getAggregateNeeds([dryClose])
  assert.ok(needs.minerals.magnesium > 35)
})
