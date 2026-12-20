import assert from "node:assert/strict"
import { test } from "node:test"
import { INRA_STANDARDS } from "@/data/nutrition"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import { getAggregateNeeds } from "@/lib/nutrition/aggregate-needs"
import {
  calculateEnergyNeeds,
  getEarlyLactationIntakeFactor,
  getPregnancyStage,
} from "@/lib/nutrition/cow-needs"
import {
  isMeaningfulMineralSource,
  mineralSupplementMinGPerKg,
} from "@/lib/nutrition/feed-classification"
import { analyzeGroupAllotment } from "@/lib/nutrition/group-allotment"
import { calculatePreciseNeeds } from "@/lib/nutrition/production"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import type { Cow, FeedIngredient } from "@/types"

// المتبقي بعد PR #17-19: حكم عجز حرج موحد، حماية
// مكملات معدنية بحدود عنصر، تنبيهات allotment، وفحوص
// P2 (Bella IL، قرب ولادة 277=280-3، نعومة حمل، Lina).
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
  dailyWeightChangeKg: 0,
}

const sara: Cow = {
  ...base,
  id: "1001",
  name: "Sara",
  earTag: "1001",
  birthDate: "2021-05-14",
  weight: 660,
  bodyConditionScore: 2.75,
  calvingBodyConditionScore: 3.5,
  daysInMilk: 18,
  dailyMilkProduction: 38,
  milkFat: 4.3,
  milkProtein: 2.9,
  potential305MilkKg: 10800,
  dailyWeightChangeKg: undefined,
}
const buthaina: Cow = {
  ...sara,
  id: "2001",
  name: "Buthaina",
  earTag: "2001",
  daysInMilk: 19,
  dailyMilkProduction: 37,
  potential305MilkKg: 10600,
}
const amal: Cow = {
  ...sara,
  id: "amal",
  name: "Amal-D21",
  earTag: "5009",
  weight: 650,
  daysInMilk: 21,
  dailyMilkProduction: 36,
  milkFat: 4.2,
  potential305MilkKg: 10500,
}
const reem: Cow = {
  ...base,
  id: "1003",
  name: "Reem",
  earTag: "1003",
  birthDate: "2020-03-05",
  weight: 680,
  bodyConditionScore: 2.75,
  calvingBodyConditionScore: 3.5,
  lactationNumber: 4,
  daysInMilk: 32,
  dailyMilkProduction: 43,
  milkFat: 3.9,
  milkProtein: 3,
  potential305MilkKg: 11200,
  dailyWeightChangeKg: -0.6,
}
const shaima: Cow = {
  ...reem,
  id: "2002",
  name: "Shaima",
  earTag: "2002",
  weight: 685,
  daysInMilk: 35,
  dailyMilkProduction: 42,
  potential305MilkKg: 11000,
  dailyWeightChangeKg: -0.5,
}

test("حكم موحد: تعبئة تلقائية وΔBW صريح بعجز حرج لا «متوازنة بالكامل»", () => {
  for (const cow of [sara, buthaina, amal, reem, shaima]) {
    const v = validateRation(
      [cow],
      optimizeRation([cow], library),
      library
    )
    assert.equal(
      v.verdict,
      "critical_deficit",
      `${cow.name}: ${v.verdict} resid=${v.residualMobilisationUflPerHead} gross%=${v.energyBalanceVsGrossPercent}`
    )
    assert.equal(v.criticalEnergyDeficit, true)
    assert.ok(v.verdictLabel.includes("عجز حرج"))
    assert.ok(
      v.warnings.some((w) => w.includes("عجز طاقة حرج")),
      cow.name
    )
  }
  // ائتمان ΔBW الصريح داخل الإجمالي: ريم 0.6×2.89=1.734
  const reemV = validateRation(
    [reem],
    optimizeRation([reem], library),
    library
  )
  assert.ok(Math.abs(reemV.explicitWeightLossCreditUfl - 1.734) < 0.001)
  assert.ok(
    Math.abs(
      reemV.grossEnergyNeed -
        (reemV.energyNeeds.total + 1.734)
    ) < 0.01
  )
  assert.ok(reemV.residualMobilisationUflPerHead > 0)
  // بقرة متوازنة تركيبيًا بلا عجز: مبدئية لبيانات كرش
  // ناقصة في المكتبة (PR #27) لا «متوازنة بالكامل»
  const calm = validateRation(
    [base],
    optimizeRation([base], library),
    library
  )
  assert.equal(calm.isBalanced, true)
  assert.equal(
    calm.verdict,
    "balanced_provisional",
    calm.balanceReasons.join("; ")
  )
  assert.equal(calm.criticalEnergyDeficit, false)
})

test("حماية مكملات معدنية: Mg/P ≥50 وCa/Na ≥100 غ/كغ", () => {
  assert.equal(mineralSupplementMinGPerKg("magnesium"), 50)
  assert.equal(mineralSupplementMinGPerKg("phosphorus"), 50)
  assert.equal(mineralSupplementMinGPerKg("calcium"), 100)
  assert.equal(mineralSupplementMinGPerKg("sodium"), 100)
  const feed = (patch: Partial<FeedIngredient>): FeedIngredient =>
    ({
      id: "t",
      name: "test",
      type: "mineral",
      dryMatter: 99,
      crudeProtein: 0,
      digestibleProtein: 0,
      ufl: 0,
      ufv: 0,
      ndf: 0,
      adf: 0,
      calcium: 0,
      phosphorus: 0,
      magnesium: 0,
      potassium: 0,
      sodium: 0,
      fillValue: 0.02,
      price: 1,
      availability: 1000,
      ...patch,
    }) as FeedIngredient
  // أثري لا يُعتمد، وعلى الحد يُعتمد، ودون حد Ca/Na لا
  assert.equal(isMeaningfulMineralSource(feed({ magnesium: 2 }), "magnesium"), false)
  assert.equal(isMeaningfulMineralSource(feed({ magnesium: 50 }), "magnesium"), true)
  assert.equal(isMeaningfulMineralSource(feed({ phosphorus: 49 }), "phosphorus"), false)
  assert.equal(isMeaningfulMineralSource(feed({ calcium: 50 }), "calcium"), false)
  assert.equal(isMeaningfulMineralSource(feed({ calcium: 100 }), "calcium"), true)
  assert.equal(isMeaningfulMineralSource(feed({ sodium: 60 }), "sodium"), false)
  assert.equal(isMeaningfulMineralSource(feed({ sodium: 390 }), "sodium"), true)
  // مصادر المكتبة الحقيقية فوق حدودها
  const phosphate = library.find((f) =>
    (f.nameFr ?? "").includes("Phosphate")
  )!
  assert.equal(isMeaningfulMineralSource(phosphate, "calcium"), true)
  assert.equal(isMeaningfulMineralSource(phosphate, "phosphorus"), true)
  assert.equal(isMeaningfulMineralSource(phosphate, "magnesium"), false)
})

test("allotment: حديثات ولادة مع ذروة وانتشار FCM ينبّهان", () => {
  const fresh = { ...base, id: "f", daysInMilk: 18, dailyMilkProduction: 38 }
  const peak = { ...base, id: "p", daysInMilk: 65, dailyMilkProduction: 36 }
  const mixed = analyzeGroupAllotment([fresh, peak])
  assert.ok(mixed.warnings.some((w) => w.includes("حديثات ولادة")))
  assert.ok(
    mixed.recommendations.some((r) => r.includes("افصل حديثات"))
  )
  const onlyPeak = analyzeGroupAllotment([
    peak,
    { ...peak, id: "p2", daysInMilk: 85 },
  ])
  assert.ok(!onlyPeak.warnings.some((w) => w.includes("حديثات ولادة")))

  // جيرسي تالا/ورد: FCM انتشار >1.25 وتوصية تجميع FCM
  const tala: Cow = {
    ...base,
    id: "1020",
    name: "Tala",
    breed: "Jersey",
    weight: 440,
    lactationNumber: 2,
    daysInMilk: 70,
    dailyMilkProduction: 22,
    milkFat: 5.1,
    milkProtein: 3.8,
    housingSystem: "A3",
  }
  const ward: Cow = {
    ...tala,
    id: "1021",
    name: "Ward",
    weight: 460,
    lactationNumber: 3,
    daysInMilk: 195,
    dailyMilkProduction: 17,
    milkFat: 5.3,
    milkProtein: 3.9,
    housingSystem: "A2",
    dailyWeightChangeKg: 0.15,
  }
  const jersey = analyzeGroupAllotment([tala, ward])
  assert.ok(jersey.warnings.some((w) => w.includes("FCM")))
  assert.ok(
    jersey.recommendations.some((r) => r.includes("FCM"))
  )
})

test("allotment: تجاوز أعلى فرد +12% وMS جافات <1.5% وزن ينبّهان", () => {
  // مجموعة بداية إدرار واسعة: أعلى فرد فائض كبير
  const early: Cow[] = [sara, reem, { ...base, id: "1007", name: "Abeer", daysInMilk: 65, dailyMilkProduction: 36 }]
  const earlyV = validateRation(
    early,
    optimizeRation(early, library),
    library
  )
  if (
    (earlyV.groupDistribution?.maxEnergyBalancePercent ?? 0) > 12
  ) {
    assert.ok(
      earlyV.warnings.some((w) => w.includes("فائضة طاقة")),
      earlyV.warnings.join(" | ")
    )
  }
  // عليقة جافة صغيرة الحجم يدويًا: 6كغ MS على 660كغ
  const dry: Cow = {
    ...base,
    id: "1026",
    name: "Hanan",
    animalCategory: "dryCow",
    pregnancyStatus: "dry",
    daysInMilk: 0,
    dailyMilkProduction: 0,
    daysPregnant: 235,
    weight: 660,
    housingSystem: "A1",
    dailyWeightChangeKg: undefined,
  }
  const silage = library.find((f) =>
    f.name.includes("سيلاج العشب - تحليل مخبري")
  )!
  const smallDry = validateRation(
    [dry],
    [{ ingredientId: silage.id, quantity: 6 }],
    library
  )
  assert.ok(
    smallDry.warnings.some((w) => w.includes("مادة جافة الجافات")),
    smallDry.warnings.join(" | ")
  )
  assert.ok(
    smallDry.recommendations.some((r) => r.includes("قش/دريس"))
  )
  // بعد إصلاح قطيع C: المحسّن يخفف الجافة بقش فقير
  // حتى MS ≥1.5% من الوزن، فلا يظهر تنبيه الحجم عليها
  const optimizedDry = validateRation(
    [dry],
    optimizeRation([dry], library),
    library
  )
  assert.ok(optimizedDry.totalDM / dry.weight >= 0.015)
  assert.ok(
    !optimizedDry.warnings.some((w) =>
      w.includes("مادة جافة الجافات منخفضة")
    )
  )
})

test("P2 Bella: عامل IL عند DIM45 موثق صغير ولا يكسر التوازن", () => {
  const bella: Cow = {
    ...base,
    id: "bella",
    name: "Bella-J",
    breed: "Jersey",
    birthDate: "2021-11-15",
    weight: 450,
    lactationNumber: 3,
    daysInMilk: 45,
    dailyMilkProduction: 20,
    milkFat: 5.2,
    milkProtein: 3.8,
    housingSystem: "A3",
    calvingBodyConditionScore: 3.25,
    potential305MilkKg: 6500,
  }
  // IL منشور مطبّع عند أسبوع8: IL(6.43)/IL(8)=0.974 (خفض ~2.3% مقصود
  // موثق في INTAKE_CAPACITY_EARLY_LACTATION، لا خطأ)
  assert.ok(
    Math.abs(getEarlyLactationIntakeFactor(bella) - 0.974) < 0.002
  )
  const v = validateRation([bella], optimizeRation([bella], library), library)
  assert.ok(v.energyBalance > -3, `${v.energyBalance}`)
  assert.notEqual(v.verdict, "unbalanced")
})

test("P2 قرب ولادة: 277=280-3 ينبّه و276 صامت", () => {
  assert.equal(INRA_STANDARDS.GESTATION.LENGTH_DAYS, 280)
  assert.equal(
    INRA_STANDARDS.GESTATION.LENGTH_DAYS -
      INRA_STANDARDS.GESTATION.CALVING_ALERT_DAYS_BEFORE,
    277
  )
  const dry: Cow = {
    ...base,
    animalCategory: "dryCow",
    pregnancyStatus: "dry",
    daysInMilk: 0,
    dailyMilkProduction: 0,
    housingSystem: "A1",
    dailyWeightChangeKg: undefined,
  }
  for (const [days, shouldWarn] of [
    [276, false],
    [277, true],
  ] as const) {
    const cow = { ...dry, daysPregnant: days }
    const v = validateRation([cow], optimizeRation([cow], library), library)
    assert.equal(
      v.warnings.some((w) => w.includes("قرب الولادة")),
      shouldWarn,
      `days=${days}`
    )
  }
})

test("P2 نعومة حمل: لا قفزة عند 210/211 و240/241 وقيم المنتصف ثابتة", () => {
  const ufl = (d: number) => getPregnancyStage(d)?.ufl ?? 0
  assert.equal(ufl(200), 1.1)
  assert.equal(ufl(230), 1.8)
  assert.equal(ufl(260), 2.6)
  assert.ok(Math.abs(ufl(211) - ufl(210)) < 0.1, `${ufl(210)}→${ufl(211)}`)
  assert.ok(Math.abs(ufl(241) - ufl(240)) < 0.1, `${ufl(240)}→${ufl(241)}`)
  assert.ok(Math.abs(ufl(181) - ufl(180)) < 0.1)
  // رتابة صاعدة عبر الحدود
  for (let d = 180; d < 280; d++) {
    assert.ok(ufl(d + 1) >= ufl(d) - 1e-9, `day ${d}`)
    assert.ok(ufl(d + 1) - ufl(d) < 0.1, `jump day ${d}`)
  }
  // احتياج طاقة بقرة عند الحدين بلا قفزة
  const pregnant = (daysPregnant: number): Cow => ({
    ...base,
    pregnancyStatus: "pregnant",
    daysPregnant,
  })
  assert.ok(
    Math.abs(
      calculateEnergyNeeds(pregnant(211), {}).pregnancy -
        calculateEnergyNeeds(pregnant(210), {}).pregnancy
    ) < 0.1
  )
})

test("P2 Lina: بطاقة الملخص تطابق التفصيل شاملًا E", () => {
  const lina: Cow = {
    ...base,
    id: "lina",
    name: "Lina-P1",
    earTag: "2006",
    birthDate: "2024-07-21",
    weight: 540,
    lactationNumber: 1,
    daysInMilk: 90,
    dailyMilkProduction: 25,
    milkFat: 3.7,
    milkProtein: 3.1,
    housingSystem: "A2",
    calvingBodyConditionScore: 3.5,
    potential305MilkKg: 7800,
    dailyWeightChangeKg: 0.25,
  }
  const aggregate = getAggregateNeeds([lina])
  const precise = calculatePreciseNeeds(lina)
  assert.ok(
    Math.abs(precise.energy.total - aggregate.energy.total) < 0.001
  )
  assert.ok((aggregate.energy.correctionE ?? 0) > 1.2)
  assert.equal(aggregate.correctionEEstimated, true)
})
