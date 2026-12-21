import assert from "node:assert/strict"
import { test } from "node:test"
import { validateStoredCalves, validateStoredRations } from "@/lib/storage-schema"
import {
  cowNeedsAttention,
  hasLowBodyCondition,
  isImminentCalving,
  isUpcomingCalving,
} from "@/lib/dashboard-alerts"
import type { Calf, Cow } from "@/types"

// انحدار: عجل أُنشئ من إدارة العجول قبل إصلاح updatedAt كان
// يُحفظ بلا updatedAt فيُسقطه المدقق عند إعادة التحميل
// والنسخ الاحتياطية (فقدان بيانات). الترحيل يملأ updatedAt
// من createdAt ويُبقي السجل.
const legacyCalf = {
  id: "calf-1",
  name: "Veau test",
  breed: "Holstein",
  sex: "female",
  birthDate: "2026-12-01",
  birthWeight: 38,
  currentWeight: 45,
  targetWeight: 90,
  targetDailyGain: 0.8,
  healthStatus: "healthy",
  nutritionStandard: "INRA2018",
  weightHistory: [],
  createdAt: "2026-12-21T00:00:00.000Z",
  // updatedAt غائب عمدًا: شكل البيانات القديمة المكسورة
}

test("عجل قديم بلا updatedAt يبقى بعد التحقق (لا فقدان عند reload/نسخة)", () => {
  const result = validateStoredCalves([legacyCalf])
  assert.ok(result)
  assert.equal(result.length, 1)
  assert.equal((result[0] as Calf).updatedAt, legacyCalf.createdAt)
})

test("عجل سليم بـ updatedAt يمر كما هو، والتالف يُسقط", () => {
  const good = { ...legacyCalf, id: "calf-2", updatedAt: "2026-12-21T01:00:00.000Z" }
  const broken = { id: "calf-3", name: 42 }
  const result = validateStoredCalves([good, broken])
  assert.ok(result)
  assert.equal(result.length, 1)
  assert.equal((result[0] as Calf).updatedAt, good.updatedAt)
})

test("عليقة قديمة بلا updatedAt تُرحَّل من createdAt بدل إسقاطها", () => {
  const legacyRation = {
    id: "ration-1",
    name: "Ration test",
    targetGroup: "lactating",
    createdAt: "2026-12-20T00:00:00.000Z",
    components: [{ ingredientId: "f1", quantity: 10 }],
    totalDryMatter: 10,
    totalUFL: 9,
    totalPDI: 800,
    totalNDF: 4,
    totalCalcium: 50,
    totalPhosphorus: 30,
    costPerDay: 2,
    energyNeeds: { maintenance: 5, production: 10, pregnancy: 0, growth: 0, total: 15 },
    proteinNeeds: { maintenance: 400, production: 1000, pregnancy: 0, growth: 0, total: 1400 },
    isBalanced: true,
    warnings: [],
    recommendations: [],
  }
  const result = validateStoredRations([legacyRation])
  assert.ok(result)
  assert.equal(result.length, 1)
  assert.equal(result[0].updatedAt, legacyRation.createdAt)
})

const baseCow = {
  id: "cow-1",
  name: "Test",
  earTag: "H-00",
  breed: "Holstein",
  birthDate: "2022-12-21",
  weight: 650,
  lactationNumber: 2,
  daysInMilk: 45,
  dailyMilkProduction: 38,
  milkFat: 4.6,
  milkProtein: 3.0,
  bodyConditionScore: 3,
  pregnancyStatus: "open",
} as unknown as Cow

test("لوحة: جافة حامل 265 يومًا (H-06) ولادة قريبة رغم وسم dry", () => {
  const h06 = {
    ...baseCow,
    earTag: "H-06",
    pregnancyStatus: "dry",
    daysPregnant: 265,
    dailyMilkProduction: 0,
  } as Cow
  assert.equal(isUpcomingCalving(h06), true)
  assert.equal(isImminentCalving(h06), false)
  const overdue = { ...h06, daysPregnant: 275 } as Cow
  assert.equal(isImminentCalving(overdue), true)
  assert.equal(cowNeedsAttention(overdue), true)
  // مفتوحة بأيام حمل قديمة لا تُعدّ ولادة قريبة
  const open = { ...baseCow, daysPregnant: 265 } as Cow
  assert.equal(isUpcomingCalving(open), false)
})

test("لوحة: BCS عند 2.5 بالضبط (H-01) تنبيه انخفاض", () => {
  const h01 = { ...baseCow, earTag: "H-01", bodyConditionScore: 2.5 } as Cow
  assert.equal(hasLowBodyCondition(h01), true)
  assert.equal(cowNeedsAttention(h01), true)
  const fine = { ...baseCow, bodyConditionScore: 2.75 } as Cow
  assert.equal(hasLowBodyCondition(fine), false)
})

test("لوحة: ولادة مشتقة من calvingDate تتقدم مع الزمن رغم daysPregnant ثابت", () => {
  const today = new Date("2026-12-21T12:00:00")
  const stale = {
    ...baseCow,
    pregnancyStatus: "dry",
    daysPregnant: 240,
    calvingDate: "2027-01-02",
    dailyMilkProduction: 0,
  } as Cow
  // 12 يومًا للولادة: قريبة رغم أن daysPregnant الثابت يقول 40
  assert.equal(isUpcomingCalving(stale, today), true)
  assert.equal(isImminentCalving(stale, today), false)
  assert.equal(isImminentCalving(stale, new Date("2026-12-30T12:00:00")), true)
})

test("نسخة احتياطية: عجل قديم بلا updatedAt ينجو من التصدير والاستعادة", async () => {
  const { buildBackup, parseBackup } = await import("@/hooks/use-backup")
  const { serializeBackup } = await import("@/lib/commercial/backup")
  const text = serializeBackup(
    buildBackup({ calves: [legacyCalf as unknown as Calf] })
  )
  const parsed = parseBackup(text)
  assert.equal(parsed.counts.calves, 1)
  assert.equal(parsed.dropped, 0)
  assert.equal(parsed.data.calves?.[0].updatedAt, legacyCalf.createdAt)
})

test("تنقّل سطح المكتب: تجاوز lg الصريح فوق تحويل framer-motion", async () => {
  const { readFileSync } = await import("node:fs")
  const sidebar = readFileSync("components/sidebar.tsx", "utf8")
  // التحويل المضمّن من framer-motion يتغلب على lg:translate-x-0
  // العادية؛ الصيغة المهمة وحدها تُظهر الشريط ≥1024px
  assert.ok(sidebar.includes("lg:!translate-x-0"))
})

// انحدار H-01: بقرة طازجة كيتوزية (DIM45، TB/TP=1.53،
// هبوط BCS ‏0.75) كانت تُعطى نشا ≥23.9% بوسم مطمئن.
// الآن سقفا نشا مشددان 22/17% في المحسّن والتحقق،
// وتحذير صريح، وتجاوز يدوي يُسقط حكم التوازن.
test("طازجة كيتوزية: المحسّن يحترم سقفي النشا المشددة والتحذير صريح", async () => {
  const { optimizeRation } = await import("@/lib/nutrition/ration-optimizer")
  const { validateRation } = await import("@/lib/nutrition/ration-validation")
  const { DEFAULT_FEED_LIBRARY } = await import(
    "@/data/nutrition/default-feed-library"
  )
  const library = DEFAULT_FEED_LIBRARY as never[]
  const h01 = {
    ...baseCow,
    earTag: "H-01",
    bodyConditionScore: 2.5,
    calvingBodyConditionScore: 3.25,
    dailyWeightChangeKg: 0,
    housingSystem: "A2",
    animalCategory: "lactatingCow",
  } as Cow
  const ration = optimizeRation([h01], library as never)
  const v = validateRation([h01], ration, library as never)
  assert.ok(
    v.rumenLowerBounds.starchPercent <= 22.1,
    `starch ${v.rumenLowerBounds.starchPercent}`
  )
  assert.ok(
    v.rumenLowerBounds.rumenDegradableStarchPercent <= 17.1,
    `rds ${v.rumenLowerBounds.rumenDegradableStarchPercent}`
  )
  assert.ok(
    v.warnings.some((w) => w.includes("سقفا نشا مشددان")),
    v.warnings.join(" | ")
  )
  // عليقة يدوية عدوانية النشا: ذرة 8.21كغ كما قبل الإصلاح
  const aggressive = validateRation(
    [h01],
    [
      { ingredientId: "f2", quantity: 11.06 },
      { ingredientId: "c10", quantity: 3.35 },
      { ingredientId: "c5", quantity: 1.24 },
      { ingredientId: "c1", quantity: 8.21 },
      { ingredientId: "m5", quantity: 0.1 },
      { ingredientId: "m7", quantity: 0.1 },
    ],
    library as never
  )
  assert.ok(aggressive.rumenLowerBounds.starchPercent > 22)
  assert.equal(aggressive.isBalanced, false)
  assert.ok(
    aggressive.balanceReasons.some((r) => r.includes("سقف طازجة كيتوزية")),
    aggressive.balanceReasons.join(" | ")
  )
})
