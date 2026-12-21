import assert from "node:assert/strict"
import { test } from "node:test"
import {
  calculateThreeFeedRation,
  getSeuilPDI,
  resolveManualCorrectionE,
  type ThreeFeedInput,
} from "@/lib/nutrition/three-feed-ration-calculator"
import { validateStoredFeedLibrary } from "@/lib/storage-schema"

// الخطوتان 4 و5 من منهجية Agabriel et al. 2007 (ص110-111):
// فحص الكرش Rmic مقابل seuil PDI، والمعادن على أساس Ca_abs/P_abs.

const base: ThreeFeedInput = {
  forageUFL: 0.94,
  forageVE: 1.05,
  foragePDIE: 75,
  forageCalcium: 4,
  foragePhosphorus: 3,
  substitutionRate: 0.55,
  concentrate1UFL: 1.16,
  concentrate1PDIE: 96,
  concentrate1Calcium: 1,
  concentrate1Phosphorus: 4,
  concentrate2UFL: 1.1,
  concentrate2PDIE: 250,
  concentrate2Calcium: 2,
  concentrate2Phosphorus: 6,
  besoinUF: 20.7,
  besoinPDI: 2146,
  capaciteIngestion: 19.8,
}

test("مثال الكتاب: DERm≈1.05 وDEF≈0.90 والخشن وحده لا يكفي", () => {
  const r = calculateThreeFeedRation(base)
  assert.ok(Math.abs(r.derMinimale - 20.7 / 19.8) < 0.001)
  assert.ok(Math.abs(r.densiteEnergetiqueForage - 0.94 / 1.05) < 0.001)
  assert.ok(r.steps.includes("needs_concentrate1"))
  assert.ok(r.qiConcentrate1 > 0)
})

test("عتبات seuil PDI حسب إنتاج الحليب", () => {
  assert.equal(getSeuilPDI(10), -8) // دون 15: امتداد موثق
  assert.equal(getSeuilPDI(20), -8)
  assert.equal(getSeuilPDI(30), -4)
  assert.equal(getSeuilPDI(34), -4)
  assert.equal(getSeuilPDI(40), 0)
})

// حالة يدوية: خشن وحده 10 كغ (BesUF=9.4، UFL=0.94)
const forageOnly: ThreeFeedInput = {
  ...base,
  besoinUF: 9.4,
  besoinPDI: 700,
  foragePDIN: 112,
  milkProductionKg: 34,
}

test("Rmic محسوب يدويًا: (1120-750)/9.4 ≈ 39.4 فائض آزوت", () => {
  const r = calculateThreeFeedRation(forageOnly)
  assert.equal(r.qiForage, 10)
  assert.equal(r.apportsPDIN, 1120)
  assert.ok(Math.abs((r.rmic ?? 0) - 370 / 9.4) < 0.01)
  assert.equal(r.seuilPDI, -4)
  assert.equal(r.rumenStatus, "excess_nitrogen")
})

test("Rmic دون العتبة: عجز آزوت متحلل", () => {
  const r = calculateThreeFeedRation({ ...forageOnly, foragePDIN: 60 })
  assert.ok(Math.abs((r.rmic ?? 0) - -150 / 9.4) < 0.01)
  assert.equal(r.rumenStatus, "deficit_nitrogen")
})

test("Rmic قريب من العتبة: توازن مقبول، والعتبة الصريحة تتقدم", () => {
  // PDIN=72: (720-750)/9.4 ≈ -3.2 قريب من -4
  const r = calculateThreeFeedRation({ ...forageOnly, foragePDIN: 72 })
  assert.equal(r.rumenStatus, "ok")
  const explicit = calculateThreeFeedRation({
    ...forageOnly,
    foragePDIN: 72,
    seuilPDI: 0,
  })
  assert.equal(explicit.seuilPDI, 0)
  assert.equal(explicit.rumenStatus, "deficit_nitrogen")
})

test("غياب PDIN: not_available دون كسر ودون تحذير", () => {
  const r = calculateThreeFeedRation({ ...forageOnly, foragePDIN: undefined })
  assert.equal(r.success, true)
  assert.equal(r.rumenStatus, "not_available")
  assert.equal(r.rmic, undefined)
  assert.match(r.rumenNote, /PDIN/)
})

test("خطوة 5 امتصاصية: عجز Ca=50 وP=35 وR=1.429 ونسبة 2.286", () => {
  const r = calculateThreeFeedRation({
    ...forageOnly,
    forageCalciumAbsorbable: 1.3,
    foragePhosphorusAbsorbable: 1.6,
    besoinCalciumAbsorbable: 63,
    besoinPhosphorusAbsorbable: 51,
  })
  assert.equal(r.mineralBasis, "absorbable")
  assert.equal(r.apportsCalciumAbsorbable, 13)
  assert.equal(r.apportsPhosphorusAbsorbable, 16)
  assert.equal(r.deficitCalciumAbsorbable, 50)
  assert.equal(r.deficitPhosphorusAbsorbable, 35)
  assert.ok(Math.abs((r.rMineral ?? 0) - 50 / 35) < 0.001)
  assert.ok(Math.abs((r.mineralSupplementCaPRatio ?? 0) - 1.6 * (50 / 35)) < 0.001)
  assert.match(r.mineralRatioNote ?? "", /امتصاصي/)
})

test("توافق خلفي: دون حقول جديدة يبقى الأساس الإجمالي مصرّحًا به", () => {
  const r = calculateThreeFeedRation({
    ...base,
    besoinCalcium: 80,
    besoinPhosphorus: 55,
  })
  assert.equal(r.mineralBasis, "total")
  assert.match(r.mineralRatioNote ?? "", /إجمالي/)
  assert.equal(r.rumenStatus, "not_available")
})

test("مخطط التخزين: يقبل الحقول الجديدة ويرفض التالفة ويبقي القديمة", () => {
  const old = {
    id: "1", name: "Foin", type: "forage", dryMatter: 85, crudeProtein: 10,
    digestibleProtein: 60, ufl: 0.7, ufv: 0.65, ndf: 55, adf: 32,
    calcium: 6, phosphorus: 2.5, magnesium: 1.5, potassium: 18, sodium: 0.5,
    price: 0.15, availability: 1000,
  }
  const withNew = { ...old, id: "2", pdin: 72, calciumAbsorbable: 1.8, phosphorusAbsorbable: 1.2 }
  const corrupt = { ...old, id: "3", pdin: "كثير" }
  const valid = validateStoredFeedLibrary([old, withNew, corrupt])
  assert.equal(valid?.length, 2)
  assert.equal(valid?.[1].pdin, 72)
})

test("هامش E اليدوي: يُصفَّر في وضع البقرة (BesUF شامل E) ويبقى في اليدوي", () => {
  // وضع البقرة: أي قيمة مدخلة تُصفَّر حتى لا يُحتسب E مرتين
  assert.equal(resolveManualCorrectionE(false, 1.24), 0)
  assert.equal(resolveManualCorrectionE(false, 0), 0)
  // الوضع اليدوي: BesUF خام، الهامش يمر كما هو
  assert.equal(resolveManualCorrectionE(true, 1.24), 1.24)

  // أثر فعلي: نتيجة وضع البقرة بهامش مدخل = النتيجة دون هامش حرفيًا،
  // بينما الهامش اليدوي يغيّر الكميات فعلًا
  const cowMode = calculateThreeFeedRation({
    ...base,
    correctionEnergetique: resolveManualCorrectionE(false, 1.24),
  })
  const noMargin = calculateThreeFeedRation(base)
  assert.equal(cowMode.qiForage, noMargin.qiForage)
  assert.equal(cowMode.qiConcentrate1, noMargin.qiConcentrate1)
  const manualMode = calculateThreeFeedRation({
    ...base,
    correctionEnergetique: resolveManualCorrectionE(true, 1.24),
  })
  assert.notEqual(manualMode.qiForage, noMargin.qiForage)
})
