import assert from "node:assert/strict"
import { test } from "node:test"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import { feedDcad } from "@/lib/commercial/dcad"
import { importCowsCsv } from "@/lib/commercial/importer"
import {
  calculateDryCowWaterNeeds,
  calculateGestationIntakeIndex,
  calculateProteinNeeds,
  getPregnancyStage,
  resolveGrowthGain,
} from "@/lib/nutrition/cow-needs"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import type { Cow, FeedIngredient } from "@/types"

// PR #28 (تحسينات MT): فصل حكم ΔBW الصريح عن عجز
// العليقة، إصلاح عليقة الجافات MT-08B/C، حد FPR
// الشامل 1.400، وتأكيدات صريحة متبقية.
const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]

const base: Cow = {
  id: "mt-base",
  name: "Base-600-A1",
  earTag: "REF-BASE",
  breed: "Holstein",
  birthDate: "2022-12-20",
  weight: 600,
  lactationNumber: 2,
  daysInMilk: 120,
  dailyMilkProduction: 30,
  milkFat: 4.0,
  milkProtein: 3.1,
  bodyConditionScore: 2.5,
  calvingBodyConditionScore: 2.5,
  pregnancyStatus: "open",
  daysPregnant: 0,
  housingSystem: "A1",
  animalCategory: "lactatingCow",
  dailyWeightChangeKg: 0,
  minTemperatureC: 15,
  lastCalvingDate: "2026-08-22",
}

const rationOf = (cow: Cow) =>
  validateRation([cow], optimizeRation([cow], library), library)

test("MT-05A: ΔBW صريح يغطي الصافي ليس عجز عليقة حرجًا + أصفر فيزيولوجي", () => {
  const mt05a: Cow = { ...base, dailyWeightChangeKg: -0.5 }
  const v = rationOf(mt05a)
  assert.equal(v.criticalEnergyDeficit, false)
  assert.notEqual(v.verdict, "critical_deficit")
  assert.ok(Math.abs(v.energyBalance) < 5, String(v.energyBalance))
  assert.ok(
    v.warnings.some((w) => w.includes("تعبئة مستمرة عند BCS متدنٍ")),
    v.warnings.join(" | ")
  )
  assert.ok(!v.warnings.some((w) => w.includes("عجز طاقة حرج")))
  // BCS مرتفع: ملاحظة فقدان مخطط فقط
  const fat = rationOf({ ...mt05a, bodyConditionScore: 3.75 })
  assert.ok(
    fat.warnings.some((w) => w.includes("فقدان وزن مخطط")),
    fat.warnings.join(" | ")
  )
  assert.ok(
    !fat.warnings.some((w) => w.includes("تعبئة مستمرة"))
  )
  // عجز دون الصافي نفسه يبقى حرجًا (C02/Reem نمط):
  // عليقة فارغة الطاقة مقابل صافي موجب
  const starved = validateRation(
    [mt05a],
    [{ ingredientId: "f7", quantity: 1 }],
    library
  )
  assert.equal(starved.criticalEnergyDeficit, true)
})

test("MT-08C جيرسي جافة240: إصلاح Ca لا يبدأ بلا مشغّل — الآن متوازنة", () => {
  const cow: Cow = {
    ...base,
    name: "Gest-Jer-240",
    breed: "Jersey",
    weight: 340,
    daysInMilk: 0,
    dailyMilkProduction: 0,
    milkFat: 0,
    milkProtein: 0,
    bodyConditionScore: 3,
    calvingBodyConditionScore: 3,
    pregnancyStatus: "dry",
    animalCategory: "dryCow",
    daysPregnant: 240,
    inseminationDate: "2026-04-24",
  }
  const v = rationOf(cow)
  assert.equal(v.isBalanced, true, v.balanceReasons.join("; "))
  assert.ok(v.calciumBalance <= 30, String(v.calciumBalance))
  assert.ok(v.totalDM / 340 >= 0.015, String(v.totalDM))
})

test("MT-08B هولشتاين جافة210: DM≥1.5%BW وكثافة ~0.66 وطاقة داخل ±5%", () => {
  const cow: Cow = {
    ...base,
    name: "Gest-Hol-210",
    weight: 700,
    daysInMilk: 0,
    dailyMilkProduction: 0,
    milkFat: 0,
    milkProtein: 0,
    bodyConditionScore: 3,
    calvingBodyConditionScore: 3,
    pregnancyStatus: "dry",
    animalCategory: "dryCow",
    daysPregnant: 210,
    inseminationDate: "2026-05-24",
  }
  const v = rationOf(cow)
  assert.ok(v.totalDM >= 10.5, String(v.totalDM))
  assert.ok(Math.abs(v.energyBalance) <= 5, String(v.energyBalance))
  assert.equal(v.isBalanced, true, v.balanceReasons.join("; "))
  assert.ok(
    !v.warnings.some((w) => w.includes("مادة جافة الجافات منخفضة")),
    v.warnings.join(" | ")
  )
})

test("FPR حد 1.400 شامل في الطبيعي: 1.399/1.400 صامت و1.401 أصفر", () => {
  const fprCow = (tb: number): Cow => ({
    ...base,
    daysInMilk: 45,
    milkFat: tb,
    milkProtein: 3.0,
    lastCalvingDate: "2026-11-05",
  })
  for (const tb of [4.197, 4.2]) {
    const v = rationOf(fprCow(tb))
    assert.ok(
      !v.warnings.some((w) => w.includes("كيتوزية")),
      `${tb}: ${v.warnings.join(" | ")}`
    )
  }
  const above = rationOf(fprCow(4.203))
  assert.ok(
    above.warnings.some((w) => w.includes("مراقبة كيتوزية")),
    above.warnings.join(" | ")
  )
  // ترقية BCS تبقى عند الحد نفسه (1.35–1.40 مع هبوط)
  const upgraded = rationOf({
    ...fprCow(4.2),
    calvingBodyConditionScore: 3.25,
  })
  assert.ok(
    upgraded.warnings.some((w) =>
      w.includes("مراقبة كيتوزية مرقّاة")
    ),
    upgraded.warnings.join(" | ")
  )
})

test("MT-09: قرار max موحّد بكيرة L1 فرع واحد UFL+PDI", () => {
  const heifer: Cow = {
    ...base,
    weight: 540,
    lactationNumber: 1,
    birthDate: "2024-07-21",
    lastCalvingDate: "2026-09-21",
    daysInMilk: 90,
    dailyMilkProduction: 25,
    dailyWeightChangeKg: 0.25,
  }
  const merged = resolveGrowthGain(heifer)
  assert.equal(merged.branch, "gain")
  assert.ok(Math.abs(merged.ufl - 0.7525) < 0.001)
  assert.ok(Math.abs(merged.pdi - 32.5) < 0.001)
  const small = resolveGrowthGain({
    ...heifer,
    dailyWeightChangeKg: 0.1,
  })
  assert.equal(small.branch, "growth")
  assert.ok(Math.abs(small.ufl - 0.7) < 0.001)
  assert.ok(Math.abs(small.pdi - 55) < 0.001)
})

test("استمرارية الحمل 210→211 و240→241 بلا قفزات", () => {
  for (const boundary of [210, 240]) {
    const before = getPregnancyStage(boundary, base)!
    const after = getPregnancyStage(boundary + 1, base)!
    assert.ok(
      Math.abs(after.ufl - before.ufl) <= 0.08,
      `${boundary}: ${before.ufl}→${after.ufl}`
    )
    assert.ok(
      Math.abs(after.pdi - before.pdi) <= 8,
      `${boundary}: ${before.pdi}→${after.pdi}`
    )
  }
})

test("مدة حمل مزرعة 285: IG وتأخر واشتقاق ولادة متوقعة", () => {
  // IG عند أسبوع الولادة المرجعي 285/7 ثابت 0.800
  assert.ok(
    Math.abs(calculateGestationIntakeIndex(285 / 7, 285) - 0.8) <
      1e-9
  )
  assert.ok(
    Math.abs(calculateGestationIntakeIndex(294 / 7, 285) - 0.8) <
      1e-9
  )
  // عند 280/7 مع مرجع 285 لم يبلغ الأرضية بعد
  assert.ok(calculateGestationIntakeIndex(40, 285) > 0.8)
  const csv = [
    "ear_tag,name,breed,housing,birth_date,lactation_number,bw_kg,last_calving_date,dim,milk_kg,tb_pct,tp_pct,bcs,calving_bcs,insemination_date,gestation_days,delta_bw_kg,temp_min_c,potential_305_kg,status",
    "G285,Gest285,Holstein,A1,2022-12-20,2,650,2025-11-15,0,0,0,0,3.0,3.0,2026-03-10,285,0,15,,dry",
  ].join("\n")
  const imported = importCowsCsv(csv, {
    referenceDate: "2026-12-20",
    gestationDays: 285,
  }).cows[0]
  // 2026-03-10 + 285 يومًا = 2026-12-20
  assert.equal(imported.calvingDate, "2026-12-20")
})

test("Holter جافة 22.66L وDCAD مثال −130.95 mEq/kg DM", () => {
  // −10.34 + 0.2296×45 + 2.212×10 + 0.03944×14 = 22.66
  const holter = calculateDryCowWaterNeeds({
    dryMatterIntakeKg: 10,
    dietDryMatterPercent: 45,
    dietCrudeProteinPercent: 14,
  })
  assert.ok(Math.abs(holter - 22.66) < 0.01, String(holter))
  // مثال مبني وموثق: Na1.0 K6.0 Cl9.0 S1.1866 غ/كغ DM
  // (1/22.99+6/39.10−9/35.45−1.1866/16.03)×1000=−130.95
  const feed = {
    ...library[0],
    id: "dcad-anionic-example",
    sodium: 1.0,
    potassium: 6.0,
    chloride: 9.0,
    sulfur: 1.1866,
  } as FeedIngredient
  const dcad = feedDcad(feed).dcadMeqPerKgMs as number
  assert.ok(Math.abs(dcad - -130.95) < 0.05, String(dcad))
})

test("MT-02: PDI ثابت بين A1 وA2 (الإيواء طاقة فقط)", () => {
  const a1 = calculateProteinNeeds(base).total
  const a2 = calculateProteinNeeds({
    ...base,
    housingSystem: "A2",
  }).total
  assert.ok(Math.abs(a1 - a2) < 1e-9, `${a1} vs ${a2}`)
})
