import assert from "node:assert/strict"
import { test } from "node:test"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import { INRA_STANDARDS } from "@/data/nutrition"
import { importCowsCsv, suggestColumnMapping } from "@/lib/commercial/importer"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { validateStoredCows } from "@/lib/storage-schema"
import type { Cow, FeedIngredient } from "@/types"
import {
  C_HERD_CSV,
  C_HERD_ERROR_ROWS,
  C_HERD_REFERENCE_DATE,
} from "./c-herd-fixture"
import { pinToday } from "./fixed-clock"

// القطيع مُعايَر على 2026-12-20 (DIM وأيام الحمل في الملف).
// حساب الحمل من تاريخ الولادة المتوقع يستخدم تاريخ اليوم،
// فيجب تثبيت الساعة وإلا انكسر التدقيق كلما تقدّم التقويم.
pinToday(C_HERD_REFERENCE_DATE)

// إصلاح مركّز بعد اختبار قطيع C01–C18: مستورد كامل
// الحقول، جافات مخففة بقش، بوابة بيانات ناقصة، حكم
// سعة أواخر الإدرار، كيتوز مبكر خفيف، وتدقيق ΔBW.
const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]
const imported = importCowsCsv(C_HERD_CSV, {
  referenceDate: C_HERD_REFERENCE_DATE,
})
const byTag = new Map(imported.cows.map((cow) => [cow.earTag, cow]))
const cow = (tag: string): Cow => {
  const found = byTag.get(tag)
  assert.ok(found, tag)
  return found
}
const rationOf = (cows: Cow[]) =>
  validateRation(cows, optimizeRation(cows, library), library)

test("C-herd importer: ربط كل أعمدة cows_all_cases.csv دون سرقة تقريبية", () => {
  const headers = C_HERD_CSV.split("\n")[0].split(",")
  const mapping = suggestColumnMapping(headers)
  assert.equal(mapping.earTag, "ear_tag")
  assert.equal(mapping.weight, "bw_kg")
  assert.equal(mapping.dailyWeightChangeKg, "delta_bw_kg")
  assert.equal(mapping.milkFat, "tb_pct")
  assert.equal(mapping.milkProtein, "tp_pct")
  assert.equal(mapping.housingSystem, "housing")
  assert.equal(mapping.bodyConditionScore, "bcs")
  assert.equal(mapping.calvingBodyConditionScore, "calving_bcs")
  assert.equal(mapping.inseminationDate, "insemination_date")
  assert.equal(mapping.minTemperatureC, "temp_min_c")
  assert.equal(mapping.potential305MilkKg, "potential_305_kg")
  assert.equal(mapping.pregnancyStatus, "status")
})

test("C-herd importer: استيراد 18/18 بكل الحقول والحالات", () => {
  assert.equal(imported.stats.imported, 18)
  assert.equal(imported.stats.rejected, 0)
  assert.deepEqual(imported.errors, [])

  const c01 = cow("C01")
  assert.equal(c01.animalCategory, "lactatingCow")
  assert.equal(c01.pregnancyStatus, "open") // lactating + حمل 0
  assert.equal(c01.weight, 650)
  assert.equal(c01.milkFat, 4.2)
  assert.equal(c01.milkProtein, 3.1)
  assert.equal(c01.housingSystem, "A2")
  assert.equal(c01.calvingBodyConditionScore, 3.25)
  assert.equal(c01.dailyWeightChangeKg, undefined) // فارغ = غير مسجل
  assert.equal(c01.minTemperatureC, 15)

  assert.equal(cow("C02").dailyWeightChangeKg, -0.6)
  assert.equal(cow("C04").housingSystem, "A3")
  assert.equal(cow("C06").housingSystem, "A1")
  assert.equal(cow("C05").pregnancyStatus, "pregnant") // lactating + حمل 65
  assert.equal(cow("C05").inseminationDate, "2026-10-16")
  assert.equal(cow("C12").minTemperatureC, 28)
  assert.equal(cow("C18").potential305MilkKg, 2500)

  const c16 = cow("C16")
  assert.equal(c16.animalCategory, "dryCow")
  assert.equal(c16.pregnancyStatus, "dry")
  assert.equal(c16.milkFat, 0) // TB فارغ لجافة = 0 صريح بتحذير
  assert.equal(c16.milkProtein, 0)
  assert.equal(c16.inseminationDate, "2026-03-30")
  assert.equal(c16.daysPregnant, 265)
  assert.ok(
    imported.warnings.some(
      (w) => w.code === "blank-cell" && w.field === "milkFat"
    )
  )
  // لا تحذيرات غياب أعمدة حيوية: كلها موجودة في الملف
  assert.ok(
    !imported.warnings.some((w) => w.code === "missing-vital-column")
  )
  // توافق التخزين: inseminationDate يبقى بعد التحقق
  const stored = validateStoredCows(imported.cows)
  assert.equal(stored?.length, 18)
  assert.equal(
    stored?.find((c) => c.earTag === "C16")?.inseminationDate,
    "2026-03-30"
  )
})

test("C-herd importer: رفض صفوف الأخطاء الستة كلها", () => {
  const result = importCowsCsv(`${C_HERD_CSV}\n${C_HERD_ERROR_ROWS}`, {
    referenceDate: C_HERD_REFERENCE_DATE,
  })
  assert.equal(result.stats.imported, 18)
  assert.equal(result.stats.rejected, 6)
  const codes = result.errors.map((e) => e.code)
  for (const code of [
    "duplicate-ear-tag",
    "invalid-status",
    "missing-required", // وزن فارغ في عمود حيوي
    "out-of-range", // TB=12 وΔBW=-3
    "invalid-date",
  ]) {
    assert.ok(codes.includes(code as never), code)
  }
  assert.equal(
    result.errors.filter((e) => e.code === "out-of-range").length,
    2
  )
})

test("C-herd importer: غياب عمود حيوي تحذير معلن لا افتراضي صامت", () => {
  const result = importCowsCsv("ear_tag,milk_kg\nX1,30", {
    referenceDate: C_HERD_REFERENCE_DATE,
  })
  assert.equal(result.stats.imported, 1) // توافق الاستيراد القديم
  const missing = result.warnings.filter(
    (w) => w.code === "missing-vital-column"
  )
  assert.ok(missing.some((w) => w.field === "weight" && w.message.includes("650")))
  assert.ok(missing.some((w) => w.field === "milkFat"))
  assert.ok(missing.some((w) => w.field === "bodyConditionScore"))
})

test("C15–C17 جافات: دبس ≤5% وMS ≥1.5% وزن وبروتين ضمن التوازن", () => {
  for (const tag of ["C15", "C16", "C17"]) {
    const animal = cow(tag)
    const validation = rationOf([animal])
    assert.ok(
      validation.molassesPercent <= 5.0,
      `${tag} molasses ${validation.molassesPercent}`
    )
    assert.ok(
      validation.totalDM / animal.weight >= 0.015,
      `${tag} DM%BW ${(validation.totalDM / animal.weight) * 100}`
    )
    assert.ok(
      validation.proteinBalance >= -5 && validation.proteinBalance <= 15,
      `${tag} protein ${validation.proteinBalance}`
    )
    // PR #27: جافات مبدئية لبيانات كرش ناقصة
    assert.equal(validation.verdict, "balanced_provisional", tag)
    assert.equal(validation.isBalanced, true, tag)
    assert.ok(
      !validation.warnings.some((w) => w.includes("مادة جافة الجافات منخفضة")),
      tag
    )
  }
})

test("بوابة بيانات ناقصة: DCAD حرج في C16 والنشا حرج في SARA C08/C09", () => {
  const c16 = rationOf([cow("C16")])
  const dcadWarning = c16.warnings.find((w) => w.includes("فحص DCAD ناقص"))
  assert.ok(dcadWarning?.includes("حرج في Close-up"), dcadWarning)
  assert.ok(dcadWarning?.includes("Cl الكلور"), dcadWarning)
  assert.ok(dcadWarning?.includes("S الكبريت"), dcadWarning)
  assert.ok(dcadWarning?.includes("سيلاج العشب"), dcadWarning)

  for (const tag of ["C08", "C09"]) {
    const validation = rationOf([cow(tag)])
    const starchWarning = validation.warnings.find((w) =>
      w.includes("فحص النشا/النشا السريع ناقص")
    )
    assert.ok(starchWarning?.includes("حرج مع اشتباه SARA"), starchWarning)
    assert.ok(starchWarning?.includes("starch النشا"), starchWarning)
    assert.equal(validation.starchPercent, null)
  }
})

test("C14: سعة أواخر إدرار ملاحظة لا حكم، وتنبيه التجفيف باقٍ", () => {
  const validation = rationOf([cow("C14")])
  // PR #27: تركيب متوازن لكن بيانات كرش ناقصة = مبدئي
  assert.equal(validation.verdict, "balanced_provisional")
  assert.equal(validation.isBalanced, true)
  // ملاحظة السعة تظهر فقط إن بقي الاستغلال دون 85%
  // (عليقة PR #27 قد تملأ أكثر بعقوبة نقص البيانات)
  if (validation.totalDM < validation.intakeCapacity * 0.85) {
    assert.ok(
      validation.warnings.some((w) => w.includes("ملاحظة سعة أواخر إدرار")),
      validation.warnings.join(" | ")
    )
  }
  assert.ok(
    validation.warnings.some((w) => w.includes("تجفيف متأخر")),
    validation.warnings.join(" | ")
  )

  // بقرة مبكرة/عالية بنفس عليقة C14 القليلة السعة تبقى
  // غير متوازنة: الإعفاء لأواخر الإدرار فقط
  const earlyHigh: Cow = {
    ...cow("C14"),
    id: "early-high",
    name: "Early-High",
    daysInMilk: 60,
    dailyMilkProduction: 30,
    daysPregnant: 0,
    pregnancyStatus: "open",
  }
  const earlyValidation = validateRation(
    [earlyHigh],
    optimizeRation([cow("C14")], library),
    library
  )
  assert.notEqual(earlyValidation.verdict, "balanced")
})

test("C01 FPR مرقّاة بهبوط BCS، والأصفر >1.40 والأحمر >1.50", () => {
  // PR #27 عتبات مرجعية: C01 ‏1.355 داخل الطبيعي لكن
  // هبوط BCS ‏0.75 يرقّيها لمراقبة صفراء
  const c01 = rationOf([cow("C01")])
  assert.ok(
    c01.warnings.some((w) => w.includes("مراقبة كيتوزية مرقّاة")),
    c01.warnings.join(" | ")
  )
  const yellow: Cow = {
    ...cow("C01"),
    milkFat: 4.5, // 1.45
    bodyConditionScore: 3.25, // بلا هبوط: أصفر
  }
  assert.ok(
    rationOf([yellow]).warnings.some((w) =>
      w.includes("مراقبة كيتوزية (")
    )
  )
  // نفس النسبة مع هبوط 0.75: أحمر مرقّى (رتابة FPR)
  const upgradedRed: Cow = { ...cow("C01"), milkFat: 4.5 }
  assert.ok(
    rationOf([upgradedRed]).warnings.some(
      (w) =>
        w.includes("خطر كيتوزية مرتفع مرقّى") && w.includes("BHB")
    )
  )
  const red: Cow = { ...cow("C01"), milkFat: 4.8 } // 1.55
  assert.ok(
    rationOf([red]).warnings.some((w) =>
      w.includes("خطر كيتوزية مرتفع") && w.includes("BHB")
    )
  )
})

test("C02 تدقيق ΔBW: ‏0.60×2.89=1.73 UFL (NRC 4.92÷1.70) بلا سقف", () => {
  assert.equal(INRA_STANDARDS.WEIGHT_CHANGE.LOSS_CREDIT_UFL_PER_KG, 2.89)
  const validation = rationOf([cow("C02")])
  assert.ok(
    Math.abs(validation.explicitWeightLossCreditUfl - 1.734) < 1e-9,
    String(validation.explicitWeightLossCreditUfl)
  )
  assert.equal(validation.verdict, "critical_deficit")
})

test("Allotment بتقسيم FCM أدق: لا فرد ناقص <-5% ولا فائض >+12%", () => {
  const groups: string[][] = [
    ["C01"],
    ["C02"],
    ["C03", "C04"],
    ["C05", "C18"],
    ["C06", "C12"],
    ["C07", "C11"],
    ["C08", "C09"],
    ["C10", "C13"],
    ["C14"],
    ["C15"],
    ["C16", "C17"],
  ]
  for (const tags of groups) {
    const validation = rationOf(tags.map(cow))
    const distribution = validation.groupDistribution
    if (distribution) {
      assert.ok(
        distribution.minEnergyBalancePercent >= -5,
        `${tags} min ${distribution.minEnergyBalancePercent}`
      )
      assert.ok(
        distribution.maxEnergyBalancePercent <= 12,
        `${tags} max ${distribution.maxEnergyBalancePercent}`
      )
    }
    // المجموعات الحلوب المقسمة متوازنة أو عجز حرج مصرّح
    // به (C01/C02 منفردتان) لا غير متوازنة صامتة
    assert.notEqual(validation.verdict, "unbalanced", tags.join(","))
  }
})
