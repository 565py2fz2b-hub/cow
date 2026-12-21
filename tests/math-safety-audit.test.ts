import assert from "node:assert/strict"
import { test } from "node:test"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import { importCowsCsv } from "@/lib/commercial/importer"
import {
  calculateEnergyNeeds,
  calculateGestationIntakeIndex,
  calculateIntakeCapacityUEL,
  calculateLactationIntakeIndex,
  calculateProteinNeeds,
  getEarlyLactationIntakeFactor,
  getEffectiveWeightChangeKg,
  getPregnancyStage,
  getPregnancyTier,
  resolveGrowthGain,
} from "@/lib/nutrition/cow-needs"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import type { Cow, FeedIngredient } from "@/types"
import { X_HERD_CSV, X_HERD_REFERENCE_DATE } from "./x-herd-fixture"

// PR #27: منطق محرك وأمان رياضي فقط، بلا تعديل أرقام
// مكتبة الأعلاف. كل بند باختبار مرساة قبل/بعد.
const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]

const base: Cow = {
  id: "base",
  name: "Base",
  earTag: "B1",
  breed: "Holstein",
  birthDate: "2022-09-16",
  weight: 620,
  lactationNumber: 2,
  daysInMilk: 95,
  dailyMilkProduction: 35,
  milkFat: 3.0,
  milkProtein: 3.4,
  bodyConditionScore: 2.75,
  pregnancyStatus: "open",
  daysPregnant: 0,
  housingSystem: "A2",
  calvingBodyConditionScore: 3.25,
  dailyWeightChangeKg: 0,
  minTemperatureC: 26,
  lastCalvingDate: "2026-09-16",
}

const inra01: Cow = {
  ...base,
  id: "inra01",
  name: "بقرة المرجع",
  earTag: "INRA-01",
  birthDate: "2023-08-20",
  weight: 700,
  daysInMilk: 112,
  dailyMilkProduction: 34,
  milkFat: 4.0,
  milkProtein: 3.2,
  bodyConditionScore: 2.5,
  calvingBodyConditionScore: 2.5,
  housingSystem: "A1",
  minTemperatureC: 15,
  lastCalvingDate: "2026-08-30",
}

function rationOf(cow: Cow) {
  return validateRation([cow], optimizeRation([cow], library), library)
}

test("بند1 IG مقصوص: X10 يوم282 و294 عند 0.800 ثابت", () => {
  // قبل: IG(40.29)=0.785 وIG(42)=0.670 انهيار بعد الأجل
  assert.equal(calculateGestationIntakeIndex(282 / 7), 0.8)
  assert.equal(calculateGestationIntakeIndex(294 / 7), 0.8)
  assert.equal(calculateGestationIntakeIndex(40), 0.8)
  // مدة حمل مزرعة 290: المرجع 41.43 أسبوعًا
  assert.ok(
    Math.abs(calculateGestationIntakeIndex(282 / 7, 290) - 0.848) < 0.002
  )
  assert.equal(calculateGestationIntakeIndex(294 / 7, 290), 0.8)
  const x = importCowsCsv(X_HERD_CSV, {
    referenceDate: X_HERD_REFERENCE_DATE,
  }).cows
  const x10 = x.find((cow) => cow.earTag === "X10")!
  assert.equal(x10.daysPregnant, 282)
  const ci = calculateIntakeCapacityUEL(x10)
  const ciLater = calculateIntakeCapacityUEL({
    ...x10,
    daysPregnant: 294,
  })
  assert.ok(Math.abs(ci - ciLater) < 1e-9, `${ci} vs ${ciLater}`)
})

test("بند2 INRA-01 مبدئية: تغطية PDIN/نشا وحدود دنيا", () => {
  const v = rationOf(inra01)
  assert.equal(v.isBalanced, true)
  assert.equal(v.verdict, "balanced_provisional")
  assert.equal(v.verdictLabel, "متوازنة مبدئيًا — بيانات كرش ناقصة")
  // بعد اكتمال PDIN الخشنات f1–f5 (2026-12-21) التغطية
  // ≥90% والحكم مبدئي لنقص النشا وحده
  assert.ok(v.rumenCoverage.pdinPercent >= 90)
  assert.ok(v.rumenCoverage.starchPercent < 90)
  assert.ok(v.rumenLowerBounds.pdinGrams > 0)
  assert.ok(
    v.dataQualityNotices.some(
      (n) => n.includes("ناقص التغطية") && n.includes("حد أدنى")
    ),
    v.dataQualityNotices.join(" | ")
  )
  assert.ok(
    v.balanceReasons.some((r) => r.includes("بيانات كرش ناقصة"))
  )
})

test("بند2 تجاوز مؤكد لسقف بالحد الأدنى يسقط التوازن الكامل", () => {
  const molasses = library.find((feed) =>
    feed.name.includes("دبس")
  )!
  const silage = library.find((feed) =>
    feed.name.includes("سيلاج العشب - تحليل مخبري")
  )!
  const v = validateRation(
    [base],
    [
      { ingredientId: silage.id, quantity: 12 },
      { ingredientId: molasses.id, quantity: 2 },
    ],
    library
  )
  assert.ok(v.molassesPercent > 5)
  assert.notEqual(v.verdict, "balanced")
  assert.notEqual(v.verdict, "balanced_provisional")
})

test("بند2 قيد PDIN عند تغطية ≥90%: PDIN المحدِّد يظهر", () => {
  const feed = (patch: Partial<FeedIngredient>): FeedIngredient =>
    ({
      id: "syn",
      name: "Synthetic",
      type: "concentrate",
      dryMatter: 90,
      ufl: 1.0,
      digestibleProtein: 100,
      pdin: 100,
      starch: 10,
      sugars: 2,
      etherExtract: 2,
      crudeFiber: 10,
      ndf: 20,
      calcium: 5,
      phosphorus: 4,
      magnesium: 2,
      sodium: 1,
      potassium: 10,
      price: 0.2,
      availability: 100,
      ...patch,
    }) as FeedIngredient
  const forage = feed({
    id: "for",
    name: "Forage",
    type: "forage",
    digestibleProtein: 80,
    pdin: 80,
    fillValue: 1,
  })
  const lowPdin = feed({
    id: "low",
    name: "LowPdin",
    digestibleProtein: 300,
    pdin: 50,
  })
  const v = validateRation(
    [base],
    [
      { ingredientId: "for", quantity: 12 },
      { ingredientId: "low", quantity: 8 },
    ],
    [forage, lowPdin]
  )
  assert.equal(v.rumenCoverage.pdinPercent, 100)
  assert.ok(v.totalPDIN !== null)
  assert.ok((v.pdinBalance ?? 0) < -5, `${v.pdinBalance}`)
  assert.ok(
    v.warnings.some((w) => w.includes("نقص PDIN المحدِّد")),
    v.warnings.join(" | ")
  )
})

test("بند3 حمل بشرائح: Jersey340 خفيف مقابل Holstein700 قياسي", () => {
  const jersey: Cow = {
    ...base,
    breed: "Jersey",
    weight: 340,
    pregnancyStatus: "pregnant",
  }
  const holstein: Cow = {
    ...base,
    weight: 700,
    pregnancyStatus: "pregnant",
  }
  assert.equal(getPregnancyTier(jersey), "light")
  assert.equal(getPregnancyTier(holstein), "standard")
  assert.equal(
    getPregnancyTier({ ...base, breed: "Simmental", weight: 700 }),
    "heavy"
  )
  const at = (cow: Cow, days: number) =>
    getPregnancyStage(days, cow)!
  // شهر7 مرجعي حرفي: 0.8/68 مقابل 1.1/88
  assert.equal(at(jersey, 200).ufl, 0.8)
  assert.equal(at(jersey, 200).pdi, 68)
  assert.equal(at(holstein, 200).ufl, 1.1)
  assert.equal(at(holstein, 200).pdi, 88)
  // شهر8 UFL مرجعي: 1.4 مقابل 1.8
  assert.equal(at(jersey, 230).ufl, 1.4)
  assert.equal(at(holstein, 230).ufl, 1.8)
  // شهر9 معامل شريحة على الاستدلالي 2.6/200 لا جدول جديد
  assert.ok(Math.abs(at(jersey, 260).ufl - 2.0) < 0.01)
  assert.equal(at(holstein, 260).ufl, 2.6)
  // استمرارية بلا قفزات لكل شريحة
  for (const cow of [jersey, holstein]) {
    for (let d = 181; d < 280; d++) {
      const jump = at(cow, d + 1).ufl - at(cow, d).ufl
      assert.ok(jump >= -1e-9 && jump < 0.1, `day ${d}: ${jump}`)
    }
  }
  // احتياج الطاقة نفسه يختلف عند 260
  const eJ = calculateEnergyNeeds(
    { ...jersey, daysPregnant: 260 },
    {}
  ).pregnancy
  const eH = calculateEnergyNeeds(
    { ...holstein, daysPregnant: 260 },
    {}
  ).pregnancy
  assert.ok(eH - eJ > 0.5, `${eJ} vs ${eH}`)
})

test("بند4 قرار نمو/ΔBW واحد وX14 قصّ آخر شهر", () => {
  const lina: Cow = {
    ...base,
    weight: 540,
    lactationNumber: 1,
    birthDate: "2024-07-21",
    lastCalvingDate: "2026-09-21",
    daysInMilk: 90,
    dailyMilkProduction: 25,
    dailyWeightChangeKg: 0.25,
  }
  const merged = resolveGrowthGain(lina)
  assert.equal(merged.branch, "gain")
  assert.ok(Math.abs(merged.ufl - 0.7525) < 0.001)
  assert.ok(Math.abs(merged.pdi - 32.5) < 0.001)
  // كسب صغير: فرع النمو للبندين معًا
  const small = resolveGrowthGain({
    ...lina,
    dailyWeightChangeKg: 0.1,
  })
  assert.equal(small.branch, "growth")
  assert.ok(Math.abs(small.ufl - 0.7) < 0.001)
  assert.ok(Math.abs(small.pdi - 55) < 0.001)

  const x = importCowsCsv(X_HERD_CSV, {
    referenceDate: X_HERD_REFERENCE_DATE,
  }).cows
  const x14 = x.find((cow) => cow.earTag === "X14")!
  assert.equal(getEffectiveWeightChangeKg(x14), 0.25)
  const v = rationOf(x14)
  assert.ok(
    v.warnings.some((w) => w.includes("قُصّ حسابيًا")),
    v.warnings.join(" | ")
  )
})

test("بند5 فصل E وتنبيه K×Mg وأساس Ca:P", () => {
  const needs = calculateEnergyNeeds(base)
  assert.ok(Math.abs((needs.baseTotal ?? 0) - 19.45) < 0.05)
  assert.ok(Math.abs((needs.correctionE ?? 0) - 1.74) < 0.02)
  assert.ok(Math.abs(needs.total - 21.19) < 0.05)
  assert.ok(needs.correctionENote?.includes("لا جدول TD"))

  for (const cow of [base, inra01]) {
    const v = rationOf(cow)
    // بعد تصحيح PDIE واستبعاد دفعات المختبر المزروعة صارت
    // عليقة المحسّن عند K≈1.9–2.0% فلا تنبيه — التنبيه
    // يشتعل فقط فوق 2.0% فعلًا، لا افتراضًا
    assert.equal(
      v.warnings.some((w) => w.includes("تضاد K×Mg")),
      v.potassiumPercent > 2.0,
      `${v.potassiumPercent}`
    )
    assert.equal(v.calciumToPhosphorusBasis, "total")
  }
  // عليقة غنية بسيلاج العشب (K مرتفع) تشعل التنبيه صراحة
  const grass = library.find((feed) => feed.id === "f2")!
  const corn = library.find((feed) => feed.id === "c1")!
  const highK = validateRation(
    [base],
    [
      { ingredientId: grass.id, quantity: 15 },
      { ingredientId: corn.id, quantity: 5 },
    ],
    library
  )
  assert.ok(highK.potassiumPercent > 2.0, `${highK.potassiumPercent}`)
  assert.ok(
    highK.warnings.some((w) => w.includes("تضاد K×Mg")),
    highK.warnings.join(" | ")
  )
})

test("بند6 IL أسبوع16: الخام 0.977 والمطبق 1.0 بتطبيع أسبوع8", () => {
  const raw = calculateLactationIntakeIndex(16, 2)
  assert.ok(Math.abs(raw - 0.977) < 0.002, `${raw}`)
  // مقصود: لا ضرب ثانٍ، القاعدة بحليب حالي تخصم أصلًا
  assert.equal(getEarlyLactationIntakeFactor(inra01), 1)
  assert.ok(
    Math.abs(calculateIntakeCapacityUEL(inra01) - 18.62) < 0.05
  )
})

test("بند7 FPR عتبات مرجعية X02/X03/X06", () => {
  const x = importCowsCsv(X_HERD_CSV, {
    referenceDate: X_HERD_REFERENCE_DATE,
  }).cows
  const byTag = (tag: string) =>
    rationOf(x.find((cow) => cow.earTag === tag)!)
  // X02 ‏1.484 مع هبوط BCS ‏1.25: أحمر مرقّى مع BHB
  // (رتابة: أشد من C01 ‏1.355/هبوط0.75 الأصفر المرقّى)
  const x02 = byTag("X02")
  assert.ok(
    x02.warnings.some(
      (w) =>
        w.includes("خطر كيتوزية مرتفع مرقّى") && w.includes("BHB")
    ),
    x02.warnings.join(" | ")
  )
  assert.ok(
    !x02.warnings.some((w) => w.includes("مراقبة كيتوزية ("))
  )
  // X03 ‏1.333 وهبوط 0.5 بالضبط: لا تنبيه FPR
  const x03 = byTag("X03")
  assert.ok(
    !x03.warnings.some((w) => w.includes("كيتوزية (")),
    x03.warnings.join(" | ")
  )
  // X06 ‏1.40 بالضبط بلا هبوط: حد الطبيعي لا تنبيه
  const x06 = byTag("X06")
  assert.ok(
    !x06.warnings.some((w) => w.includes("كيتوزية (")),
    x06.warnings.join(" | ")
  )
  // ترقية 1.35 مع هبوط >0.5 وأحمر >1.50 مع BHB
  const upgraded = rationOf({
    ...base,
    daysInMilk: 30,
    milkFat: 4.05,
    milkProtein: 3.0,
    bodyConditionScore: 2.5,
    calvingBodyConditionScore: 3.25,
  })
  assert.ok(
    upgraded.warnings.some((w) =>
      w.includes("مراقبة كيتوزية مرقّاة")
    )
  )
  const red = rationOf({
    ...base,
    daysInMilk: 30,
    milkFat: 4.8,
    milkProtein: 3.0,
  })
  assert.ok(
    red.warnings.some(
      (w) => w.includes("خطر كيتوزية مرتفع") && w.includes("BHB")
    )
  )
  // بروتين الاحتياج لا يتأثر بتنبيهات FPR
  assert.ok(calculateProteinNeeds(base).total > 0)
})


test("بند7 رتابة FPR: أعلى نسبة وأكبر هبوط لا يخرج أخفّ", () => {
  const severity = (ratio: number, drop: number) => {
    const v = rationOf({
      ...base,
      daysInMilk: 30,
      milkFat: ratio * 3,
      milkProtein: 3,
      bodyConditionScore: 3.5 - drop,
      calvingBodyConditionScore: 3.5,
    })
    if (v.warnings.some((w) => w.includes("خطر كيتوزية مرتفع")))
      return 2
    if (v.warnings.some((w) => w.includes("كيتوزية"))) return 1
    return 0
  }
  const ratios = [1.2, 1.33, 1.355, 1.4, 1.41, 1.48, 1.5, 1.51, 1.6]
  const drops = [0, 0.5, 0.51, 0.75, 1.25]
  for (const drop of drops)
    for (let i = 1; i < ratios.length; i++)
      assert.ok(
        severity(ratios[i], drop) >= severity(ratios[i - 1], drop),
        `ratio ${ratios[i]} drop ${drop}`
      )
  for (const ratio of ratios)
    for (let i = 1; i < drops.length; i++)
      assert.ok(
        severity(ratio, drops[i]) >= severity(ratio, drops[i - 1]),
        `ratio ${ratio} drop ${drops[i]}`
      )
  // الزوج الحرج: X02 أشد من C01
  assert.ok(severity(1.484, 1.25) > severity(1.355, 0.75))
})
