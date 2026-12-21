import assert from "node:assert/strict"
import { test } from "node:test"
import { getAggregateNeeds } from "@/lib/nutrition/aggregate-needs"
import {
  calculateMobilisation,
  getEstimatedMobilisation,
} from "@/lib/nutrition/cow-needs"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import type { Cow, FeedIngredient } from "@/types"

// تدقيق Amal-D21: هولشتاين 650كغ BCS2.75 A2، note ولادة
// 3.5، موسم3، DIM21، حليب36 TB4.2 TP2.9، كامن10500،
// ΔBW غائب. قبل الإصلاح: تعبئة 8.65 UFL (استقراء خطي
// فوق جدول TD)، احتياج 14.96، عليقة 16.0كغ MS بسعة غير
// مستغلة 6.6كغ وصويا 3.12كغ، حكم غير متوازنة بلا سبب
// مصرّح، ولا تنبيه كيتوزية رغم TB/TP=1.45 وهبوط BCS 0.75.
const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]

const amal: Cow = {
  id: "amal",
  name: "Amal-D21",
  earTag: "5009",
  breed: "Holstein",
  birthDate: "2021-06-15",
  weight: 650,
  lactationNumber: 3,
  daysInMilk: 21,
  dailyMilkProduction: 36,
  milkFat: 4.2,
  milkProtein: 2.9,
  bodyConditionScore: 2.75,
  pregnancyStatus: "open",
  daysPregnant: 0,
  housingSystem: "A2",
  calvingBodyConditionScore: 3.5,
  potential305MilkKg: 10500,
  lastCalvingDate: "2026-11-29",
}

test("سقف التعبئة 5.5 بعد عامل BCS وحد أدنى صفر", () => {
  // Amal: أساس 8.05 × عامل مجمّد 1.0 ← سقف 5.5 لا 8.65
  assert.equal(calculateMobilisation(amal), 5.5)
  // سمينة عند الولادة 4.5 وبقيت 3.5: 8.05×1.225=9.86
  // يُقصّ عند 5.5 لأن السقف بعد الضرب لا قبله
  assert.equal(
    calculateMobilisation({
      ...amal,
      calvingBodyConditionScore: 4.5,
      bodyConditionScore: 3.5,
    }),
    5.5
  )
  // كامن منخفض 3000: أساس سالب في الخط ← صفر لا سالب
  assert.equal(
    calculateMobilisation({ ...amal, potential305MilkKg: 3000 }),
    0
  )
  // مرساة TD تبقى: كامن7000 أسبوع3 note3 ← 4.2
  assert.ok(
    Math.abs(
      calculateMobilisation({
        ...amal,
        potential305MilkKg: 7000,
        calvingBodyConditionScore: 3,
        bodyConditionScore: 3,
      }) - 4.2
    ) < 0.01
  )
})

test("note الولادة لا ترفع التعبئة إذا هبط BCS الحالي", () => {
  const base = { ...amal, potential305MilkKg: 7000 }
  // حالي 3.25: عامل 1+0.15×0.5=1.075 ← 4.515
  assert.ok(
    Math.abs(
      calculateMobilisation({ ...base, bodyConditionScore: 3.25 }) -
        4.515
    ) < 0.01
  )
  // حالي 2.75: تجميد عند 1.0 ← 4.2 رغم note ولادة 3.5
  assert.ok(
    Math.abs(
      calculateMobilisation({ ...base, bodyConditionScore: 2.75 }) - 4.2
    ) < 0.01
  )
  // حالي 2.5: إيقاف الزيادة تمامًا ← 4.2 أيضًا
  assert.ok(
    Math.abs(
      calculateMobilisation({ ...base, bodyConditionScore: 2.5 }) - 4.2
    ) < 0.01
  )
})

test("المحسّن يملأ السعة نحو الإجمالي والتعبئة عجز متبقٍّ", () => {
  const needs = getAggregateNeeds([amal])
  assert.ok(Math.abs((needs.energy.mobilisation ?? 0) - 5.5) < 0.01)
  // صافي 18.12 وإجمالي قبل التعبئة 23.62
  assert.ok(Math.abs(needs.energy.total - 18.12) < 0.05)

  const ration = optimizeRation([amal], library)
  const validation = validateRation([amal], ration, library)

  // لا تجويع ولا إفراط تفاؤل: بعد عامل IL لبداية الإدرار
  // تستقر المادة الجافة قرب 19.6كغ (واقع الحظيرة عند
  // DIM21، لا 21.59 قبل العامل ولا 16.0 قبل إصلاح التعبئة)
  assert.ok(
    validation.totalDM > 19 && validation.totalDM < 20.5,
    `DM ${validation.totalDM}`
  )
  assert.ok(validation.totalUFL > 19, `UFL ${validation.totalUFL}`)
  // الإجمالي 23.47 لا 23.62: بعد استبعاد دفعات المختبر
  // المزروعة من الاختيار التلقائي صار الخشن الأساسي سيلاج
  // العشب الجدولي فانخفض تصحيح E قليلًا
  assert.ok(
    Math.abs(validation.grossEnergyNeed - 23.47) < 0.1,
    `gross ${validation.grossEnergyNeed}`
  )
  assert.equal(validation.maxMobilisationUfl, 5.5)
  // عجز متبقٍّ واقعي ~3.53 فوق عتبة 3.5 بقليل
  // (PR #27): حكم عجز حرج صريح لا توازن كامل،
  // ودون أقصى تعبئة 5.5 — تحسّن تغذية لا تجويع
  assert.ok(
    validation.residualMobilisationUflPerHead > 2.5 &&
      validation.residualMobilisationUflPerHead < 5.5,
    `residual ${validation.residualMobilisationUflPerHead}`
  )
  assert.equal(
    validation.warnings.some((w) =>
      w.includes("عجز طاقة حرج")
    ),
    validation.residualMobilisationUflPerHead > 3.5
  )
  // صويا لم تعد محشورة: PDI/UFL عادت طبيعية
  assert.ok(
    validation.totalPDI / validation.totalUFL < 110,
    `PDI/UFL ${validation.totalPDI / validation.totalUFL}`
  )
  assert.equal(validation.isBalanced, true)
  assert.equal(validation.verdict, "critical_deficit")
  // لا تحذير فائض طاقة زائف فوق الصافي
  assert.ok(
    !validation.warnings.some((w) => w.includes("فائض في الطاقة"))
  )
})

test("عجز متبقٍّ فوق 3.5 ينبّه وأسباب الرفض صريحة", () => {
  const silage = library.find((feed) =>
    feed.name.includes("سيلاج العشب - تحليل مخبري")
  )!
  const small = validateRation(
    [amal],
    [{ ingredientId: silage.id, quantity: 10 }],
    library
  )
  assert.ok(small.residualMobilisationUflPerHead > 3.5)
  assert.ok(
    small.warnings.some((w) => w.includes("عجز طاقة حرج"))
  )
  assert.equal(small.verdict, "critical_deficit")
  assert.equal(small.isBalanced, false)
  assert.ok(small.balanceReasons.length > 0)
  assert.ok(
    small.balanceReasons.some((r) => r.includes("سعة الاستهلاك")),
    small.balanceReasons.join(" | ")
  )
})

test("تنبيهات FPR أول 100 يوم وهبوط BCS أول 60 ولا تغيّر الحكم", () => {
  const ration = optimizeRation([amal], library)
  const validation = validateRation([amal], ration, library)
  assert.ok(
    validation.warnings.some((w) => w.includes("كيتوزية"))
  )
  assert.ok(
    validation.warnings.some((w) => w.includes("هبوط حالة جسم"))
  )
  assert.equal(validation.isBalanced, true)

  // DIM90 داخل نافذة FPR ‏100 يوم: 1.45 مع هبوط 0.75
  // أحمر مرقّى (رتابة)، وتنبيه هبوط BCS يصمت بعد 60
  const late = validateRation(
    [{ ...amal, daysInMilk: 90 }],
    ration,
    library
  )
  assert.ok(late.warnings.some((w) => w.includes("خطر كيتوزية مرتفع مرقّى")))
  assert.ok(!late.warnings.some((w) => w.includes("هبوط حالة جسم")))
  const afterWindow = validateRation(
    [{ ...amal, daysInMilk: 120 }],
    ration,
    library
  )
  assert.ok(
    !afterWindow.warnings.some((w) => w.includes("كيتوزية"))
  )
})

test("ΔBW الصريح يخرج من التعبئة التقديرية", () => {
  assert.equal(getEstimatedMobilisation(amal), 5.5)
  assert.equal(
    getEstimatedMobilisation({ ...amal, dailyWeightChangeKg: 0 }),
    0
  )
  assert.equal(
    getEstimatedMobilisation({ ...amal, dailyWeightChangeKg: -0.5 }),
    0
  )
  // خارج بداية الإدرار لا مبدأ ملء إجمالي
  assert.equal(
    getEstimatedMobilisation({ ...amal, daysInMilk: 90 }),
    0
  )
})
