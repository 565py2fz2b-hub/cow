import assert from "node:assert/strict"
import { test } from "node:test"

import {
  activeCows,
  applyCalving,
  applyCulling,
  applyDryOff,
  applyInsemination,
  applyPregnancyConfirmation,
  applyRestore,
  buildHerdDashboard,
  type HerdCow,
} from "@/lib/commercial/herd-events"
import {
  assertValid,
  findDuplicateEarTag,
  normalizeEarTag,
  validateCowInput,
  validateOperatorDailyInput,
  validateRefusPercent,
} from "@/lib/commercial/input-validation"
import {
  calvingAlertThresholdDay,
  evaluateCalvingProximity,
  evaluateMurphyWater,
  evaluateWaterTroughAlert,
  expectedCalvingDate,
  rationSodiumIntakeG,
  resolveGestationDays,
} from "@/lib/commercial/physiology"
import {
  assertCan,
  can,
  createPinRecord,
  createSession,
  isSessionValid,
  isValidPinFormat,
  unlockSession,
  verifyPin,
} from "@/lib/commercial/roles"

function cow(overrides: Partial<HerdCow> = {}): HerdCow {
  return {
    id: "cow-1",
    name: "Bella",
    earTag: "DZ-001",
    breed: "Holstein",
    birthDate: "2022-01-01",
    weight: 650,
    lactationNumber: 2,
    daysInMilk: 120,
    dailyMilkProduction: 28,
    milkFat: 4.0,
    milkProtein: 3.2,
    bodyConditionScore: 3.0,
    pregnancyStatus: "open",
    ...overrides,
  }
}

// ---------- P1-10 أحداث ----------

test("ولادة: إدرار +1 وDIM1 fresh وBCS ولادة وتصفير حمل", () => {
  const before = cow({
    pregnancyStatus: "dry",
    daysPregnant: 278,
    calvingDate: "2026-12-22",
    expectedCalvingDate: "2026-12-22",
    dailyMilkProduction: 0,
  })
  const { cow: after, event } = applyCalving(before, {
    date: "2026-12-20",
    bcsAtCalving: 3.5,
  })
  assert.equal(after.lactationNumber, 3)
  assert.equal(after.daysInMilk, 1)
  assert.equal(after.calvingBodyConditionScore, 3.5)
  assert.equal(after.bodyConditionScore, 3.5)
  assert.equal(after.pregnancyStatus, "open")
  assert.equal(after.daysPregnant, undefined)
  assert.equal(after.calvingDate, undefined)
  assert.equal(after.lastCalvingDate, "2026-12-20")
  assert.equal(after.animalCategory, "lactatingCow")
  assert.equal(event.type, "calving")
  assert.equal(before.lactationNumber, 2) // الأصل لم يُمس
})

test("ولادة بكرة: 0 ← 1 وتنطفئ isHeifer", () => {
  const { cow: after } = applyCalving(
    cow({ lactationNumber: 0, isHeifer: true, animalCategory: "heifer" }),
    { date: "2026-12-20" }
  )
  assert.equal(after.lactationNumber, 1)
  assert.equal(after.isHeifer, false)
})

test("تجفيف: جافة بلا حليب والحمل باقٍ، وتكراره مرفوض", () => {
  const { cow: dry } = applyDryOff(
    cow({ pregnancyStatus: "pregnant", daysPregnant: 220, calvingDate: "2027-02-18" }),
    { date: "2026-12-20" }
  )
  assert.equal(dry.pregnancyStatus, "dry")
  assert.equal(dry.dailyMilkProduction, 0)
  assert.equal(dry.daysPregnant, 220)
  assert.equal(dry.dryOffDate, "2026-12-20")
  assert.throws(() => applyDryOff(dry), /جافة أصلًا/)
})

test("تلقيح ثم تأكيد: ولادة متوقعة = تلقيح + gestationDays", () => {
  const { cow: inseminated, event } = applyInsemination(cow(), {
    date: "2026-03-01",
    settings: { gestationDays: 282 },
  })
  assert.equal(inseminated.expectedCalvingDate, "2026-12-08")
  assert.equal(inseminated.pregnancyStatus, "open") // لا حمل قبل التأكيد
  assert.equal(inseminated.calvingDate, undefined)
  assert.equal(event.type, "insemination")

  const { cow: pregnant } = applyPregnancyConfirmation(inseminated, {
    date: "2026-04-15",
    settings: { gestationDays: 282 },
  })
  assert.equal(pregnant.pregnancyStatus, "pregnant")
  assert.equal(pregnant.daysPregnant, 45)
  assert.equal(pregnant.expectedCalvingDate, "2026-12-08")
  assert.equal(pregnant.calvingDate, "2026-12-08") // مرآة المحرك
  assert.equal(expectedCalvingDate("2026-03-01", 282), "2026-12-08")
})

test("تأكيد حمل بلا تلقيح مسجل مرفوض برسالة عربية", () => {
  assert.throws(() => applyPregnancyConfirmation(cow()), /لا تاريخ تلقيح/)
})

test("استبعاد أرشفة واستعادة، والمؤرشفة خارج الأحداث والنشطين", () => {
  const { cow: culled } = applyCulling(cow(), {
    date: "2026-12-20",
    reason: "عقم متكرر",
  })
  assert.equal(culled.archived, true)
  assert.equal(activeCows([culled, cow({ id: "cow-2" })]).length, 1)
  assert.throws(() => applyCalving(culled), /مؤرشفة/)
  const { cow: restored } = applyRestore(culled)
  assert.equal(restored.archived, false)
  assert.equal(restored.archiveReason, undefined)
})

test("لوحة: تجفيف/قرب ولادة/حديثات/متوسط DIM وحليب وIOFC", () => {
  const today = "2026-12-20"
  const herd: HerdCow[] = [
    // مستحقة تجفيف: ولادة بعد 55 يومًا وما زالت تحلب
    cow({
      id: "a", earTag: "A", pregnancyStatus: "pregnant", daysPregnant: 225,
      pregnancyConfirmedDate: "2026-06-01",
      expectedCalvingDate: "2027-02-13", calvingDate: "2027-02-13",
      daysInMilk: 200, dailyMilkProduction: 20,
    }),
    // قرب ولادة عاجل: بعد يومين، جافة
    cow({
      id: "b", earTag: "B", pregnancyStatus: "dry", daysPregnant: 278,
      pregnancyConfirmedDate: "2026-04-01",
      expectedCalvingDate: "2026-12-22", calvingDate: "2026-12-22",
      daysInMilk: 300, dailyMilkProduction: 0,
    }),
    // حديثة DIM 5
    cow({ id: "c", earTag: "C", daysInMilk: 5, dailyMilkProduction: 30, lastCalvingDate: "2026-12-15" }),
    // مؤرشفة لا تدخل شيئًا
    cow({ id: "d", earTag: "D", archived: true, daysInMilk: 5, dailyMilkProduction: 99 }),
  ]
  const dash = buildHerdDashboard(herd, {
    today,
    milkPricePerLiter: 0.5,
    feedCostPerHeadPerDay: 6,
  })
  assert.equal(dash.activeHeadCount, 3)
  assert.equal(dash.archivedHeadCount, 1)
  assert.equal(dash.lactatingCount, 2)
  assert.deepEqual(dash.dueDryOff.map((r) => r.cow.id), ["a"])
  assert.deepEqual(dash.closeToCalving.map((r) => r.cow.id), ["b"])
  assert.match(dash.closeToCalving[0].noteAr, /عاجل/)
  assert.deepEqual(dash.freshCows.map((r) => r.cow.id), ["c"])
  assert.equal(dash.avgDaysInMilk, (200 + 5) / 2)
  assert.equal(dash.avgMilkPerLactatingHead, 25)
  // IOFC: (20×0.5−6)+(30×0.5−6)=13، للرأس 6.5
  assert.equal(dash.iofcTotalPerDay, 13)
  assert.equal(dash.iofcPerLactatingHeadPerDay, 6.5)
})

test("لوحة بلا سعر/تكلفة: IOFC null لا صفر صامت", () => {
  const dash = buildHerdDashboard([cow()], { today: "2026-12-20" })
  assert.equal(dash.iofcPerLactatingHeadPerDay, null)
  assert.equal(dash.iofcTotalPerDay, null)
})

// ---------- P1-11 صلاحيات ----------

test("مشغّل: ورقة خلط/تنبيهات/رؤوس/رطوبة/مرفوضات فقط", () => {
  for (const permission of [
    "mixingSheet.view", "alerts.view", "headCount.edit",
    "moisture.edit", "refusals.edit",
  ] as const) {
    assert.equal(can("operator", permission), true, permission)
    assert.equal(can("manager", permission), true, permission)
  }
  for (const permission of [
    "ration.edit", "cows.edit", "prices.edit", "settings.edit",
    "backup.import", "roles.manage",
  ] as const) {
    assert.equal(can("operator", permission), false, permission)
    assert.equal(can("manager", permission), true, permission)
  }
  assert.throws(() => assertCan("operator", "prices.edit"), /للمدير فقط/)
})

test("PIN محلي: صيغة وتجزئة وتحقق وجلسة منتهية", () => {
  assert.equal(isValidPinFormat("1234"), true)
  assert.equal(isValidPinFormat("123"), false)
  assert.equal(isValidPinFormat("12a4"), false)
  const record = createPinRecord("operator", "2580", { salt: "test-salt" })
  assert.notEqual(record.hash, "2580")
  assert.equal(verifyPin(record, "2580"), true)
  assert.equal(verifyPin(record, "2581"), false)
  const session = unlockSession([record], "operator", "2580", {
    now: new Date("2026-12-20T08:00:00"),
    ttlMinutes: 60,
  })
  assert.equal(session.role, "operator")
  assert.equal(isSessionValid(session, new Date("2026-12-20T08:30:00")), true)
  assert.equal(isSessionValid(session, new Date("2026-12-20T09:30:00")), false)
  assert.throws(() => unlockSession([record], "manager", "2580"), /لا PIN مضبوط/)
  assert.throws(() => unlockSession([record], "operator", "0000"), /غير صحيح/)
  assert.equal(isSessionValid(createSession("manager")), true)
})

// ---------- P1-13 تحقق مدخلات ----------

test("حلقة مكررة رغم اختلاف الشرطات/الحالة، واستثناء الذات عند التعديل", () => {
  const herd = [cow({ id: "x", earTag: "DZ-001" })]
  assert.equal(normalizeEarTag(" dz 001 "), "DZ001")
  assert.equal(findDuplicateEarTag(herd, "dz001")?.id, "x")
  assert.equal(findDuplicateEarTag(herd, "DZ-001", "x"), null)
  const validation = validateCowInput(cow({ id: "y", earTag: "DZ001" }), herd, {
    today: "2026-12-20",
  })
  assert.equal(validation.valid, false)
  assert.match(validation.issues[0].messageAr, /مكرر/)
})

test("TB/TP ‏1.5–9 وBCS ‏1–5 ووزن وإنتاج برسائل عربية", () => {
  const bad = validateCowInput(
    cow({ milkFat: 12, milkProtein: 0.9, bodyConditionScore: 5.5, weight: 50, dailyMilkProduction: 120 }),
    [],
    { today: "2026-12-20" }
  )
  assert.equal(bad.valid, false)
  const fields = bad.issues.map((i) => i.field)
  for (const field of ["milkFat", "milkProtein", "bodyConditionScore", "weight", "dailyMilkProduction"]) {
    assert.ok(fields.includes(field), field)
  }
  assert.ok(bad.issues.every((i) => /[\u0600-\u06FF]/.test(i.messageAr)))
  const good = validateCowInput(cow(), [cow()], { today: "2026-12-20" })
  assert.equal(good.valid, true)
  assertValid(good)
})

test("تواريخ: مستقبل ومستحيل وترتيب خاطئ مرفوضة", () => {
  const future = validateCowInput(cow({ birthDate: "2027-01-01" }), [], { today: "2026-12-20" })
  assert.ok(future.issues.some((i) => i.code === "future-date"))
  const impossible = validateCowInput(cow({ birthDate: "2026-02-30" }), [], { today: "2026-12-20" })
  assert.ok(impossible.issues.some((i) => i.code === "invalid-date"))
  const order = validateCowInput(
    cow({ birthDate: "2024-01-01", lastCalvingDate: "2023-01-01" }),
    [],
    { today: "2026-12-20" }
  )
  assert.ok(order.issues.some((i) => i.code === "date-order"))
})

test("مرفوضات 0–25 ومدخلات مشغّل يومية", () => {
  assert.equal(validateRefusPercent(0).valid, true)
  assert.equal(validateRefusPercent(25).valid, true)
  assert.equal(validateRefusPercent(25.1).valid, false)
  assert.equal(validateRefusPercent(-1).valid, false)
  assert.match(validateRefusPercent(30).issues[0].messageAr, /المرفوضات/)
  assert.equal(
    validateOperatorDailyInput({ headCount: 40, dryMatterPct: 33, refusPercent: 3 }).valid,
    true
  )
  assert.equal(
    validateOperatorDailyInput({ headCount: 0, dryMatterPct: 5, refusPercent: 30 }).issues.length,
    3
  )
})

// ---------- P1-15 فيزيولوجيا ----------

test("Murphy بصوديوم فعلي من العليقة لا افتراض 0.2%", () => {
  const components = [
    { sodiumGPerKgMs: 0.3, kgMsPerHead: 12 }, // سيلاج
    { sodiumGPerKgMs: 8, kgMsPerHead: 1 }, // ملح/معدن مركز
    { sodiumGPerKgMs: 1, kgMsPerHead: 7 },
  ]
  assert.equal(rationSodiumIntakeG(components), 0.3 * 12 + 8 + 7)
  const actual = evaluateMurphyWater({
    dryMatterIntakeKg: 20, milkKgPerDay: 30, components, minTemperatureC: 15,
  })
  assert.equal(actual.sodiumSource, "actual")
  assert.equal(actual.sodiumIntakeG, 18.6)
  // يدويًا: 15.99+1.58×20+0.9×30+0.05×18.6+1.2×15
  assert.ok(Math.abs(actual.waterLitersPerHead - 93.52) < 1e-9)
  // الافتراض 0.2% = 40غ، فالفعلي أقل ماءً بـ0.05×21.4
  assert.ok(Math.abs(actual.deltaVsAssumedLiters - -1.07) < 1e-9)

  const assumed = evaluateMurphyWater({ dryMatterIntakeKg: 20, milkKgPerDay: 30 })
  assert.equal(assumed.sodiumSource, "assumed-0.2pct-dm")
  assert.equal(assumed.sodiumIntakeG, 40)
  assert.ok(assumed.warningsAr.some((w) => w.includes("مفترض")))
})

test("تحقق Na: تركيز متطرف ينبّه، ومكوّن بلا Na يرفض لا صفر صامت", () => {
  const salty = evaluateMurphyWater({
    dryMatterIntakeKg: 20, milkKgPerDay: 30, sodiumIntakeG: 120, minTemperatureC: 20,
  })
  assert.ok(Math.abs(salty.sodiumPctDm! - 0.6) < 1e-9)
  assert.ok(salty.warningsAr.some((w) => w.includes("أعلى من النطاق")))
  assert.throws(
    () => rationSodiumIntakeG([{ kgMsPerHead: 5 }]),
    /مفقود/
  )
})

test("مدة حمل قابلة للتعديل تحرّك عتبة قرب الولادة gestationDays−3", () => {
  assert.equal(resolveGestationDays(), 280)
  assert.equal(calvingAlertThresholdDay(), 277)
  assert.equal(calvingAlertThresholdDay({ gestationDays: 288 }), 285)
  // 278 يومًا: قرب ولادة على أساس 280، لا على أساس 288
  assert.equal(evaluateCalvingProximity({ daysPregnant: 278 }).isCloseToCalving, true)
  assert.equal(
    evaluateCalvingProximity({ daysPregnant: 278, settings: { gestationDays: 288 } }).isCloseToCalving,
    false
  )
  const overdue = evaluateCalvingProximity({ daysPregnant: 283 })
  assert.equal(overdue.isOverdue, true)
  assert.match(overdue.messageAr!, /تجاوزت/)
  assert.throws(() => resolveGestationDays(200), /مدة الحمل/)
})

test("تنبيه مشارب عند حرارة ≥25 فقط وبشدة متدرجة وحجم قطيع", () => {
  const cool = evaluateWaterTroughAlert({ maxTemperatureC: 24, headCount: 50, waterLitersPerHead: 90 })
  assert.equal(cool.alert, false)
  const warm = evaluateWaterTroughAlert({ maxTemperatureC: 25, headCount: 50, waterLitersPerHead: 90 })
  assert.equal(warm.alert, true)
  assert.equal(warm.severity, "warning")
  assert.equal(warm.totalWaterLitersPerDay, 4500)
  assert.match(warm.messageAr!, /مشارب/)
  assert.ok(warm.checksAr.length >= 2)
  assert.equal(evaluateWaterTroughAlert({ minTemperatureC: 31 }).severity, "high")
  assert.equal(evaluateWaterTroughAlert({ maxTemperatureC: 36 }).severity, "critical")
  assert.equal(evaluateWaterTroughAlert({}).alert, false)
})
