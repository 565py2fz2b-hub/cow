import assert from "node:assert/strict"
import { test } from "node:test"

import {
  addBackupWithRotation,
  adjustFeedMoisture,
  adjustMoisture,
  buildMixingSheet,
  classifyMixingCategory,
  computeChecksum,
  computeEconomics,
  createBackup,
  currencySymbol,
  evaluateCloseUpDcad,
  evaluateDcad,
  feedDcad,
  formatMoney,
  importBackup,
  isValidMsPct,
  kgBrutToKgMs,
  kgMsToKgBrut,
  pricePerKgBrut,
  pricePerKgMs,
  rationDcad,
  rotateBackups,
  roundToScale,
  scaleStepKg,
  serializeBackup,
  validateMsPct,
  verifyAsFedMassBalance,
  verifyBackup,
  type BackupData,
} from "@/lib/commercial"
import type { Cow, FeedIngredient } from "@/types"

function feed(overrides: Partial<FeedIngredient> = {}): FeedIngredient {
  return {
    id: "feed-1",
    name: "Test feed",
    type: "forage",
    dryMatter: 88,
    crudeProtein: 12,
    digestibleProtein: 75,
    ufl: 0.85,
    ufv: 0.8,
    ndf: 45,
    adf: 28,
    calcium: 4,
    phosphorus: 2.5,
    magnesium: 1.5,
    potassium: 10,
    sodium: 1,
    fillValue: 1,
    price: 0.2,
    availability: 1000,
    ...overrides,
  }
}

const hay = feed({ id: "hay", name: "Foin de luzerne", dryMatter: 88, price: 0.22 })
const cornSilage = feed({
  id: "silage",
  name: "Ensilage de maïs",
  dryMatter: 33,
  price: 0.14,
  potassium: 12,
  sodium: 0.3,
  chloride: 2.5,
  sulfur: 1.2,
})
const concentrate = feed({
  id: "conc",
  name: "Orge aplatie",
  type: "concentrate",
  dryMatter: 87,
  price: 0.32,
})
const mineral = feed({
  id: "min",
  name: "CMV",
  type: "mineral",
  dryMatter: 98,
  price: 1.1,
})

function close(actual: number, expected: number, eps = 1e-9) {
  assert.ok(Math.abs(actual - expected) < eps, `${actual} ≈ ${expected}`)
}

// ---------- as-fed ----------

test("as-fed: validateMsPct يقبل 10–99 ويرفض خارجها", () => {
  assert.equal(isValidMsPct(10), true)
  assert.equal(isValidMsPct(99), true)
  assert.equal(isValidMsPct(35), true)
  assert.equal(isValidMsPct(9.9), false)
  assert.equal(isValidMsPct(99.1), false)
  assert.equal(isValidMsPct(0), false)
  assert.equal(isValidMsPct(Number.NaN), false)
  assert.ok(validateMsPct(5).error)
})

test("as-fed: kgBrut = kgMs/(ms/100) والعكس", () => {
  close(kgMsToKgBrut(10, 33), 10 / 0.33)
  close(kgBrutToKgMs(30, 33), 9.9)
  close(kgBrutToKgMs(kgMsToKgBrut(7.5, 45), 45), 7.5)
  assert.throws(() => kgMsToKgBrut(10, 5), RangeError)
  assert.throws(() => kgMsToKgBrut(-1, 50), RangeError)
})

test("as-fed: سعر kg brut = سعر kg MS × ms/100 والعكس", () => {
  close(pricePerKgBrut(0.14, 33), 0.0462)
  close(pricePerKgMs(0.0462, 33), 0.14)
  close(pricePerKgMs(pricePerKgBrut(0.3, 87), 87), 0.3)
})

test("as-fed: adjustMoisture يعيد حساب brut والتكلفة عند سعر خام ثابت", () => {
  // سيلاج 10 كغ MS، نزل من 35% إلى 30%، سعر الشراء 0.05 €/kg brut ثابت
  const r = adjustMoisture({
    kgMs: 10,
    currentMsPct: 35,
    newMsPct: 30,
    pricePerKgBrut: 0.05,
  })
  close(r.previousKgBrut, 10 / 0.35)
  close(r.kgBrut, 10 / 0.3)
  assert.equal(r.pricePerKgBrut, 0.05)
  close(r.pricePerKgMs, 0.05 / 0.3)
  close(r.previousPricePerKgMs, 0.05 / 0.35)
  close(r.totalCost, (10 / 0.3) * 0.05)
  assert.ok(r.costDelta > 0) // رطوبة أعلى = brut أكثر = تكلفة أعلى
  close(r.costDelta, r.totalCost - r.previousTotalCost)
})

test("as-fed: adjustFeedMoisture يحدّث dryMatter وprice دون مسّ الأصل", () => {
  const updated = adjustFeedMoisture(cornSilage, 30)
  assert.equal(updated.dryMatter, 30)
  // سعر kg brut ثابت: 0.14 × 0.33
  close(pricePerKgBrut(updated.price, 30), pricePerKgBrut(0.14, 33))
  assert.equal(cornSilage.dryMatter, 33)
  assert.equal(cornSilage.price, 0.14)
})

test("as-fed: قبول التوازن الكتلي مجموع brut×ms = MS بخطأ < 0.01", () => {
  const components = [
    { feed: hay, kgMs: 3 },
    { feed: cornSilage, kgMs: 11 },
    { feed: concentrate, kgMs: 6 },
    { feed: mineral, kgMs: 0.2 },
  ]
  const items = components.map(({ feed: f, kgMs }) => ({
    kgBrut: kgMsToKgBrut(kgMs, f.dryMatter),
    msPct: f.dryMatter,
  }))
  const expected = components.reduce((s, c) => s + c.kgMs, 0)
  const balance = verifyAsFedMassBalance(items, expected)
  assert.ok(balance.errorKg < 0.01, `error ${balance.errorKg}`)
  assert.equal(balance.withinTolerance, true)
  // قيمة خاطئة تُكشف
  assert.equal(verifyAsFedMassBalance(items, expected + 1).withinTolerance, false)
})

// ---------- mixing-sheet ----------

test("mixing: تصنيف الفئات وترتيب التحميل", () => {
  assert.equal(classifyMixingCategory(hay), "dryForage")
  assert.equal(classifyMixingCategory(cornSilage), "silageWet")
  // خشن رطب بلا اسم سيلاج يُصنف رطبًا من MS
  assert.equal(
    classifyMixingCategory(feed({ name: "Herbe", dryMatter: 22 })),
    "silageWet"
  )
  assert.equal(classifyMixingCategory(concentrate), "concentrate")
  assert.equal(classifyMixingCategory(mineral), "mineralSupplement")
  assert.equal(
    classifyMixingCategory(feed({ type: "supplement", name: "Bicarbonate" })),
    "mineralSupplement"
  )
})

test("mixing: خطوات تقريب الميزان", () => {
  assert.equal(scaleStepKg("dryForage", 150), 5)
  assert.equal(scaleStepKg("silageWet", 101), 5)
  assert.equal(scaleStepKg("silageWet", 100), 1)
  assert.equal(scaleStepKg("dryForage", 40), 1)
  assert.equal(scaleStepKg("concentrate", 500), 0.1)
  assert.equal(scaleStepKg("mineralSupplement", 500), 0.01)
  assert.equal(roundToScale(103.2, 5), 105)
  assert.equal(roundToScale(102.4, 5), 100)
  assert.equal(roundToScale(12.34, 0.1), 12.3)
  assert.equal(roundToScale(1.234, 0.01), 1.23)
})

test("mixing: ورقة كاملة — ترتيب، مرفوضات، تراكمي، توازن كتلي", () => {
  const sheet = buildMixingSheet({
    components: [
      { feed: mineral, kgMsPerHead: 0.2 },
      { feed: concentrate, kgMsPerHead: 6 },
      { feed: cornSilage, kgMsPerHead: 11 },
      { feed: hay, kgMsPerHead: 3 },
    ],
    headCount: 50,
    refusPercent: 3,
    mixerCapacityKg: 2500,
  })
  assert.deepEqual(
    sheet.rows.map((r) => r.category),
    ["dryForage", "silageWet", "concentrate", "mineralSupplement"]
  )
  close(sheet.totalKgMsPerHead, 20.2)
  // إجمالي MS مع المرفوضات
  close(sheet.totalKgMs, 20.2 * 50 * 1.03)
  // سيلاج: 11×50×1.03 / 0.33 = 1716.66 → تقريب 5 كغ = 1715
  const silageRow = sheet.rows[1]
  close(silageRow.kgBrutTotalExact, (11 * 50 * 1.03) / 0.33)
  assert.equal(silageRow.scaleStepKg, 5)
  assert.equal(silageRow.kgBrutTotal, 1715)
  // تراكمي متزايد وينتهي بالمجموع
  for (let i = 1; i < sheet.rows.length; i++) {
    assert.ok(sheet.rows[i].cumulativeKgBrut > sheet.rows[i - 1].cumulativeKgBrut)
  }
  close(sheet.rows[sheet.rows.length - 1].cumulativeKgBrut, sheet.totalKgBrut)
  // التوازن الكتلي قبل التقريب
  const balance = verifyAsFedMassBalance(
    sheet.rows.map((r) => ({ kgBrut: r.kgBrutTotalExact, msPct: r.dryMatter })),
    sheet.totalKgMs
  )
  assert.ok(balance.errorKg < 0.01)
  assert.equal(sheet.exceedsCapacity, false)
  assert.equal(sheet.suggestedBatches, 1)
  assert.ok((sheet.capacityUtilizationPct ?? 0) < 100)
})

test("mixing: تجاوز سعة الخلاطة يقترح عدد خلطات", () => {
  const sheet = buildMixingSheet({
    components: [{ feed: cornSilage, kgMsPerHead: 11 }],
    headCount: 100,
    mixerCapacityKg: 1500,
  })
  // brut ≈ 3333 كغ → 3 خلطات
  assert.equal(sheet.exceedsCapacity, true)
  assert.equal(sheet.suggestedBatches, 3)
  assert.ok(sheet.kgBrutPerBatch <= 1500)
  assert.equal(sheet.warnings.length, 1)
  // بلا سعة: لا تنبيه
  const noCap = buildMixingSheet({
    components: [{ feed: cornSilage, kgMsPerHead: 11 }],
    headCount: 100,
  })
  assert.equal(noCap.exceedsCapacity, false)
  assert.equal(noCap.capacityUtilizationPct, null)
  assert.throws(
    () => buildMixingSheet({ components: [], headCount: 0 }),
    RangeError
  )
})

// ---------- economics ----------

test("economics: رموز العملات وتنسيق المبالغ", () => {
  assert.equal(currencySymbol("EUR"), "€")
  assert.equal(currencySymbol("DZD"), "د.ج")
  assert.equal(currencySymbol("MAD"), "د.م.")
  assert.equal(currencySymbol("CUSTOM", "ر.ع"), "ر.ع")
  assert.equal(formatMoney(1234.5, "EUR"), "1 234.50 €")
  assert.equal(formatMoney(1234.5, "USD"), "$1 234.50")
  assert.equal(formatMoney(-50, "DZD"), "-50.00 د.ج")
  assert.equal(formatMoney(100, "CUSTOM", { customSymbol: "د.ك" }), "100.00 د.ك")
  assert.equal(
    formatMoney(99.9, { currency: "CUSTOM", customCurrencySymbol: "ل.س" }),
    "99.90 ل.س"
  )
  assert.equal(formatMoney(1234.567, "EUR", { decimals: 0 }), "1 235 €")
})

test("economics: IOFC رأس/مجموعة/قطيع يومي وشهري وتكاليف وحدة", () => {
  const r = computeEconomics({
    components: [
      { feed: cornSilage, kgMsPerHead: 11 }, // 11×0.14 = 1.54
      { feed: hay, kgMsPerHead: 3 }, // 0.66
      { feed: concentrate, kgMsPerHead: 6 }, // 1.92
      { feed: mineral, kgMsPerHead: 0.2 }, // 0.22
    ],
    milkLitersPerHeadPerDay: 28,
    milkPricePerLiter: 0.45,
    headCount: 50,
    herdHeadCount: 100,
  })
  close(r.costPerHeadPerDay, 4.34)
  close(r.totalKgMsPerHead, 20.2)
  close(r.costPerKgMs as number, 4.34 / 20.2)
  close(r.costPerLiter as number, 4.34 / 28)
  close(r.milkIncomePerHeadPerDay, 12.6)
  close(r.iofcPerHeadPerDay, 8.26)
  close(r.iofcGroupPerDay, 8.26 * 50)
  close(r.iofcHerdPerDay, 8.26 * 100)
  close(r.iofcHerdPerMonth, 8.26 * 100 * 30)
  close(r.iofcGroupPerMonth, 8.26 * 50 * 30)
  close(r.feedCostShareOfIncomePct as number, (4.34 / 12.6) * 100)
})

test("economics: بلا حليب — costPerLiter ونسبة الكلفة null لا صفر", () => {
  const r = computeEconomics({
    costPerHeadPerDay: 3,
    totalKgMsPerHead: 12,
    milkLitersPerHeadPerDay: 0,
    milkPricePerLiter: 0.45,
    headCount: 10,
  })
  assert.equal(r.costPerLiter, null)
  assert.equal(r.feedCostShareOfIncomePct, null)
  close(r.iofcPerHeadPerDay, -3)
  assert.equal(r.herdHeadCount, 10) // القطيع = المجموعة افتراضيًا
  assert.throws(
    () =>
      computeEconomics({
        milkLitersPerHeadPerDay: 20,
        milkPricePerLiter: 0.4,
        headCount: 10,
      }),
    RangeError
  )
})

// ---------- dcad ----------

test("dcad: معادلة mEq/kg MS بالغرامات", () => {
  const r = feedDcad(cornSilage) // Na 0.3, K 12, Cl 2.5, S 1.2
  const expected = (0.3 / 22.99 + 12 / 39.1 - 2.5 / 35.45 - 1.2 / 16.03) * 1000
  close(r.dcadMeqPerKgMs as number, expected)
  assert.deepEqual(r.missing, [])
})

test("dcad: نقص Cl/S يعطي null وقائمة ناقص", () => {
  const r = feedDcad(hay) // بلا chloride/sulfur
  assert.equal(r.dcadMeqPerKgMs, null)
  assert.deepEqual(r.missing.sort(), ["chloride", "sulfur"])
})

test("dcad: عليقة مرجحة، ونقص مكوّن واحد يمنع الحساب", () => {
  const anionic = feed({
    id: "anionic",
    name: "Sels anioniques",
    type: "mineral",
    dryMatter: 98,
    sodium: 0,
    potassium: 0,
    chloride: 180,
    sulfur: 60,
  })
  const ok = rationDcad([
    { feed: cornSilage, kgMsPerHead: 10 },
    { feed: anionic, kgMsPerHead: 0.2 },
  ])
  const silageDcad = feedDcad(cornSilage).dcadMeqPerKgMs as number
  const anionicDcad = feedDcad(anionic).dcadMeqPerKgMs as number
  close(ok.dcadMeqPerKgMs as number, (silageDcad * 10 + anionicDcad * 0.2) / 10.2)

  const blocked = rationDcad([
    { feed: cornSilage, kgMsPerHead: 10 },
    { feed: hay, kgMsPerHead: 3 },
  ])
  assert.equal(blocked.dcadMeqPerKgMs, null)
  assert.deepEqual(blocked.missingElements.sort(), ["chloride", "sulfur"])
  assert.equal(blocked.missingByFeed[0].feedId, "hay")
})

test("dcad: تقييم close-up بأهداف inra-standards الموثقة", () => {
  // متعددة المواسم: هدف −100، مدى −150..−50
  assert.equal(evaluateCloseUpDcad(-100, { isHeifer: false }).status, "inRange")
  assert.equal(evaluateCloseUpDcad(80, { isHeifer: false }).status, "aboveRange")
  assert.equal(evaluateCloseUpDcad(-220, { isHeifer: false }).status, "belowRange")
  // البكر: 0..+100 لا هدف سالب
  assert.equal(evaluateCloseUpDcad(50, { isHeifer: true }).status, "inRange")
  assert.equal(evaluateCloseUpDcad(-100, { isHeifer: true }).status, "belowRange")
  // far-off: 100..200
  assert.equal(evaluateDcad(150, "farOff").status, "inRange")
  const unknown = evaluateCloseUpDcad(null, { isHeifer: false })
  assert.equal(unknown.status, "unknown")
  assert.equal(unknown.target.target, -100)
})

// ---------- backup ----------

const cow: Cow = {
  id: "cow-1",
  name: "Bella",
  earTag: "DZ-001",
  breed: "Holstein",
  birthDate: "2021-03-01",
  weight: 650,
  lactationNumber: 3,
  daysInMilk: 90,
  dailyMilkProduction: 32,
  milkFat: 3.9,
  milkProtein: 3.2,
  bodyConditionScore: 3,
  pregnancyStatus: "open",
}

function sampleData(): BackupData {
  return {
    cows: [cow],
    feedLibrary: [hay, cornSilage],
    rations: [
      {
        id: "r1",
        name: "Groupe 1",
        targetGroup: "high",
        components: [{ ingredientId: "silage", quantity: 11 }],
        totalDryMatter: 20.2,
        totalUFL: 18,
        totalPDI: 1900,
        totalNDF: 32,
        totalCalcium: 120,
        totalPhosphorus: 70,
        energyNeeds: { maintenance: 5, production: 12, pregnancy: 0, growth: 0, total: 17 },
        proteinNeeds: { maintenance: 400, production: 1500, pregnancy: 0, growth: 0, total: 1900 },
        isBalanced: true,
        warnings: [],
        recommendations: [],
        costPerDay: 4.34,
        createdAt: "2026-12-20T00:00:00.000Z",
        updatedAt: "2026-12-20T00:00:00.000Z",
      },
    ],
    healthRecords: [
      { id: "h1", cowId: "cow-1", date: "2026-12-01", type: "vaccination", description: "Fièvre aphteuse" },
    ],
    calves: [
      {
        id: "calf-1",
        name: "Nour",
        breed: "Holstein",
        sex: "female",
        birthDate: "2026-11-01",
        birthWeight: 40,
        currentWeight: 65,
        targetWeight: 180,
        targetDailyGain: 0.8,
        healthStatus: "healthy",
        nutritionStandard: "INRA2018",
        createdAt: "2026-11-01T00:00:00.000Z",
        updatedAt: "2026-11-01T00:00:00.000Z",
      },
    ],
    productionGroups: [
      {
        id: "g1",
        name: "Groupe 1",
        minMilkProduction: 25,
        maxMilkProduction: 999,
        color: "#22c55e",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ],
    farmSettings: {
      farmName: "Ferme Alaeddine",
      currency: "DZD",
      milkPricePerLiter: 65,
      mixerCapacityKg: 2500,
      refusPercent: 3,
    },
  }
}

test("backup: تصدير → حذف → استعادة 100%", () => {
  const original = sampleData()
  const bundle = createBackup(original, "2026-12-20T10:00:00.000Z")
  assert.equal(bundle.schema_version, 2)
  assert.ok(bundle.checksum.length >= 8)
  const json = serializeBackup(bundle)

  // حذف كل البيانات محليًا ثم الاستعادة من النص فقط
  const wiped: BackupData = {
    cows: [],
    feedLibrary: [],
    rations: [],
    healthRecords: [],
    calves: [],
    productionGroups: [],
    farmSettings: { currency: "EUR" },
  }
  assert.equal(wiped.cows.length, 0)

  const restored = importBackup(json)
  assert.equal(restored.ok, true)
  if (restored.ok) {
    assert.deepEqual(restored.data, original)
    assert.equal(restored.migratedFrom, null)
    assert.equal(restored.exportedAt, "2026-12-20T10:00:00.000Z")
  }
  assert.equal(verifyBackup(json), true)
})

test("backup: checksum خاطئ أو بيانات معدّلة تُرفض", () => {
  const bundle = createBackup(sampleData(), "2026-12-20T10:00:00.000Z")
  const tampered = JSON.parse(serializeBackup(bundle))
  tampered.data.cows[0].dailyMilkProduction = 99
  const r1 = importBackup(JSON.stringify(tampered))
  assert.equal(r1.ok, false)
  if (!r1.ok) assert.match(r1.error, /checksum/)

  const badChecksum = { ...bundle, checksum: "deadbeef" }
  assert.equal(importBackup(badChecksum).ok, false)
  assert.equal(importBackup("not json").ok, false)
  assert.equal(importBackup({ schema_version: 99 }).ok, false)
})

test("backup: ترحيل مخطط أقدم بلا farmSettings", () => {
  const { farmSettings: _dropped, ...v1Data } = sampleData()
  const v1 = {
    schema_version: 1,
    exportedAt: "2026-06-01T00:00:00.000Z",
    data: v1Data,
  }
  const v1Bundle = { ...v1, checksum: computeChecksum(v1) }
  const r = importBackup(JSON.stringify(v1Bundle))
  assert.equal(r.ok, true)
  if (r.ok) {
    assert.equal(r.migratedFrom, 1)
    assert.deepEqual(r.data.farmSettings, { currency: "EUR" })
    assert.deepEqual(r.data.cows, sampleData().cows)
  }
  // مخطط أحدث من المدعوم يُرفض صراحة
  const future = { schema_version: 3, exportedAt: "2027-01-01T00:00:00.000Z", data: v1Data }
  const futureBundle = { ...future, checksum: computeChecksum(future) }
  assert.equal(importBackup(futureBundle).ok, false)
})

test("backup: دوران النسخ التلقائية يبقي آخر N", () => {
  const mk = (day: string) =>
    createBackup(sampleData(), `2026-12-${day}T00:00:00.000Z`)
  const backups = [mk("01"), mk("03"), mk("02"), mk("05"), mk("04")]
  const kept = rotateBackups(backups, 3)
  assert.deepEqual(
    kept.map((b) => b.exportedAt.slice(8, 10)),
    ["05", "04", "03"]
  )
  // المصفوفة الأصلية لا تُمسّ
  assert.equal(backups.length, 5)
  const withNew = addBackupWithRotation(kept, mk("06"), 3)
  assert.deepEqual(
    withNew.map((b) => b.exportedAt.slice(8, 10)),
    ["06", "05", "04"]
  )
  assert.deepEqual(rotateBackups(backups, 0), [])
})
