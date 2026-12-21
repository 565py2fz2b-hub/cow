import assert from "node:assert/strict"
import { test } from "node:test"
import {
  calculateCalfEnergyNeeds,
  calculateCalfIntakeCapacity,
  calculateCalfProteinNeeds,
} from "@/lib/nutrition/calf-needs"
import { rationDcad } from "@/lib/commercial/dcad"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import type { Calf, FeedIngredient } from "@/types"

// إصلاح 2026-12-21: طاقة العجول كانت مضخّمة >2× (صيانة 0.07
// بوحدة Mcal لا UFL + نمو ثابت 4.6 UFL/كغ)؛ صارت استيفاءً من
// جداول INRA 2007 للعجول/العجلات. والأعلاف الخشنة f1–f5 صارت
// بقيم INRA 2007 الموثقة مع PDIN (فيعمل Rmic)، وبقي Cl/S ناقصًا
// صراحة لأن مصادره متضاربة (DCAD = null لا رقم مضلل).

function calf(bw: number, adg: number, standard: Calf["nutritionStandard"] = "INRA2018"): Calf {
  return {
    id: "calf",
    name: "Calf",
    breed: "Holstein",
    sex: "female",
    birthDate: "2026-01-01",
    birthWeight: 42,
    currentWeight: bw,
    targetWeight: 430,
    targetDailyGain: adg,
    healthStatus: "healthy",
    nutritionStandard: standard,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  }
}

const close = (actual: number, expected: number, tol: number) =>
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${actual} ≠ ${expected} ±${tol}`
  )

// عقد جداول INRA 2007 حرفيًا: [BW, ADG, UFL, PDI g, intake kg MS/UEB]
const TABLE_NODES: [number, number, number, number, number][] = [
  [50, 0.8, 1.5, 220, 0.9],
  [100, 0.5, 1.85, 220, 2.3], // ADG 0.5: استقراء خطي من عقدتي 0.6/0.8
  [100, 0.8, 2.3, 285, 2.3],
  [100, 1.0, 2.7, 326, 2.3],
  [150, 0.8, 3.2, 329, 3.6],
  [200, 0.8, 3.8, 373, 4.7],
  [300, 0.5, 4.15, 380, 6.6], // استيفاء بين عقدتي 0.4/0.6
  [300, 0.8, 5.0, 446, 6.6],
  [300, 1.0, 5.6, 483, 6.6],
]

test("calf energy/protein/intake: INRA 2007 table nodes", () => {
  for (const [bw, adg, ufl, pdi, intake] of TABLE_NODES) {
    const c = calf(bw, adg)
    close(calculateCalfEnergyNeeds(c).total, ufl, 0.05)
    close(calculateCalfProteinNeeds(c).total, pdi, 3)
    close(calculateCalfIntakeCapacity(c), intake, 0.05)
  }
})

test("calf regression: 100 kg / ADG 0.8 is 2.3 UFL, not 5.89", () => {
  const c = calf(100, 0.8)
  const energy = calculateCalfEnergyNeeds(c)
  close(energy.total, 2.3, 0.01)
  // صيانة INRA 2007: 0.041×100^0.75 = 1.30 UFL
  close(energy.maintenance, 1.3, 0.01)
  close(energy.growth, 1.0, 0.01)
  // كثافة مطلوبة واقعية: 2.3/2.3 = 1.0 UFL/kg DM (كانت 2.36)
  const density = energy.total / calculateCalfIntakeCapacity(c)
  assert.ok(density < 1.3, `density ${density}`)
})

test("calf: both saved standard keys give the unified INRA 2007 model", () => {
  const inra = calculateCalfEnergyNeeds(calf(100, 0.8, "INRA2018"))
  const nrc = calculateCalfEnergyNeeds(calf(100, 0.8, "NRC2001"))
  assert.deepEqual(inra, nrc)
})

test("calf: growth cost rises with weight (no flat 4.6 factor)", () => {
  const costPerKg = (bw: number) =>
    calculateCalfEnergyNeeds(calf(bw, 0.8)).growth / 0.8
  assert.ok(costPerKg(50) < costPerKg(100))
  assert.ok(costPerKg(100) < costPerKg(300))
  assert.ok(costPerKg(300) < 3)
})

const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]
const feed = (id: string) => {
  const f = library.find((x) => x.id === id)
  assert.ok(f, `feed ${id} missing`)
  return f
}

test("roughages f1-f5: documented INRA 2007 PDIN/PDIE/UFL packages", () => {
  // [id, UFL, PDIN, PDIE]
  const expected: [string, number, number, number][] = [
    ["f1", 0.9, 42, 65], // Ensilage de maïs (PDIE كانت 45)
    ["f2", 0.85, 82, 71], // متوسط موثق محسوب INRA 2007
    ["f3", 0.74, 118, 68], // FE 5140 (PDIE كانت 100)
    ["f4", 0.62, 107, 87], // FF 3350
    ["f5", 0.63, 58, 73], // foin de graminées qualité moyenne
  ]
  for (const [id, ufl, pdin, pdie] of expected) {
    const f = feed(id)
    assert.equal(f.ufl, ufl, `${id} ufl`)
    assert.equal(f.pdin, pdin, `${id} pdin`)
    assert.equal(f.digestibleProtein, pdie, `${id} pdie`)
    assert.ok(f.sourceBasis?.includes("SYSTEM_BASIS"), `${id} sourceBasis`)
  }
  // نشا سيلاج الذرة موثق Feedipedia؛ Cl/S تبقى ناقصة صراحة
  assert.equal(feed("f1").starch, 29.1)
  for (const id of ["f1", "f2", "f3", "f4", "f5"]) {
    assert.equal(feed(id).chloride, undefined, `${id} chloride`)
    assert.equal(feed(id).sulfur, undefined, `${id} sulfur`)
  }
})

test("dcad: default roughage ration reports not-computed, lab Cl/S computes", () => {
  // عليقة close-up نموذجية من المكتبة الافتراضية: DCAD غير محسوب
  // صراحة (Cl/S ناقصة في الخشنات) بدل رقم مضلل
  const blocked = rationDcad([
    { feed: feed("f1"), kgMsPerHead: 6 },
    { feed: feed("f5"), kgMsPerHead: 3 },
    { feed: feed("c1"), kgMsPerHead: 1 },
  ])
  assert.equal(blocked.dcadMeqPerKgMs, null)
  assert.deepEqual(blocked.missingElements.sort(), ["chloride", "sulfur"])

  // بإدخال تحليل مخبري Cl/S للخشنات يُحسب DCAD فعليًا
  const withLab = (f: FeedIngredient, chloride: number, sulfur: number) => ({
    ...f,
    chloride,
    sulfur,
  })
  const ok = rationDcad([
    { feed: withLab(feed("f1"), 2.0, 1.1), kgMsPerHead: 6 },
    { feed: withLab(feed("f5"), 5.4, 1.8), kgMsPerHead: 3 },
    { feed: feed("c1"), kgMsPerHead: 1 },
  ])
  assert.ok(ok.dcadMeqPerKgMs !== null && Number.isFinite(ok.dcadMeqPerKgMs))
  assert.deepEqual(ok.missingElements, [])
})

test("rmic inputs: PDIN coverage of a silage ration is now complete", () => {
  // قبل الإصلاح تغطية PDIN في عليقة سيلاج نموذجية 27-38% فقط؛
  // الآن كل مكوّنات عليقة f1+f4+c1+c5 تحمل PDIN فيعمل Rmic
  const ration: [string, number][] = [
    ["f1", 12],
    ["f4", 3],
    ["c1", 3.5],
    ["c5", 2],
  ]
  let pdin = 0
  let pdie = 0
  let ufl = 0
  for (const [id, kg] of ration) {
    const f = feed(id)
    assert.ok(typeof f.pdin === "number", `${id} pdin`)
    pdin += (f.pdin as number) * kg
    pdie += f.digestibleProtein * kg
    ufl += f.ufl * kg
  }
  const rmic = (pdin - pdie) / ufl
  assert.ok(Number.isFinite(rmic))
  // حساب يدوي: PDIN=42*12+107*3+69*3.5+384*2=1834.5
  // PDIE=65*12+87*3+95*3.5+264*2=1901.5، UFL=0.9*12+0.62*3+1.26*3.5+1.18*2=19.43
  close(rmic, (1834.5 - 1901.5) / 19.43, 0.01)
})

test("calf edge cases: zero/tiny/negative inputs stay sane", () => {
  for (const c of [calf(0, 0.8), calf(-50, 0.8)]) {
    assert.deepEqual(calculateCalfEnergyNeeds(c), {
      maintenance: 0,
      growth: 0,
      total: 0,
    })
    assert.equal(calculateCalfIntakeCapacity(c), 0)
  }
  // وزن صغير جدًا: يُثبَّت عند حد الجدول 50 كغ، لا أرقام عبثية
  const tiny = calculateCalfEnergyNeeds(calf(20, 0.8))
  close(tiny.total, 1.5, 0.01)
  assert.ok(tiny.growth >= 0)
  // نمو صفر/سالب: الإجمالي لا ينزل تحت الصيانة
  for (const adg of [0, -0.5]) {
    const e = calculateCalfEnergyNeeds(calf(100, adg))
    assert.ok(e.total >= e.maintenance, `adg ${adg}`)
    assert.ok(e.growth >= 0)
    const p = calculateCalfProteinNeeds(calf(100, adg))
    assert.ok(p.total >= p.maintenance && p.growth >= 0)
  }
  // وزن فوق الجدول: تثبيت عند 600 كغ
  close(calculateCalfEnergyNeeds(calf(900, 0.8)).total, 8.6, 0.01)
})

test("dcad hand calculation: mEq conversion step by step", () => {
  // عليقة: سيلاج ذرة f1 مخبري Cl/S ‏6 كغ MS + دريس f5 مخبري
  // 3 كغ + ذرة c1 ‏1 كغ. يدويًا لكل علف (g/kg DM):
  // f1: Na0.3 K10 Cl2.0 S1.1 ← (0.3/22.99 + 10/39.10 − 2/35.45 − 1.1/16.03)×1000
  // f5: Na0.8 K22 Cl5.4 S1.8 ← (0.8/22.99 + 22/39.10 − 5.4/35.45 − 1.8/16.03)×1000
  // c1: Na? K? من المكتبة، Cl0.6 S1.3 (feedtables Maize)
  const f1 = { ...feed("f1"), chloride: 2.0, sulfur: 1.1 }
  const f5 = { ...feed("f5"), chloride: 5.4, sulfur: 1.8 }
  const c1 = feed("c1")
  const hand = (na: number, k: number, cl: number, s: number) =>
    (na / 22.99 + k / 39.1 - cl / 35.45 - s / 16.03) * 1000
  const expected =
    (hand(f1.sodium, f1.potassium, 2.0, 1.1) * 6 +
      hand(f5.sodium, f5.potassium, 5.4, 1.8) * 3 +
      hand(c1.sodium, c1.potassium, c1.chloride as number, c1.sulfur as number) * 1) /
    10
  const result = rationDcad([
    { feed: f1, kgMsPerHead: 6 },
    { feed: f5, kgMsPerHead: 3 },
    { feed: c1, kgMsPerHead: 1 },
  ])
  close(result.dcadMeqPerKgMs as number, expected, 0.001)
})
