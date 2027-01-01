import assert from "node:assert/strict"
import { test } from "node:test"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import { validateStoredFeedLibrary } from "@/lib/storage-schema"
import { validateMsPct } from "@/lib/commercial/as-fed"
import {
  createLabLot,
  forageTableStillDriving,
  missingDataBadges,
  rationsUsingFeed,
  safePricePerKgBrut,
} from "@/components/pages/feed-library"
import type { FeedIngredient, Ration } from "@/types"

// بند مكتبة الأعلاف التجاري: قيم PDIN/Ca_abs/P_abs/Cl/S موثقة فقط
// (INRA-CIRAD-AFZ / feedtables.com، g/kg MS)، دفعات مخبر خاصة،
// حماية حذف، وسوم نقص، سعر خام/MS، وتوافق بيانات قديمة.

const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]
const byId = new Map(library.map((feed) => [feed.id, feed]))

// id -> [pdin, calciumAbsorbable, phosphorusAbsorbable, chloride, sulfur]
// المدخل المنشور مكتوب بجانب كل قيمة في ملف المكتبة.
const DOCUMENTED: Record<string, [number, number, number, number, number]> = {
  f6: [131, 7.5, 2.0, 6.3, 3.1], // Alfalfa, dehydrated, protein 19-22%
  f7: [24, 1.8, 0.4, 6.0, 1.1], // Wheat straw
  c1: [69, 0.2, 2.2, 0.6, 1.3], // Maize
  c2: [77, 0.4, 2.9, 1.2, 1.5], // Barley
  c3: [84, 0.4, 2.6, 0.9, 1.6], // Wheat, soft
  c4: [67, 0.6, 2.7, 0.9, 1.8], // Oats
  c5: [384, 2.1, 4.9, 0.3, 4.5], // Soybean meal, oil <5%, 48% protein+oil
  c6: [248, 4.7, 9.0, 0.7, 8.3], // Rapeseed meal, oil <5%
  c7: [198, 2.3, 7.2, 1.4, 4.4], // Sunflower meal, oil <5%, non-dehulled
  c8: [285, 1.6, 7.8, 0.6, 3.7], // Cottonseed meal, oil <5%, CF 15-20%
  c9: [112, 0.8, 8.2, 0.9, 2.1], // Wheat bran
  c10: [64, 2.9, 0.9, 0.5, 2.4], // Beet pulp, dried
  c11: [33, 5.0, 0.5, 22, 7.2], // Molasses, sugarcane
  c13: [145, 1.6, 4.6, 0.5, 3.0], // Linseed, whole
  m3: [0, 147, 0, 0.6, 0.7], // Calcium carbonate
  m4: [0, 115, 119, 2.3, 0], // Dicalcium phosphate dihydrate
  m5: [0, 0, 0, 587, 0], // Sodium chloride
  m6: [0, 0, 0, 0, 0], // Magnesium oxide
  s2: [0, 0, 0, 0.3, 0], // Sodium bicarbonate
}

// لا مدخل منشور مطابق: تبقى الحقول غائبة (غير معروف) لا صفرًا مخترعًا.
// الخشنات f1–f5 صار لها PDIN موثق INRA 2007 (2026-12-21) لكن
// Ca_abs/P_abs/Cl/S تبقى غائبة (غير منشورة/متضاربة المصادر).
const ROUGHAGE_PDIN: Record<string, number> = {
  f1: 42, f2: 82, f3: 118, f4: 107, f5: 58,
}
const MUST_STAY_MISSING = [
  "c12", // رجيع الكسكس لا يطابق Wheat middlings
  // c14 دهن محمي: pdin/Cl/S أصفار بنيوية منذ PR26،
  // وCa_abs/P_abs فقط يبقيان غائبين (يُفحص في اختبار PR26)
  "s1", // خميرة حية خاصة (ليست Brewers yeast)
  "m1", "m2", "m7", // CMV/بريمكس عام
  "f1_lab", "f2_lab", "f4_lab", "c1_lab", "c2_lab", "c5_lab", "c9_lab",
]

const FIVE_FIELDS = [
  "pdin",
  "calciumAbsorbable",
  "phosphorusAbsorbable",
  "chloride",
  "sulfur",
] as const

test("K وNa موجودتان وصالحتان في كل الأعلاف الافتراضية", () => {
  assert.equal(library.length, 37)
  for (const feed of library) {
    assert.ok(Number.isFinite(feed.potassium) && feed.potassium >= 0, feed.id)
    assert.ok(Number.isFinite(feed.sodium) && feed.sodium >= 0, feed.id)
  }
})

test("القيم الموثقة مطابقة لجداول INRA-CIRAD-AFZ", () => {
  for (const [id, [pdin, caAbs, pAbs, cl, s]] of Object.entries(DOCUMENTED)) {
    const feed = byId.get(id)
    assert.ok(feed, id)
    assert.equal(feed.pdin, pdin, `${id} pdin`)
    assert.equal(feed.calciumAbsorbable, caAbs, `${id} Ca_abs`)
    assert.equal(feed.phosphorusAbsorbable, pAbs, `${id} P_abs`)
    assert.equal(feed.chloride, cl, `${id} Cl`)
    assert.equal(feed.sulfur, s, `${id} S`)
  }
})

test("ما لا مصدر مطابق له يبقى غائبًا لا صفرًا", () => {
  for (const [id, pdin] of Object.entries(ROUGHAGE_PDIN)) {
    const feed = byId.get(id)
    assert.ok(feed, id)
    assert.equal(feed.pdin, pdin, `${id}.pdin موثق INRA 2007`)
    for (const field of FIVE_FIELDS.filter((f) => f !== "pdin")) {
      assert.equal(feed[field], undefined, `${id}.${field} يجب أن يبقى غائبًا`)
    }
  }
  for (const id of MUST_STAY_MISSING) {
    const feed = byId.get(id)
    assert.ok(feed, id)
    for (const field of FIVE_FIELDS) {
      assert.equal(feed[field], undefined, `${id}.${field} يجب أن يبقى غائبًا`)
    }
  }
})

test("أي قيمة موجودة من الحقول الخمسة رقم منتهٍ غير سالب", () => {
  for (const feed of library) {
    for (const field of FIVE_FIELDS) {
      const value = feed[field]
      if (value !== undefined) {
        assert.ok(Number.isFinite(value) && value >= 0, `${feed.id}.${field}`)
      }
    }
  }
})

function storedFeed(overrides: Record<string, unknown>): Record<string, unknown> {
  return {
    id: "x1",
    name: "علف اختبار",
    type: "forage",
    dryMatter: 32,
    crudeProtein: 8,
    digestibleProtein: 45,
    ufl: 0.92,
    ufv: 0.9,
    ndf: 42,
    adf: 23,
    calcium: 2.5,
    phosphorus: 2,
    magnesium: 1.5,
    potassium: 10,
    sodium: 0.3,
    price: 0.08,
    availability: 1000,
    ...overrides,
  }
}

test("storage-schema يقبل حقول الدفعة وCl/S الجديدة", () => {
  const result = validateStoredFeedLibrary([
    storedFeed({
      chloride: 3.2,
      sulfur: 1.4,
      pdin: 55,
      calciumAbsorbable: 1.1,
      phosphorusAbsorbable: 1.3,
      isCustomLabLot: true,
      labName: "Aurea",
      lotCode: "LOT-1",
      baseFeedId: "f1",
      labAnalysis: true,
      analysisDate: "2026-12-20",
    }),
  ])
  assert.equal(result?.length, 1)
  assert.equal(result?.[0].chloride, 3.2)
  assert.equal(result?.[0].isCustomLabLot, true)
  assert.equal(result?.[0].lotCode, "LOT-1")
})

test("storage-schema يسقط الحقول الجديدة بأنواع خاطئة أو قيم سالبة", () => {
  const bad = [
    storedFeed({ chloride: "3.2" }),
    storedFeed({ sulfur: -1 }),
    storedFeed({ pdin: Number.NaN }),
    storedFeed({ calciumAbsorbable: -0.5 }),
    storedFeed({ isCustomLabLot: "yes" }),
    storedFeed({ labName: 42 }),
    storedFeed({ lotCode: null }),
    storedFeed({ baseFeedId: 7 }),
  ]
  for (const feed of bad) {
    assert.equal(validateStoredFeedLibrary([feed])?.length, 0, JSON.stringify(feed))
  }
})

test("بيانات قديمة دون الحقول الجديدة تبقى مقبولة", () => {
  assert.equal(validateStoredFeedLibrary([storedFeed({})])?.length, 1)
})

test("MS قديمة خارج 10–99 تبقى عند القراءة وتُمنع عند الحفظ", () => {
  // قراءة التخزين لا تُسقط علفًا قديمًا خارج المدى (لا ضياع بيانات)
  assert.equal(validateStoredFeedLibrary([storedFeed({ dryMatter: 5 })])?.length, 1)
  assert.equal(validateStoredFeedLibrary([storedFeed({ dryMatter: 100 })])?.length, 1)
  // لكن الحفظ الجديد عبر الواجهة يفرض المدى
  assert.equal(validateMsPct(5).valid, false)
  assert.equal(validateMsPct(100).valid, false)
  assert.equal(validateMsPct(10).valid, true)
  assert.equal(validateMsPct(99).valid, true)
})

function ration(id: string, ingredientIds: string[]): Ration {
  return {
    id,
    name: `عليقة ${id}`,
    components: ingredientIds.map((ingredientId) => ({ ingredientId, quantity: 5 })),
  } as Ration
}

test("حماية الحذف: علف مستخدم في عليقة محفوظة يُكتشف", () => {
  const rations = [ration("r1", ["f1", "c1"]), ration("r2", ["c1", "c5"])]
  assert.deepEqual(
    rationsUsingFeed("c1", rations).map((r) => r.id),
    ["r1", "r2"]
  )
  assert.deepEqual(rationsUsingFeed("f1", rations).map((r) => r.id), ["r1"])
  assert.deepEqual(rationsUsingFeed("c9", rations), [])
  assert.deepEqual(rationsUsingFeed("c1", []), [])
})

test("إنشاء دفعة مخبر ينسخ دون تعديل الأصل", () => {
  const base = byId.get("f1")!
  const snapshot = JSON.parse(JSON.stringify(base)) as FeedIngredient
  const lot = createLabLot(
    base,
    {
      name: "سيلاج ذرة - دفعة ديسمبر",
      analysisDate: "2026-12-20",
      labName: "Aurea",
      lotCode: "LOT-2026-12",
    },
    "lot-1"
  )
  assert.equal(lot.id, "lot-1")
  assert.notEqual(lot.id, base.id)
  assert.equal(lot.baseFeedId, "f1")
  assert.equal(lot.isCustomLabLot, true)
  assert.equal(lot.labAnalysis, true)
  assert.equal(lot.name, "سيلاج ذرة - دفعة ديسمبر")
  assert.equal(lot.analysisDate, "2026-12-20")
  assert.equal(lot.labName, "Aurea")
  assert.equal(lot.lotCode, "LOT-2026-12")
  assert.equal(lot.dryMatter, base.dryMatter)
  // تعديل الدفعة لا يمس الأصل
  lot.dryMatter = 38
  lot.chloride = 4.1
  assert.deepEqual(base, snapshot)
})

test("تغيّر MS أو البروتين الخام دون UFL/PDIE يُبقي الجدول هو قائد العليقة", () => {
  const base = byId.get("f1")!
  assert.equal(forageTableStillDriving(base, base), false)
  assert.equal(
    forageTableStillDriving({ ...base, dryMatter: 33, crudeProtein: 7.4 }, base),
    true
  )
  assert.equal(
    forageTableStillDriving(
      { ...base, crudeProtein: 8.1, digestibleProtein: 70 },
      base
    ),
    false
  )
  assert.equal(forageTableStillDriving({ ...base, chloride: 2.2 }, base), false)
})

test("وسوم النقص وDCAD", () => {
  const maizeSilage = byId.get("f1")!
  assert.deepEqual(missingDataBadges(maizeSilage), [
    "Ca_abs ناقص",
    "P_abs ناقص",
    "DCAD ناقص",
  ])
  const maize = byId.get("c1")!
  assert.deepEqual(missingDataBadges(maize), [])
  // غياب Cl وحده يجعل DCAD ناقصًا حتى مع اكتمال الباقي
  assert.deepEqual(missingDataBadges({ ...maize, chloride: undefined }), [
    "DCAD ناقص",
  ])
  assert.deepEqual(missingDataBadges({ ...maize, pdin: undefined }), [
    "PDIN ناقص",
  ])
})

test("السعر الخام من سعر MS، وحماية البيانات القديمة", () => {
  const maizeSilage = byId.get("f1")! // price 0.08 €/kg MS, MS 32%
  const brut = safePricePerKgBrut(maizeSilage)
  assert.ok(brut !== null && Math.abs(brut - 0.0256) < 1e-9)
  // MS قديمة خارج المدى: null بدل رمي خطأ يكسر البطاقة
  assert.equal(safePricePerKgBrut({ ...maizeSilage, dryMatter: 5 }), null)
  assert.equal(safePricePerKgBrut({ ...maizeSilage, dryMatter: 100 }), null)
  assert.equal(safePricePerKgBrut({ ...maizeSilage, price: -1 }), null)
})
