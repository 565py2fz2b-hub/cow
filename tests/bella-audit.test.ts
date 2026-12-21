import assert from "node:assert/strict"
import { test } from "node:test"
import { getAggregateNeeds } from "@/lib/nutrition/aggregate-needs"
import { calculateEnergyNeeds } from "@/lib/nutrition/cow-needs"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import type { Cow, FeedIngredient } from "@/types"

// تدقيق Bella-J: جيرسي 450كغ، BCS3، A3، note ولادة 3.25،
// موسم3، DIM45، حليب20 TB5.2 TP3.8، كامن6500، ΔBW=0 صريح.
const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]

const bella: Cow = {
  id: "bella",
  name: "Bella-J",
  earTag: "3007",
  breed: "Jersey",
  birthDate: "2021-11-15",
  weight: 450,
  lactationNumber: 3,
  daysInMilk: 45,
  dailyMilkProduction: 20,
  milkFat: 5.2,
  milkProtein: 3.8,
  bodyConditionScore: 3,
  pregnancyStatus: "open",
  daysPregnant: 0,
  housingSystem: "A3",
  calvingBodyConditionScore: 3.25,
  potential305MilkKg: 6500,
  lastCalvingDate: "2026-11-05",
  dailyWeightChangeKg: 0,
}

test("E التقديري خط 0.0497×حليب بقيم سيلاج المكتبة لا مركز TD", () => {
  // [0.94+4.6×0.025+3.4×0.055]×حليب/25 = 1.242×حليب/25
  for (const [milk, expected] of [
    [18, 0.894],
    [20, 0.994],
    [25, 1.242],
    [30, 1.49],
  ] as const) {
    const cow = { ...bella, dailyMilkProduction: milk }
    assert.ok(
      Math.abs((calculateEnergyNeeds(cow).correctionE ?? 0) - expected) <
        0.01,
      `حليب ${milk}`
    )
  }
  // سقف MAX_E عند إنتاج عالٍ
  assert.equal(
    calculateEnergyNeeds({ ...bella, dailyMilkProduction: 42 }).correctionE,
    2
  )
  // لا يتأثر بـTB/TP أو نسبة مركّز: نفس الحليب = نفس E
  assert.equal(
    calculateEnergyNeeds({ ...bella, milkFat: 3.5, milkProtein: 3 }).correctionE,
    calculateEnergyNeeds(bella).correctionE
  )
  const needs = getAggregateNeeds([bella])
  assert.equal(needs.correctionEEstimated, true)
  assert.ok(Math.abs((needs.energy.correctionE ?? 0) - 0.994) < 0.01)
  assert.ok(Math.abs(needs.energy.total - 16.5) < 0.02)
})

test("تكثيف المركّز: ذرة تحل محل شعير/لب بنجر عند حد الخشن", () => {
  const ration = optimizeRation([bella], library)
  const byId = new Map(library.map((feed) => [feed.id, feed]))
  const quantityOf = (needle: string) =>
    ration
      .filter((component) =>
        byId.get(component.ingredientId)?.name.includes(needle)
      )
      .reduce((sum, component) => sum + component.quantity, 0)

  const validation = validateRation([bella], ration, library)
  // كان: ذرة 0.20، شعير 4.37، عجز طاقة −4.1%
  assert.ok(quantityOf("ذرة") > 2, "الذرة ارتفعت بوضوح")
  assert.ok(quantityOf("الشعير") < 2.5, "الشعير انخفض بوضوح")
  assert.ok(
    validation.energyBalance > -3,
    `عجز الطاقة تقلص: ${validation.energyBalance}`
  )
  assert.ok(validation.foragePercent >= 45)
  assert.ok(validation.forageNdfPercent >= 19)
  assert.ok(validation.totalNDF >= 32)
  assert.equal(validation.isBalanced, true)
  // لا دهن محمي ما دام العجز بعد الذرة فوق −2.5% تقريبًا
  assert.ok(quantityOf("دهن محمي") <= 0.3)
})

test("الدهن المحمي ملاذ أخير بسقف 300غ عند غياب الذرة", () => {
  const noCorn = library.filter(
    (feed) =>
      !(
        feed.type === "concentrate" &&
        (feed.name.includes("ذرة") || feed.name.includes("قمح"))
      )
  )
  const ration = optimizeRation([bella], noCorn)
  const byId = new Map(noCorn.map((feed) => [feed.id, feed]))
  const fatKg = ration
    .filter((component) =>
      byId.get(component.ingredientId)?.name.includes("دهن محمي")
    )
    .reduce((sum, component) => sum + component.quantity, 0)
  assert.ok(fatKg > 0, "استُعمل الدهن المحمي عند الحاجة")
  assert.ok(fatKg <= 0.3 + 1e-9, "ضمن سقف 300غ/رأس")
})

test("تنبيه أصفر: عجز طاقة <-3% في أول 60 يومًا دون تغيير الحكم", () => {
  // عليقة Bella قبل التكثيف: عجز نحو −3.7% وحكم متوازنة
  // (ذرة مخبر 0.40 لا 0.20: بقيم PDIE المصححة كانت
  // العليقة القديمة عند −5.1% فخرجت من هامش الحكم)
  const byName = (needle: string) =>
    library.find((feed) => feed.name.includes(needle))!
  const ration = [
    { ingredientId: byName("سيلاج العشب - تحليل").id, quantity: 7.19 },
    { ingredientId: byName("لب بنجر").id, quantity: 2.5 },
    { ingredientId: byName("الشعير - تحليل").id, quantity: 4.37 },
    { ingredientId: byName("الصويا 48 - تحليل").id, quantity: 1.36 },
    { ingredientId: byName("ملح الطعام").id, quantity: 0.07 },
    { ingredientId: byName("بريمكس").id, quantity: 0.1 },
    { ingredientId: byName("كربونات الكالسيوم").id, quantity: 0.06 },
    { ingredientId: byName("الذرة - تحليل").id, quantity: 0.4 },
  ]
  const validation = validateRation([bella], ration, library)
  assert.ok(validation.energyBalance < -3)
  assert.equal(validation.isBalanced, true)
  const yellow = validation.warnings.find((warning) =>
    warning.includes("بداية الإدرار")
  )
  assert.ok(yellow, "التنبيه الأصفر موجود")
  assert.ok(yellow!.includes("كغ حليب"))

  // نفس العليقة بعد اليوم 60: لا تنبيه أصفر
  const later = validateRation(
    [{ ...bella, daysInMilk: 90 }],
    ration,
    library
  )
  assert.ok(
    !later.warnings.some((warning) =>
      warning.includes("بداية الإدرار")
    )
  )
})
