import assert from "node:assert/strict"
import { test } from "node:test"
import { getAggregateNeeds } from "@/lib/nutrition/aggregate-needs"
import {
  calculateEnergyNeeds,
  calculateProteinNeeds,
} from "@/lib/nutrition/cow-needs"
import { calculatePreciseNeeds } from "@/lib/nutrition/production"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import type { Cow, FeedIngredient } from "@/types"

// تدقيق Lina-P1: بكرة أول إدرار، 540كغ، DIM90، حليب25،
// TB3.7 TP3.1، A2، note ولادة 3.5→BCS3، ΔBW +0.25.
const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]

const lina: Cow = {
  id: "lina",
  name: "Lina-P1",
  earTag: "2006",
  breed: "Holstein",
  birthDate: "2024-07-21",
  weight: 540,
  lactationNumber: 1,
  daysInMilk: 90,
  dailyMilkProduction: 25,
  milkFat: 3.7,
  milkProtein: 3.1,
  bodyConditionScore: 3,
  pregnancyStatus: "open",
  daysPregnant: 0,
  housingSystem: "A2",
  calvingBodyConditionScore: 3.5,
  potential305MilkKg: 7800,
  geneticIndex: 150,
  lastCalvingDate: "2026-09-21",
  dailyWeightChangeKg: 0.25,
}

test("ازدواج النمو: طاقة البكرة بالأكبر لا بالجمع، موحّدة مع PDI", () => {
  const energy = calculateEnergyNeeds(lina, {})
  // max(نمو أول إدرار 0.70، كلفة كسب 0.25×3.01=0.7525) = 0.7525
  assert.ok(Math.abs(energy.growth - 0.7525) < 0.001)
  assert.equal(energy.weightChangeAdjustment, 0)
  assert.equal(energy.growthGainMerged, true)
  // PR #27 قرار واحد: ΔBW ‏0.25 ≥ كغ نمو ضمني 0.233
  // ففرع الكسب للبندين: PDI ‏0.25×130=32.5 لا 55
  assert.ok(Math.abs(calculateProteinNeeds(lina).growth - 32.5) < 0.001)

  // بالغة ΔBW>0 بلا نمو أول إدرار: كلفة كسب فقط
  const adult = calculateEnergyNeeds(
    { ...lina, lactationNumber: 3, dailyWeightChangeKg: 0.3 },
    {}
  )
  assert.equal(adult.growth, 0)
  assert.ok(Math.abs((adult.weightChangeAdjustment ?? 0) - 0.903) < 0.001)
  assert.equal(adult.growthGainMerged, false)

  // بكرة بلا ΔBW: نمو أول إدرار فقط
  const noDelta = calculateEnergyNeeds(
    { ...lina, dailyWeightChangeKg: undefined },
    {}
  )
  assert.ok(Math.abs(noDelta.growth - 0.7) < 0.001)
  assert.equal(noDelta.growthGainMerged, false)
})

test("E التقديري بخشن نموذجي من المكتبة وموحّد بين الشاشات", () => {
  const needs = getAggregateNeeds([lina])
  // سيلاج عشب مخبري VEF=1.00/UFL=0.88 عند حليب25:
  // 0.94+4.6×0.025+3.4×0.055 = 1.242 (كان 0.94 بمركز TD)
  assert.equal(needs.correctionEEstimated, true)
  assert.ok(Math.abs((needs.energy.correctionE ?? 0) - 1.242) < 0.01)
  assert.ok(Math.abs(needs.energy.total - 17.68) < 0.02)
  // الاحتياجات الدقيقة (بطاقة الملخص) نفس الإجمالي شاملًا E
  assert.ok(
    Math.abs(calculatePreciseNeeds(lina).energy.total - needs.energy.total) <
      0.001
  )
  // options={} صراحة = لا E
  assert.equal(calculateEnergyNeeds(lina, {}).correctionE, 0)
})

test("المحسّن يستبدل خشنًا بمركّز عند العجز حتى أرضية 45%", () => {
  const ration = optimizeRation([lina], library)
  const v = validateRation([lina], ration, library)
  // قبل الاستبدال: خشن 52.2%، طاقة -7.8%، بروتين -7.5%
  assert.ok(v.foragePercent >= 45 && v.foragePercent < 50, `${v.foragePercent}`)
  assert.ok(v.forageNdfPercent >= 19, `${v.forageNdfPercent}`)
  assert.ok(v.energyBalance > -3, `${v.energyBalance}`)
  assert.ok(v.proteinBalance > -3, `${v.proteinBalance}`)
  assert.equal(v.isBalanced, true)
})
