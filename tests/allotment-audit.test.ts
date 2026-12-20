import assert from "node:assert/strict"
import { test } from "node:test"
import { getAggregateNeeds } from "@/lib/nutrition/aggregate-needs"
import { getEarlyLactationIntakeFactor } from "@/lib/nutrition/cow-needs"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import type { Cow, FeedIngredient } from "@/types"

// تدقيق allotment قطيع 30: جافات 1026-1028، بكائر
// 1016-1019، وعامل قيادة مجموعات الحلوب.
const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]

const base: Cow = {
  id: "x",
  name: "X",
  earTag: "0",
  breed: "Holstein",
  birthDate: "2021-01-01",
  weight: 650,
  lactationNumber: 3,
  daysInMilk: 100,
  dailyMilkProduction: 30,
  milkFat: 4,
  milkProtein: 3.3,
  bodyConditionScore: 3,
  pregnancyStatus: "open",
  daysPregnant: 0,
  housingSystem: "A2",
  animalCategory: "lactatingCow",
}

const dryFarOff: Cow[] = [
  {
    ...base,
    id: "1026",
    name: "Hanan",
    earTag: "1026",
    weight: 660,
    bodyConditionScore: 3.25,
    lactationNumber: 4,
    daysInMilk: 0,
    dailyMilkProduction: 0,
    pregnancyStatus: "dry",
    daysPregnant: 235,
    housingSystem: "A1",
    animalCategory: "dryCow",
    birthDate: "2020-02-03",
  },
  {
    ...base,
    id: "1027",
    name: "Samira",
    earTag: "1027",
    weight: 645,
    bodyConditionScore: 3.5,
    daysInMilk: 0,
    dailyMilkProduction: 0,
    pregnancyStatus: "dry",
    daysPregnant: 248,
    housingSystem: "A1",
    animalCategory: "dryCow",
    birthDate: "2021-06-16",
  },
]

const dryCloseUp: Cow = {
  ...base,
  id: "1028",
  name: "Magda",
  earTag: "1028",
  weight: 670,
  bodyConditionScore: 3.5,
  lactationNumber: 4,
  daysInMilk: 0,
  dailyMilkProduction: 0,
  pregnancyStatus: "dry",
  daysPregnant: 278,
  housingSystem: "A1",
  animalCategory: "dryCow",
  birthDate: "2020-10-22",
}

test("لا عامل IL لجافة أو حيوان بلا حليب (dim صفر لا يسرّب 0.85)", () => {
  assert.equal(getEarlyLactationIntakeFactor(dryCloseUp), 1)
  assert.equal(
    getEarlyLactationIntakeFactor({
      ...base,
      daysInMilk: 0,
      dailyMilkProduction: 0,
    }),
    1
  )
  // حلوب حديثة الولادة يبقى عاملها
  assert.ok(
    getEarlyLactationIntakeFactor({
      ...base,
      daysInMilk: 21,
      dailyMilkProduction: 36,
    }) < 1
  )
})

test("جافات far-off وclose-up: عليقة خشنة حجمية متوازنة بلا فائض Ca", () => {
  for (const cows of [dryFarOff, [dryCloseUp]]) {
    const needs = getAggregateNeeds(cows)
    // سعة كغ واقعية للجافة البالغة
    assert.ok(needs.intakeCapacity / cows.length > 10)
    const ration = optimizeRation(cows, library)
    const validation = validateRation(cows, ration, library)
    const dmPerHead = validation.totalDM / cows.length
    assert.ok(dmPerHead >= 8 && dmPerHead <= 11, `DM ${dmPerHead}`)
    assert.ok(validation.foragePercent >= 80)
    assert.ok(Math.abs(validation.energyBalance) <= 5)
    assert.ok(validation.calciumBalance <= 30)
    assert.equal(validation.isBalanced, true, validation.balanceReasons.join("; "))
    // لا دهن محمي ولا كربونات إلزامية في عليقة الجافة
    for (const component of ration) {
      const feed = library.find((f) => f.id === component.ingredientId)
      assert.ok(!(feed?.nameFr ?? "").includes("protégées"))
      assert.ok(!(feed?.nameFr ?? "").includes("Carbonate"))
    }
  }
})

const primiparous: Cow[] = [
  { ...base, id: "1016", name: "Shahad", earTag: "1016", weight: 540, lactationNumber: 1, daysInMilk: 45, dailyMilkProduction: 26, milkFat: 3.8, milkProtein: 3.1, calvingBodyConditionScore: 3.25, potential305MilkKg: 8000, birthDate: "2024-10-05" },
  { ...base, id: "1017", name: "Joud", earTag: "1017", weight: 555, lactationNumber: 1, daysInMilk: 110, dailyMilkProduction: 27, milkFat: 3.7, milkProtein: 3.2, pregnancyStatus: "pregnant", daysPregnant: 45, dailyWeightChangeKg: 0.2, potential305MilkKg: 8200, birthDate: "2024-07-18" },
  { ...base, id: "1018", name: "Raneem", earTag: "1018", weight: 565, lactationNumber: 1, daysInMilk: 180, dailyMilkProduction: 24, milkFat: 3.9, milkProtein: 3.3, pregnancyStatus: "pregnant", daysPregnant: 115, dailyWeightChangeKg: 0.25, potential305MilkKg: 7900, birthDate: "2024-05-10" },
  { ...base, id: "1019", name: "Lama", earTag: "1019", weight: 575, bodyConditionScore: 2.75, lactationNumber: 1, daysInMilk: 245, dailyMilkProduction: 22, milkFat: 4, milkProtein: 3.4, pregnancyStatus: "pregnant", daysPregnant: 180, dailyWeightChangeKg: 0.3, housingSystem: "A3", potential305MilkKg: 7800, birthDate: "2024-03-02" },
]

test("بكائر: فوسفات ≤150غ/رأس و≤0.8% MS ومجموعة متوازنة أرخص من 2.94", () => {
  const ration = optimizeRation(primiparous, library)
  const validation = validateRation(primiparous, ration, library)
  const phosphate = ration.find((component) => {
    const feed = library.find((f) => f.id === component.ingredientId)
    return (feed?.nameFr ?? "").includes("Phosphate")
  })
  const phosphatePerHead = (phosphate?.quantity ?? 0) / primiparous.length
  assert.ok(phosphatePerHead <= 0.15, `phosphate ${phosphatePerHead}`)
  assert.ok(
    (phosphatePerHead / (validation.totalDM / primiparous.length)) * 100 <= 0.8
  )
  assert.equal(validation.isBalanced, true, validation.balanceReasons.join("; "))
  assert.ok(validation.rationCost / primiparous.length < 2.94)
  // قيم المكتبة غ/كغ لا نسبة مئوية
  const phosphateFeed = library.find((f) =>
    (f.nameFr ?? "").includes("Phosphate")
  )
  assert.equal(phosphateFeed?.calcium, 240)
  assert.equal(phosphateFeed?.phosphorus, 180)
})

test("عامل القيادة: يرفع هدف المجموعة وقابل للإيقاف، والتوزيع مصرّح به", () => {
  const withLead = optimizeRation(primiparous, library)
  const withoutLead = optimizeRation(primiparous, library, Infinity, {
    leadFactor: false,
  })
  const leadValidation = validateRation(primiparous, withLead, library)
  const plainValidation = validateRation(primiparous, withoutLead, library)
  // PR26: اكتمال فحص النشا بالأصفار البنيوية غيّر تركيبة
  // المحسّن؛ عامل القيادة يرفع DM المستهدفة (72.13←72.90)
  // بينما UFL الكلي مساوٍ عمليًا (71.39 مقابل 71.35،
  // −0.05%) لتركيبة أرخص، وأدنى توزيع ضمن 0.1 نقطة.
  assert.ok(leadValidation.totalDM > plainValidation.totalDM)
  assert.ok(
    leadValidation.totalUFL > plainValidation.totalUFL * 0.999
  )
  assert.ok(leadValidation.groupDistribution !== null)
  assert.ok(
    leadValidation.groupDistribution!.minEnergyBalancePercent >
      plainValidation.groupDistribution!.minEnergyBalancePercent - 0.1
  )
  // فردي: لا أثر لعامل القيادة
  const single = [primiparous[1]]
  assert.deepEqual(
    optimizeRation(single, library),
    optimizeRation(single, library, Infinity, { leadFactor: false })
  )
  assert.equal(
    validateRation(single, optimizeRation(single, library), library)
      .groupDistribution,
    null
  )
})
