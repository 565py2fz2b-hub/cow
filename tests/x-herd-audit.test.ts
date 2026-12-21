import assert from "node:assert/strict"
import { test } from "node:test"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import { INRA_STANDARDS } from "@/data/nutrition"
import { importCowsCsv } from "@/lib/commercial/importer"
import { evaluateMurphyWater } from "@/lib/commercial/physiology"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { analyzeGroupAllotment } from "@/lib/nutrition/group-allotment"
import { calculateHerdMilkAverages } from "@/lib/nutrition/herd-averages"
import {
  DEFAULT_GESTATION_DAYS,
  expectedCalvingFromInsemination,
} from "@/lib/nutrition/dates"
import { calculateWaterNeeds } from "@/lib/nutrition/cow-needs"
import type { Cow, FeedIngredient } from "@/types"
import { X_HERD_CSV, X_HERD_REFERENCE_DATE } from "./x-herd-fixture"

// PR #24: إغلاق ثغرات قطيع X01–X18 (بنود Alaeddine 1–7).
const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]
const imported = importCowsCsv(X_HERD_CSV, {
  referenceDate: X_HERD_REFERENCE_DATE,
})
const byTag = new Map(imported.cows.map((cow) => [cow.earTag, cow]))
const cow = (tag: string): Cow => {
  const found = byTag.get(tag)
  assert.ok(found, tag)
  return found
}
const rationOf = (cows: Cow[]) =>
  validateRation(cows, optimizeRation(cows, library), library)
const hasWarning = (tag: string, fragment: string) =>
  rationOf([cow(tag)]).warnings.some((w) => w.includes(fragment))

test("X-herd importer: 18/18 واشتقاق الولادة المتوقعة من التلقيح+280", () => {
  assert.equal(imported.stats.imported, 18)
  assert.equal(imported.stats.rejected, 0)
  assert.equal(DEFAULT_GESTATION_DAYS, 280)
  assert.equal(
    expectedCalvingFromInsemination("2026-03-13"),
    "2026-12-18"
  )
  // X10: تلقيح 2026-03-13 + 280 = 2026-12-18، فالحمل
  // الفعّال في 2026-12-20 هو 282 كما في الملف (لا إزاحة)
  assert.equal(cow("X10").inseminationDate, "2026-03-13")
  assert.equal(cow("X10").calvingDate, "2026-12-18")
  assert.equal(cow("X09").calvingDate, "2027-01-28")
})

test("بند1 X09 Far-off: DM≥1.50%BW ودبس≤5% وبروتين ضمن الحد", () => {
  const x09 = cow("X09")
  const v = rationOf([x09])
  assert.ok(v.totalDM / x09.weight >= 0.015, `${v.totalDM}`)
  assert.ok(v.molassesPercent <= 5.0, `${v.molassesPercent}`)
  assert.ok(v.proteinBalance <= 15 && v.proteinBalance >= -5)
  assert.ok(Math.abs(v.energyBalance) <= 5)
  assert.equal(v.isBalanced, true)
  // Close-up أيضًا (X14) تبقى فوق الأرضية
  const x14 = cow("X14")
  assert.ok(rationOf([x14]).totalDM / x14.weight >= 0.015)
})

test("بند2 X04: لا ملاحظة أواخر إدرار (AND) + تنبيه إنتاج مبكر منخفض", () => {
  const v = rationOf([cow("X04")])
  assert.ok(!v.warnings.some((w) => w.includes("أواخر إدرار")))
  assert.ok(
    v.warnings.some((w) => w.includes("إنتاج منخفض غير متوقع"))
  )
  // بقرة مبكرة طبيعية (X03: ‏34كغ DIM25) لا تُنبَّه
  assert.ok(!hasWarning("X03", "إنتاج منخفض غير متوقع"))
  // X01 DIM3 صعود طبيعي لا يُنبَّه
  assert.ok(!hasWarning("X01", "إنتاج منخفض غير متوقع"))
})

test("بند3 إنذارات: سمنة X08، خصب X11، نحافة Close-up X14", () => {
  assert.ok(hasWarning("X08", "سمنة قبل التجفيف"))
  assert.ok(hasWarning("X11", "تأخر حمل"))
  const x14 = rationOf([cow("X14")])
  assert.ok(x14.warnings.some((w) => w.includes("نحافة Close-up")))
  assert.ok(
    x14.recommendations.some((r) =>
      r.includes("لا تدفع ΔBW عاليًا")
    )
  )
  // لا إنذار خصب لحامل ولا سمنة لطبيعية
  assert.ok(!hasWarning("X15", "تأخر حمل"))
  assert.ok(!hasWarning("X07", "سمنة قبل التجفيف"))
})

test("بند4 برد X13: تنبيه تجمد وأرضية Murphy عند −30", () => {
  assert.ok(hasWarning("X13", "برد"))
  assert.ok(hasWarning("X13", "تجمد المشارب"))
  const atMinus30 = evaluateMurphyWater({
    dryMatterIntakeKg: 20,
    milkKgPerDay: 25,
    sodiumIntakeG: 40,
    minTemperatureC: -30,
  }).waterLitersPerHead
  const atMinus10 = evaluateMurphyWater({
    dryMatterIntakeKg: 20,
    milkKgPerDay: 25,
    sodiumIntakeG: 40,
    minTemperatureC: -10,
  }).waterLitersPerHead
  assert.equal(atMinus30, atMinus10)
  assert.ok(atMinus30 > 30)
  const cowWater = calculateWaterNeeds(
    { ...cow("X13"), minTemperatureC: -30 },
    { dryMatterIntakeKg: 20, sodiumIntakeG: 40 }
  )
  assert.ok(cowWater > 30)
})

test("بند5 X10 حمل282: متأخرة بيومين لا خلال ≤3 أيام", () => {
  // تثبيت «اليوم»: أيام الحمل صريحة وبلا calvingDate حتى لا
  // يُشتق الحمل من تاريخ الجهاز (قنبلة تاريخ كانت تحمرّ كل
  // يوم بعد 2026-12-20).
  const v = rationOf([{ ...cow("X10"), daysPregnant: 282, calvingDate: undefined }])
  assert.ok(
    v.warnings.some((w) => w.includes("متأخرة عن الموعد المتوقع بـ2"))
  )
  assert.ok(!v.warnings.some((w) => w.includes("خلال ≤3")))
  // 277: قرب ولادة خلال ≤3؛ 280: اليوم
  const at277 = rationOf([{ ...cow("X10"), daysPregnant: 277, calvingDate: undefined }])
  assert.ok(at277.warnings.some((w) => w.includes("قرب الولادة")))
  const at280 = rationOf([{ ...cow("X10"), daysPregnant: 280, calvingDate: undefined }])
  assert.ok(at280.warnings.some((w) => w.includes("خلال ≤0")))
})

test("بند6 Alert fatigue: نقص البيانات هادئ والأحمر للحالات الحاسمة", () => {
  // بقرة حلوب عادية: لا تحذير نقص بيانات في warnings
  const normal = rationOf([cow("X07")])
  assert.ok(
    !normal.warnings.some((w) => w.includes("فحص") && w.includes("ناقص"))
  )
  assert.ok(normal.dataQualityNotices.length > 0)
  assert.ok(
    normal.dataQualityNotices.every((n) => n.startsWith("ℹ️"))
  )
  // DCAD Close-up (X14) أحمر في warnings
  const closeUp = rationOf([cow("X14")])
  assert.ok(
    closeUp.warnings.some(
      (w) => w.startsWith("🔴") && w.includes("DCAD")
    )
  )
  // نشا عند SARA (X12/X17) أحمر
  assert.ok(
    rationOf([cow("X12")]).warnings.some(
      (w) => w.startsWith("🔴") && w.includes("النشا")
    )
  )
  assert.ok(
    rationOf([cow("X17")]).warnings.some(
      (w) => w.startsWith("🔴") && w.includes("النشا")
    )
  )
})

test("بند7 X05: Ca/P ضمن ±5% بعد رفع سقف المكملات النسبي", () => {
  const v = rationOf([cow("X05")])
  assert.ok(Math.abs(v.calciumBalance) <= 5, `${v.calciumBalance}`)
  assert.ok(Math.abs(v.phosphorusBalance) <= 5, `${v.phosphorusBalance}`)
})

test("بند7 ΔBW: ‏2.89 UFL/كغ = NRC ‏4.92 Mcal ÷ 1.70 لا نصفها", () => {
  assert.equal(
    INRA_STANDARDS.WEIGHT_CHANGE.LOSS_CREDIT_UFL_PER_KG,
    2.89
  )
  const v = rationOf([cow("X05")])
  // فقدان صريح 1.2 كغ × 2.89 = 3.468 UFL
  assert.ok(Math.abs(v.explicitWeightLossCreditUfl - 3.468) < 0.001)
})

test("بند7 TB/TP=0 للجافات لا تدخل متوسطات القطيع", () => {
  const all = calculateHerdMilkAverages(imported.cows)
  const lactatingOnly = calculateHerdMilkAverages(
    imported.cows.filter((c) => c.dailyMilkProduction > 0)
  )
  assert.equal(all.fatPercent, lactatingOnly.fatPercent)
  assert.equal(all.proteinPercent, lactatingOnly.proteinPercent)
  assert.equal(all.eligibleCowCount, 15)
  assert.ok((all.fatPercent ?? 0) > 3.5)
  const dryOnly = calculateHerdMilkAverages([cow("X09"), cow("X10")])
  assert.equal(dryOnly.fatPercent, null)
})

test("بند7 X18: وسم تجفيف فوري عند دمجها بمجموعة حلوب", () => {
  const group = analyzeGroupAllotment([cow("X15"), cow("X18")])
  assert.ok(
    group.warnings.some((w) =>
      w.includes("مستحقة للتجفيف الفوري")
    )
  )
  const alone = analyzeGroupAllotment([cow("X18")])
  assert.ok(
    !alone.warnings.some((w) =>
      w.includes("مستحقة للتجفيف الفوري")
    )
  )
  assert.ok(hasWarning("X18", "تجفيف متأخر"))
})

test("X-herd كامل: لا عليقة غير متوازنة بلا سبب مصرّح", () => {
  for (const c of imported.cows) {
    const v = rationOf([c])
    assert.ok(
      v.isBalanced || v.criticalEnergyDeficit || v.balanceReasons.length > 0,
      c.earTag
    )
  }
})
