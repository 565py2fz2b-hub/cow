import assert from "node:assert/strict"
import { test } from "node:test"

import {
  approveRationVersion,
  createClient,
  createFarm,
  createGroup,
  diffRationVersions,
  farmsForClient,
  groupsForFarm,
  latestVersionForGroup,
  parseHierarchy,
  serializeHierarchy,
  validateHierarchy,
  versionsForGroup,
  type FarmHierarchy,
} from "@/lib/commercial/farms"
import {
  deleteImportTemplate,
  detectDelimiter,
  importCowsCsv,
  importCowsXlsx,
  listImportTemplates,
  parseCsv,
  parseImportDate,
  parseLocalizedNumber,
  parseXlsxRows,
  saveImportTemplate,
  suggestColumnMapping,
  type KeyValueStorage,
} from "@/lib/commercial/importer"
import {
  buildInventoryPlan,
  feedPriceSensitivity,
} from "@/lib/commercial/inventory"
import type { FeedIngredient } from "@/types"

function feed(overrides: Partial<FeedIngredient> = {}): FeedIngredient {
  return {
    id: "feed-1", name: "Test feed", type: "forage", dryMatter: 88,
    crudeProtein: 12, digestibleProtein: 75, ufl: 0.85, ufv: 0.8,
    ndf: 45, adf: 28, calcium: 4, phosphorus: 2.5, magnesium: 1.5,
    potassium: 10, sodium: 1, fillValue: 1, price: 0.2, availability: 1000,
    ...overrides,
  }
}
const silage = feed({ id: "silage", name: "Ensilage de maïs", dryMatter: 33, price: 0.14, labAnalysis: true, analysisDate: "2026-11-01", lotCode: "LOT-7" })
const barley = feed({ id: "barley", name: "Orge", type: "concentrate", dryMatter: 87, price: 0.32 })
const soy = feed({ id: "soy", name: "Soja", type: "concentrate", dryMatter: 88, price: 0.55 })

function close(actual: number, expected: number, eps = 1e-9) {
  assert.ok(Math.abs(actual - expected) < eps, `${actual} ≈ ${expected}`)
}

// ---------- P1-8 farms / versions ----------

function hierarchy(): FarmHierarchy {
  const client = createClient({ id: "c1", name: "عميل أ", createdAt: "2026-01-01T00:00:00Z" })
  const farm = createFarm({ id: "f1", clientId: "c1", name: "مزرعة الشمال" })
  const group = createGroup({ id: "g1", farmId: "f1", name: "Groupe 1", headCount: 40 })
  return { clients: [client], farms: [farm], groups: [group], versions: [] }
}

test("farms: تسلسل عميل→مزرعة→مجموعة ورفض انتماء خاطئ", () => {
  const h = hierarchy()
  assert.equal(farmsForClient(h, "c1").length, 1)
  assert.equal(groupsForFarm(h, "f1")[0].headCount, 40)
  assert.deepEqual(validateHierarchy(h), [])
  const other = createClient({ id: "c2", name: "عميل ب" })
  assert.throws(
    () => approveRationVersion({
      client: other, farm: h.farms[0], group: h.groups[0],
      milkLitersPerHeadPerDay: 30, milkPricePerLiter: 0.45,
      components: [{ feed: silage, kgMsPerHeadPerDay: 10 }],
    }),
    RangeError
  )
  const broken: FarmHierarchy = { ...h, farms: [{ ...h.farms[0], clientId: "ghost" }] }
  assert.ok(validateHierarchy(broken).some((e) => e.includes("عميل غير موجود")))
})

test("farms: snapshot يجمّد السعر والتحليل وقت الاعتماد", () => {
  const h = hierarchy()
  const mutable = { ...silage }
  const v = approveRationVersion({
    id: "v1", client: h.clients[0], farm: h.farms[0], group: h.groups[0],
    approvedAt: "2026-12-01T10:00:00Z", label: "شتاء",
    milkLitersPerHeadPerDay: 30, milkPricePerLiter: 0.45,
    components: [
      { feed: mutable, kgMsPerHeadPerDay: 10 },
      { feed: barley, kgMsPerHeadPerDay: 5 },
      { feed: barley, kgMsPerHeadPerDay: 1 }, // يُدمج
      { feed: soy, kgMsPerHeadPerDay: 0 }, // يُحذف
    ],
  })
  mutable.price = 9.99
  mutable.ufl = 0.1
  assert.equal(v.components.length, 2)
  const sil = v.components.find((c) => c.feedId === "silage")!
  close(sil.pricePerKgMs, 0.14)
  close(sil.analysis.uflPerKgMs, 0.85)
  assert.equal(sil.analysis.lotCode, "LOT-7")
  close(sil.kgBrutPerHeadPerDay, 10 / 0.33)
  close(v.totals.costPerHeadPerDay, 10 * 0.14 + 6 * 0.32)
  close(v.totals.iofcPerHeadPerDay, 30 * 0.45 - (1.4 + 1.92))
  close(v.totals.iofcGroupPerDay, v.totals.iofcPerHeadPerDay * 40)
  assert.ok(Object.isFrozen(v) && Object.isFrozen(v.components[0].analysis))
})

test("farms: diff نسختين تكلفة/حليب/IOFC/مكونات", () => {
  const h = hierarchy()
  const base = {
    client: h.clients[0], farm: h.farms[0], group: h.groups[0],
    milkPricePerLiter: 0.45,
  }
  const v1 = approveRationVersion({
    ...base, id: "v1", approvedAt: "2026-11-01T00:00:00Z",
    milkLitersPerHeadPerDay: 28,
    components: [
      { feed: silage, kgMsPerHeadPerDay: 10 },
      { feed: barley, kgMsPerHeadPerDay: 6 },
    ],
  })
  const v2 = approveRationVersion({
    ...base, id: "v2", approvedAt: "2026-12-01T00:00:00Z",
    milkLitersPerHeadPerDay: 30,
    components: [
      { feed: silage, kgMsPerHeadPerDay: 11 },
      { feed: { ...barley, price: 0.36 }, kgMsPerHeadPerDay: 5 },
      { feed: soy, kgMsPerHeadPerDay: 1.5 },
    ],
  })
  const d = diffRationVersions(v1, v2)
  close(d.deltaMilkLitersPerHeadPerDay, 2)
  close(d.deltaCostPerHeadPerDay, v2.totals.costPerHeadPerDay - v1.totals.costPerHeadPerDay)
  close(d.deltaIofcPerHeadPerDay, d.deltaMilkIncomePerHeadPerDay - d.deltaCostPerHeadPerDay)
  assert.equal(d.components.find((c) => c.feedId === "soy")!.status, "added")
  const bar = d.components.find((c) => c.feedId === "barley")!
  assert.equal(bar.status, "changed")
  close(bar.deltaKgMs, -1)
  close(bar.deltaPricePerKgMs!, 0.04)
  // عكس الاتجاه: الصويا محذوفة
  assert.equal(diffRationVersions(v2, v1).components.find((c) => c.feedId === "soy")!.status, "removed")

  const withVersions: FarmHierarchy = { ...h, versions: [v1, v2] }
  assert.equal(latestVersionForGroup(withVersions, "g1")!.id, "v2")
  assert.deepEqual(versionsForGroup(withVersions, "g1").map((v) => v.id), ["v2", "v1"])
  const roundTrip = parseHierarchy(serializeHierarchy(withVersions))
  assert.equal(roundTrip.versions[0].components[0].analysis.lotCode, "LOT-7")
  assert.throws(() => parseHierarchy("{}"), RangeError)
})

// ---------- P1-9 importer ----------

test("importer: CSV اقتباس وفواصل وكشف فاصل", () => {
  const rows = parseCsv('a;b;c\n"1;2";"قال ""مرحبا""";3\n4;5;6')
  assert.deepEqual(rows[1], ["1;2", 'قال "مرحبا"', "3"])
  assert.equal(detectDelimiter("a;b;c\n1;2;3"), ";")
  assert.equal(detectDelimiter("a,b,c"), ",")
  assert.equal(detectDelimiter("a\tb\tc"), "\t")
})

test("importer: أرقام عشرية محلية وتواريخ متعددة ومستحيلة", () => {
  close(parseLocalizedNumber("12,5")!, 12.5)
  close(parseLocalizedNumber("1 234,5")!, 1234.5)
  close(parseLocalizedNumber("1.234,5")!, 1234.5)
  close(parseLocalizedNumber("1,234.5")!, 1234.5)
  close(parseLocalizedNumber("3,8%")!, 3.8)
  assert.equal(parseLocalizedNumber(""), null)
  assert.ok(Number.isNaN(parseLocalizedNumber("abc")!))

  assert.equal(parseImportDate("2026-12-20"), "2026-12-20")
  assert.equal(parseImportDate("20/12/2026"), "2026-12-20")
  assert.equal(parseImportDate("20-12-26"), "2026-12-20")
  assert.equal(parseImportDate("20.12.2026"), "2026-12-20")
  assert.equal(parseImportDate("2026/12/20"), "2026-12-20")
  assert.equal(parseImportDate("31/02/2026"), null) // مستحيل
  assert.equal(parseImportDate("2026-13-01"), null)
  assert.equal(parseImportDate("46285"), "2026-09-20") // Excel serial
  assert.equal(parseImportDate(""), null)
})

test("importer: ربط تلقائي عربي/فرنسي وتجاوز يدوي", () => {
  const mapping = suggestColumnMapping(["رقم الحلقة", "Nom", "Date naissance", "Lait", "Poids"])
  assert.equal(mapping.earTag, "رقم الحلقة")
  assert.equal(mapping.name, "Nom")
  assert.equal(mapping.birthDate, "Date naissance")
  assert.equal(mapping.dailyMilkProduction, "Lait")
  assert.equal(mapping.weight, "Poids")
})

const CSV = [
  "رقم الحلقة;الاسم;تاريخ الميلاد;آخر ولادة;الحليب;الوزن;حالة الحمل",
  "DZ001;Bella;15/03/2022;01/11/2026;32,5;650;حامل",
  "DZ002;Nora;2021-06-01;20.10.2026;28,0;;", // وزن فارغ في عمود حيوي = رفض صريح لا افتراضي صامت
  "DZ001;Dup;01/01/2022;01/11/2026;30;600;فارغة", // حلقة مكررة
  "DZ003;Bad;31/02/2022;01/11/2026;30;600;فارغة", // تاريخ مستحيل
  ";NoTag;01/01/2022;01/11/2026;30;600;فارغة", // فراغ مطلوب
  "DZ004;Future;01/01/2030;;30;600;فارغة", // ميلاد مستقبلي
  "DZ005;Heavy;01/01/2022;01/11/2026;30;9000;فارغة", // وزن خارج المدى
  "DZ006;Exist;01/01/2022;01/11/2026;30;600;فارغة", // موجودة بالقطيع
  "",
].join("\n")

test("importer: تدقيق شامل واستيراد السليم فقط وتقرير أخطاء", () => {
  const result = importCowsCsv(CSV, {
    existingEarTags: ["dz006"],
    referenceDate: "2026-12-20",
  })
  assert.equal(result.delimiter, ";")
  assert.deepEqual(result.cows.map((c) => c.earTag), ["DZ001"])
  close(result.cows[0].dailyMilkProduction, 32.5)
  assert.equal(result.cows[0].pregnancyStatus, "pregnant")
  assert.equal(result.cows[0].lastCalvingDate, "2026-11-01")
  assert.equal(result.stats.rejected, 7)
  const codes = result.errors.map((e) => e.code)
  for (const code of ["duplicate-ear-tag", "invalid-date", "missing-required", "future-date", "out-of-range", "existing-ear-tag"]) {
    assert.ok(codes.includes(code as never), `code ${code}`)
  }
  assert.ok(result.errors.some((e) => e.code === "missing-required" && e.field === "weight"))
  // غياب أعمدة حيوية كليًا (TB/TP/BCS/حلبة/DIM) تحذير معلن لا صامت
  assert.ok(result.warnings.some((w) => w.code === "missing-vital-column" && w.field === "milkFat"))
  assert.ok(result.errorReportCsv.startsWith("row,field,code,message,raw"))
  assert.ok(result.errorReportCsv.includes("duplicate-ear-tag"))
})

test("importer: قالب ربط محفوظ يُعاد استعماله", () => {
  const store = new Map<string, string>()
  const storage: KeyValueStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => void store.set(k, v),
  }
  saveImportTemplate(storage, {
    name: "ملف المزرعة",
    mapping: { earTag: "Code", dailyMilkProduction: "Prod" },
    delimiter: ",",
  })
  const [template] = listImportTemplates(storage)
  assert.equal(template.name, "ملف المزرعة")
  const result = importCowsCsv("Code,Prod\nA1,\"30,5\"\nA2,25", { template })
  assert.deepEqual(result.cows.map((c) => c.earTag), ["A1", "A2"])
  close(result.cows[0].dailyMilkProduction, 30.5)
  assert.equal(deleteImportTemplate(storage, "ملف المزرعة").length, 0)
})

// XLSX مصغّر مخزّن (stored) بلا ضغط لاختبار القارئ الخفيف
function buildStoredXlsx(files: Record<string, string>): ArrayBuffer {
  const encoder = new TextEncoder()
  const chunks: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  for (const [name, content] of Object.entries(files)) {
    const nameBytes = encoder.encode(name)
    const data = encoder.encode(content)
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint32(18, data.length, true)
    local.setUint32(22, data.length, true)
    local.setUint16(26, nameBytes.length, true)
    chunks.push(new Uint8Array(local.buffer), nameBytes, data)

    const cen = new DataView(new ArrayBuffer(46))
    cen.setUint32(0, 0x02014b50, true)
    cen.setUint16(4, 20, true)
    cen.setUint16(6, 20, true)
    cen.setUint32(20, data.length, true)
    cen.setUint32(24, data.length, true)
    cen.setUint16(28, nameBytes.length, true)
    cen.setUint32(42, offset, true)
    central.push(new Uint8Array(cen.buffer), nameBytes)
    offset += 30 + nameBytes.length + data.length
  }
  const centralSize = central.reduce((s, c) => s + c.length, 0)
  const eocd = new DataView(new ArrayBuffer(22))
  eocd.setUint32(0, 0x06054b50, true)
  const count = Object.keys(files).length
  eocd.setUint16(8, count, true)
  eocd.setUint16(10, count, true)
  eocd.setUint32(12, centralSize, true)
  eocd.setUint32(16, offset, true)
  const all = [...chunks, ...central, new Uint8Array(eocd.buffer)]
  const buffer = new Uint8Array(all.reduce((s, c) => s + c.length, 0))
  let pos = 0
  for (const chunk of all) {
    buffer.set(chunk, pos)
    pos += chunk.length
  }
  return buffer.buffer
}

test("importer: XLSX بلا مكتبة (sharedStrings + تاريخ تسلسلي)", async () => {
  const buffer = buildStoredXlsx({
    "xl/sharedStrings.xml":
      '<?xml version="1.0"?><sst><si><t>Boucle</t></si><si><t>Lait</t></si><si><t>Naissance</t></si><si><t>DZ100</t></si></sst>',
    "xl/worksheets/sheet1.xml":
      '<?xml version="1.0"?><worksheet><sheetData>' +
      '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row>' +
      '<row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2"><v>31.5</v></c><c r="C2"><v>44562</v></c></row>' +
      "</sheetData></worksheet>",
  })
  const rows = await parseXlsxRows(buffer)
  assert.deepEqual(rows[0], ["Boucle", "Lait", "Naissance"])
  const result = await importCowsXlsx(buffer, { referenceDate: "2026-12-20" })
  assert.equal(result.cows.length, 1)
  assert.equal(result.cows[0].earTag, "DZ100")
  close(result.cows[0].dailyMilkProduction, 31.5)
  assert.equal(result.cows[0].birthDate, "2022-01-01") // 44562 تسلسلي
})

// ---------- P1-12 inventory ----------

test("inventory: طن خام 30/90/365 وميزانية عبر مجموعتين", () => {
  const plan = buildInventoryPlan(
    [
      { groupId: "g1", headCount: 40, components: [
        { feed: silage, kgMsPerHeadPerDay: 10 },
        { feed: barley, kgMsPerHeadPerDay: 5 },
      ]},
      { groupId: "g2", headCount: 20, components: [
        { feed: silage, kgMsPerHeadPerDay: 8 },
      ]},
    ],
    [],
    { referenceDate: "2026-12-20" }
  )
  const sil = plan.lines.find((l) => l.feedId === "silage")!
  close(sil.kgMsPerDay, 40 * 10 + 20 * 8) // 560
  close(sil.kgBrutPerDay, 560 / 0.33)
  close(sil.horizons[0].tonnesBrut, (560 / 0.33) * 30 / 1000)
  close(sil.horizons[1].days, 90)
  close(sil.horizons[2].tonnesMs, 560 * 365 / 1000)
  close(sil.horizons[2].budget, 560 * 0.14 * 365)
  close(plan.totalCostPerDay, 560 * 0.14 + 200 * 0.32)
  close(plan.horizons[0].budget, plan.totalCostPerDay * 30)
})

test("inventory: مخزون وأيام تغطية وتنبيه <14 وطلب للهدف", () => {
  const groups = [{ groupId: "g1", headCount: 10, components: [
    { feed: silage, kgMsPerHeadPerDay: 10 }, // 100 kg MS = 303.03 brut/يوم
    { feed: barley, kgMsPerHeadPerDay: 5 },
  ]}]
  const plan = buildInventoryPlan(
    groups,
    [
      { feedId: "silage", kgBrutOnHand: 3031 }, // ≈10 أيام → تنبيه
      { feedId: "barley", kgMsOnHand: 5000 }, // 100 يوم MS
    ],
    { referenceDate: "2026-12-20", targetCoverDays: 30 }
  )
  const sil = plan.lines[0] // التنبيه أولًا
  assert.equal(sil.feedId, "silage")
  assert.ok(sil.lowStock)
  close(sil.daysCover!, 10, 0.01)
  assert.equal(sil.stockoutDate, "2026-12-30")
  close(sil.orderTonnesBrutToTarget!, ((100 / 0.33) * 30 - 3031) / 1000, 0.01)
  const bar = plan.lines.find((l) => l.feedId === "barley")!
  assert.ok(!bar.lowStock)
  close(bar.daysCover!, 100, 0.01)
  assert.deepEqual(plan.lowStockFeedIds, ["silage"])
})

test("inventory: حساسية سعر +15% على الميزانية وIOFC وعلف واحد", () => {
  const plan = buildInventoryPlan(
    [{ groupId: "g1", headCount: 40, components: [
      { feed: silage, kgMsPerHeadPerDay: 10 },
      { feed: barley, kgMsPerHeadPerDay: 5 },
    ]}],
    [],
    { milkIncomePerDay: 40 * 30 * 0.45 }
  )
  close(plan.priceShockPct, 15)
  close(plan.shockDeltaPerDay, plan.totalCostPerDay * 0.15)
  close(plan.shockedCostPerDay, plan.totalCostPerDay * 1.15)
  close(plan.horizons[2].budgetShockDelta, plan.horizons[2].budget * 0.15)
  close(plan.iofcAfterShockPerDay!, plan.iofcPerDay! - plan.shockDeltaPerDay)

  const sens = feedPriceSensitivity(plan, "barley", 15)
  close(sens.deltaPerDay, 40 * 5 * 0.32 * 0.15)
  close(sens.horizons[0].delta, sens.deltaPerDay * 30)
  assert.throws(() => feedPriceSensitivity(plan, "ghost"), RangeError)
})

test("inventory: مرفوضات ومخزون بلا استهلاك وتحقق مدخلات", () => {
  const plan = buildInventoryPlan(
    [{ groupId: "g1", headCount: 10, components: [{ feed: silage, kgMsPerHeadPerDay: 10 }] }],
    [{ feedId: "soy", kgBrutOnHand: 2000 }],
    { refusPercent: 5 },
    [soy]
  )
  close(plan.lines.find((l) => l.feedId === "silage")!.kgMsPerDay, 105)
  const soyLine = plan.lines.find((l) => l.feedId === "soy")!
  assert.equal(soyLine.daysCover, null)
  assert.ok(!soyLine.lowStock)
  assert.throws(
    () => buildInventoryPlan([{ groupId: "g", headCount: 0, components: [] }]),
    RangeError
  )
})
