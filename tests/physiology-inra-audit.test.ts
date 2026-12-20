import assert from "node:assert/strict"
import { test } from "node:test"
import {
  calculateAbsorbableMineralNeeds,
  calculateDryCowWaterNeeds,
  calculateEnergyNeeds,
  calculateGestationIntakeIndex,
  calculateIntakeCapacityUEL,
  calculateLactationIntakeIndex,
  calculateMaturityIntakeIndex,
  calculateMineralNeeds,
  calculateProteinNeeds,
  calculateWaterNeeds,
  getEarlyLactationIntakeFactor,
  getPregnancyStage,
} from "@/lib/nutrition/cow-needs"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { feedDcad } from "@/lib/commercial/dcad"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import { INRA_STANDARDS } from "@/data/nutrition/inra-standards"
import type { Cow, FeedIngredient } from "@/types"

// PR #26: تدقيق فيزيولوجيا/INRA مقابل مرجع Alaeddine
// (docs/physiology-inra-reference.md). لا خلط 2018
// بالكلاسيكي، ولا معاملات مخترعة للفجوات غير المتاحة.
const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]
const close = (actual: number, expected: number, tol = 0.01) =>
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${actual} vs ${expected} ±${tol}`
  )

const base: Cow = {
  id: "ref",
  name: "Ref",
  earTag: "R1",
  breed: "Holstein",
  birthDate: "2021-06-15",
  weight: 650,
  lactationNumber: 3,
  daysInMilk: 120,
  dailyMilkProduction: 30,
  milkFat: 3.5,
  milkProtein: 3.0,
  bodyConditionScore: 3,
  pregnancyStatus: "open",
  housingSystem: "A1",
  animalCategory: "lactatingCow",
}

test("بند1 مؤشرات منشورة: IL/IG/IM تطابق جدول المرجع", () => {
  // IL أسبوع1 و8 و16 (متعددة/بكيرة)
  close(calculateLactationIntakeIndex(1, 3), 0.744, 0.001)
  close(calculateLactationIntakeIndex(1, 1), 0.659, 0.001)
  close(calculateLactationIntakeIndex(8, 3), 0.917, 0.001)
  close(calculateLactationIntakeIndex(8, 1), 0.889, 0.001)
  close(calculateLactationIntakeIndex(16, 3), 0.977, 0.001)
  close(calculateLactationIntakeIndex(16, 1), 0.969, 0.001)
  // IG أسبوع38/40 وIM ‏24 شهرًا
  close(calculateGestationIntakeIndex(38), 0.879, 0.001)
  close(calculateGestationIntakeIndex(40), 0.8, 0.001)
  close(calculateGestationIntakeIndex(265 / 7), 0.884, 0.002)
  close(calculateMaturityIntakeIndex(24), 0.839, 0.001)
  close(calculateMaturityIntakeIndex(36), 0.938, 0.001)
  // العامل المستعمل مطبّع عند أسبوع8: 1 من DIM56
  assert.equal(
    getEarlyLactationIntakeFactor({ ...base, daysInMilk: 56 }),
    1
  )
  assert.equal(
    getEarlyLactationIntakeFactor({ ...base, daysInMilk: 120 }),
    1
  )
})

test("بند1 أثر IL: Amal/Bella/X01 قبل/بعد موثق ولا كسر توازن مرجعي", () => {
  const amal: Cow = {
    ...base,
    name: "Amal-D21",
    daysInMilk: 21,
    dailyMilkProduction: 36,
    milkFat: 4.2,
    milkProtein: 2.9,
    bodyConditionScore: 2.75,
    housingSystem: "A2",
    calvingBodyConditionScore: 3.5,
    potential305MilkKg: 10500,
  }
  // قبل PR26: عامل 0.906 وCI ‏16.86؛ بعد: 0.888 و16.53
  close(getEarlyLactationIntakeFactor(amal), 0.888, 0.002)
  close(calculateIntakeCapacityUEL(amal), 16.53, 0.05)
  const amalV = validateRation(
    [amal],
    optimizeRation([amal], library),
    library
  )
  assert.equal(amalV.isBalanced, true)
  assert.ok(amalV.totalDM > 19 && amalV.totalDM < 20)

  const bella: Cow = {
    ...base,
    name: "Bella-J",
    breed: "Jersey",
    birthDate: "2021-11-15",
    weight: 450,
    daysInMilk: 45,
    dailyMilkProduction: 20,
    milkFat: 5.2,
    milkProtein: 3.8,
    housingSystem: "A3",
    calvingBodyConditionScore: 3.25,
    potential305MilkKg: 6500,
    dailyWeightChangeKg: 0,
  }
  // قبل: 0.971 وCI ‏13.19؛ بعد: 0.974 و13.23، متوازنة
  close(getEarlyLactationIntakeFactor(bella), 0.974, 0.002)
  close(calculateIntakeCapacityUEL(bella), 13.23, 0.05)
  const bellaV = validateRation(
    [bella],
    optimizeRation([bella], library),
    library
  )
  assert.equal(bellaV.isBalanced, true)
  // PR #27: متوازنة تركيبيًا، مبدئية لبيانات كرش ناقصة
  assert.equal(bellaV.verdict, "balanced_provisional")

  const x01: Cow = {
    ...base,
    name: "X01",
    birthDate: "2021-10-10",
    weight: 640,
    daysInMilk: 3,
    dailyMilkProduction: 20,
    milkFat: 4.8,
    milkProtein: 3.6,
    bodyConditionScore: 3.25,
    housingSystem: "A2",
    calvingBodyConditionScore: 3.25,
  }
  // قبل: عامل 0.858 وCI ‏13.88 وDM ‏16.03 «متوازنة» عند
  // DIM3 (متفائلة ميدانيًا)؛ بعد: 0.785 و12.70 وDM ‏14.69
  // وحكم عجز حرج مصرّح — سبب مقصود وموثق.
  close(getEarlyLactationIntakeFactor(x01), 0.785, 0.002)
  close(calculateIntakeCapacityUEL(x01), 12.7, 0.05)
  const x01V = validateRation(
    [x01],
    optimizeRation([x01], library),
    library
  )
  assert.ok(x01V.totalDM < 15.2, `DM ${x01V.totalDM}`)
  assert.equal(x01V.verdict, "critical_deficit")
})

test("بند2 مثال1: هولشتاين 650 DIM120 حليب30 TB3.5 TP3.0 A1", () => {
  const energy = calculateEnergyNeeds(base, {})
  close(energy.maintenance, 5.3)
  close(energy.production, 12.28)
  close(energy.total, 17.58)
  const protein = calculateProteinNeeds(base)
  close(protein.maintenance, 418.4, 0.1)
  close(protein.production, 1406.25, 0.1)
  close(protein.total, 1824.6, 0.1)
})

test("بند2 مثال2: جافة close-up ‏680 حمل265", () => {
  const dry: Cow = {
    ...base,
    weight: 680,
    daysInMilk: 0,
    dailyMilkProduction: 0,
    bodyConditionScore: 3.5,
    pregnancyStatus: "dry",
    animalCategory: "dryCow",
    daysPregnant: 265,
  }
  const energy = calculateEnergyNeeds(dry, {})
  close(energy.maintenance, 5.48)
  close(energy.total, 8.08)
  const protein = calculateProteinNeeds(dry)
  close(protein.maintenance, 432.8, 0.1)
  close(protein.total, 632.8, 0.1)
  close(calculateGestationIntakeIndex(265 / 7), 0.884, 0.002)
  // Mg الهدف عند DM المثال 11.56كغ: 0.35–0.40% = 40.5–46.2غ
  close(11.56 * 0.0035 * 1000, 40.5, 0.1)
  close(11.56 * 0.004 * 1000, 46.2, 0.1)
  // انحراف مصرّح: احتياج التطبيق 47.1غ لأن DMI المتوقع
  // عنده 13.45كغ (2% وزن ناقص تصحيح BCS) لا 11.56 المثال
  close(calculateMineralNeeds(dry).magnesium, 47.1, 0.2)
  close(
    calculateWaterNeeds(dry, {
      dryMatterIntakeKg: 11.56,
      sodiumIntakeG: 17.34,
      minTemperatureC: 15,
    }),
    53.12,
    0.05
  )
})

test("بند2 مثال3: عجلة 550 حمل260 عمر24شهرًا", () => {
  const heifer: Cow = {
    ...base,
    weight: 550,
    lactationNumber: 0,
    daysInMilk: 0,
    dailyMilkProduction: 0,
    bodyConditionScore: 3.5,
    pregnancyStatus: "pregnant",
    animalCategory: "heifer",
    isHeifer: true,
    daysPregnant: 260,
  }
  const energy = calculateEnergyNeeds(heifer, {})
  close(energy.maintenance, 4.7)
  close(energy.total, 8.45) // صيانة+حمل شهر9+نمو أمومي مقنّن
  const protein = calculateProteinNeeds(heifer)
  close(protein.maintenance, 369.1, 0.1)
  close(calculateGestationIntakeIndex(260 / 7), 0.902, 0.002)
  close(calculateMaturityIntakeIndex(24), 0.839, 0.001)
  // CI العجلة تقريب UEB ‏0.022×550=12.1 دون ضرب IG/IM
  // فوقه (عدّ مزدوج محتمل، موثق في cow-needs)
  close(calculateIntakeCapacityUEL(heifer), 12.1, 0.01)
})

test("بند2 مثال INRA الرسمي: مقارنة وانحراف مصرّح لا مطابقة مزيفة", () => {
  // عمر 40 شهرًا بتاريخ ديناميكي حتى لا يزحف الاختبار زمنيًا
  const birth = new Date()
  birth.setMonth(birth.getMonth() - 40)
  const official: Cow = {
    ...base,
    weight: 700,
    lactationNumber: 2,
    daysInMilk: 112,
    dailyMilkProduction: 34,
    milkFat: 4.0,
    milkProtein: 3.2,
    bodyConditionScore: 2.5,
    birthDate: birth.toISOString().slice(0, 10),
    potential305MilkKg: 41 * 305,
  }
  // مرجع: 19.8 UEL / 20.7 UFL / 2146 PDI / Ca_abs63 / P_abs51
  const ci = calculateIntakeCapacityUEL(official)
  close(ci, 18.62, 0.15) // انحراف −6% عن 19.8: قاعدة CI
  // بالحليب الحالي لا الكامن/الوهمي وInd_PDI=1 افتراضيًا
  assert.ok(ci < 19.8)
  close(calculateEnergyNeeds(official, {}).total, 20.67, 0.05)
  close(calculateProteinNeeds(official).total, 2142.3, 1)
  const abs = calculateAbsorbableMineralNeeds(official)
  close(abs.calciumAbsorbable, 67.7, 0.5) // +7% عن 63
  close(abs.phosphorusAbsorbable, 53.9, 0.5) // +6% عن 51
})

test("بند3 مدة تجفيف: قصير <40 وطويل >70 ومثلى صامتة", () => {
  const dryAt = (daysPregnant: number): Cow => ({
    ...base,
    weight: 680,
    daysInMilk: 0,
    dailyMilkProduction: 0,
    pregnancyStatus: "dry",
    animalCategory: "dryCow",
    daysPregnant,
  })
  const warningsAt = (d: number) => {
    const cow = dryAt(d)
    return validateRation([cow], optimizeRation([cow], library), library)
      .warnings
  }
  assert.ok(warningsAt(245).some((w) => w.includes("تجفيف قصير")))
  assert.ok(warningsAt(200).some((w) => w.includes("تجفيف طويل")))
  const optimal = warningsAt(230) // متبقٍّ 50 يومًا
  assert.ok(!optimal.some((w) => w.includes("تجفيف قصير")))
  assert.ok(!optimal.some((w) => w.includes("تجفيف طويل")))
})

test("بند3 فقدان BCS: >0.5 متوسط و≥0.75 قوي، وعتبات كيتوز ثابتة", () => {
  const fresh = (currentBcs: number): Cow => ({
    ...base,
    daysInMilk: 21,
    dailyMilkProduction: 30,
    milkFat: 4.0,
    milkProtein: 3.2,
    bodyConditionScore: currentBcs,
    calvingBodyConditionScore: 3.5,
  })
  const warningsOf = (cow: Cow) =>
    validateRation([cow], optimizeRation([cow], library), library)
      .warnings
  assert.ok(
    warningsOf(fresh(2.9)).some((w) => w.includes("فقدان حالة جسم"))
  )
  assert.ok(
    warningsOf(fresh(2.7)).some((w) =>
      w.includes("هبوط حالة جسم سريع")
    )
  )
  assert.ok(
    !warningsOf(fresh(3.1)).some((w) => w.includes("حالة جسم"))
  )
  // عتبتا Alaeddine لم تتغيرا رغم تعارض المرجع FPR>1.5
  assert.equal(INRA_STANDARDS.MOBILISATION.KETOSIS_TB_TP_EARLY_MIN, 1.33)
  assert.equal(INRA_STANDARDS.MOBILISATION.KETOSIS_TB_TP_RATIO, 1.4)
})

test("بند4 ΔBW: فقدان 2.89 وكسب 3.01 UFL/كغ", () => {
  assert.equal(INRA_STANDARDS.WEIGHT_CHANGE.LOSS_CREDIT_UFL_PER_KG, 2.89)
  assert.equal(INRA_STANDARDS.WEIGHT_CHANGE.GAIN_COST_UFL_PER_KG, 3.01)
  const gain = calculateEnergyNeeds(
    { ...base, dailyWeightChangeKg: 0.5 },
    {}
  )
  close(gain.weightChangeAdjustment ?? 0, 1.505, 0.001)
  const loss = calculateEnergyNeeds(
    { ...base, dailyWeightChangeKg: -0.6 },
    {}
  )
  close(loss.mobilisation ?? 0, 1.734, 0.001)
})

test("بند5 DCAD: معاملات غ/كغ وقيمة يدوية", () => {
  const feed = {
    ...library[0],
    id: "dcad-hand",
    sodium: 2,
    potassium: 10,
    chloride: 5,
    sulfur: 2,
  } as FeedIngredient
  // يدويًا: 43.5×2 + 25.58×10 − 28.21×5 − 62.38×2 ≈ 77.0
  const hand = 43.5 * 2 + 25.58 * 10 - 28.21 * 5 - 62.38 * 2
  close(feedDcad(feed).dcadMeqPerKgMs as number, hand, 0.5)
  close(hand, 77.0, 0.5)
})

test("بند6 ماء: Murphy R² موثق وHolter للجافة مقارنة", () => {
  assert.equal(INRA_STANDARDS.WATER.MURPHY_R_SQUARED, 0.59)
  // −10.34 + 0.2296×50 + 2.212×11.56 + 0.03944×12 ≈ 27.2
  close(
    calculateDryCowWaterNeeds({
      dryMatterIntakeKg: 11.56,
      dietDryMatterPercent: 50,
      dietCrudeProteinPercent: 12,
    }),
    27.2,
    0.2
  )
  const dry: Cow = {
    ...base,
    weight: 680,
    daysInMilk: 0,
    dailyMilkProduction: 0,
    pregnancyStatus: "dry",
    animalCategory: "dryCow",
    daysPregnant: 265,
  }
  const v = validateRation([dry], optimizeRation([dry], library), library)
  assert.ok(
    v.dryCowWaterLitersPerHead !== null &&
      v.dryCowWaterLitersPerHead > 0
  )
  const lactatingV = validateRation(
    [base],
    optimizeRation([base], library),
    library
  )
  assert.equal(lactatingV.dryCowWaterLitersPerHead, null)
})

test("بند7 أصفار بنيوية نقية ونقص حقيقي باقٍ فارغًا", () => {
  const byId = new Map(library.map((f) => [f.id, f]))
  for (const id of ["m1", "m2", "m3", "m4", "m5", "m6", "m7", "s2"]) {
    const feed = byId.get(id)!
    assert.equal(feed.starch, 0, `${id}.starch`)
    assert.equal(feed.sugars, 0, `${id}.sugars`)
    assert.equal(feed.etherExtract, 0, `${id}.etherExtract`)
  }
  const fat = byId.get("c14")!
  assert.equal(fat.pdin, 0)
  assert.equal(fat.chloride, 0)
  assert.equal(fat.sulfur, 0)
  assert.equal(fat.starch, 0)
  assert.equal(fat.sugars, 0)
  // نقص حقيقي لا يُملأ: سيلاج مخبر وبريمكس Cl/S وCa_abs دهن محمي
  assert.equal(byId.get("f2_lab")!.chloride, undefined)
  assert.equal(byId.get("f2_lab")!.sulfur, undefined)
  assert.equal(byId.get("m7")!.chloride, undefined)
  assert.equal(byId.get("m7")!.sulfur, undefined)
  assert.equal(fat.calciumAbsorbable, undefined)
  assert.equal(fat.phosphorusAbsorbable, undefined)
})

test("بند8 منحنى حمل مقابل شهر7/8 المرجعيين دون اختراع شهر9", () => {
  const month7 = getPregnancyStage(200)!
  assert.ok(month7.ufl >= 0.8 && month7.ufl <= 1.3, `${month7.ufl}`)
  assert.ok(month7.pdi >= 68 && month7.pdi <= 109, `${month7.pdi}`)
  const month8 = getPregnancyStage(230)!
  assert.ok(month8.ufl >= 1.4 && month8.ufl <= 2.7, `${month8.ufl}`)
  assert.ok(month8.pdi >= 116, `${month8.pdi}`)
  // شهر9 الحالي 2.6/200 قيمة استدلالية قائمة موسومة في
  // الثوابت، لا جدول مرجع جديد مخترع في هذا التدقيق
  const month9 = getPregnancyStage(260)!
  close(month9.ufl, 2.6)
  close(month9.pdi, 200)
})
