import assert from "node:assert/strict"
import { test } from "node:test"
import { getAggregateNeeds } from "@/lib/nutrition/aggregate-needs"
import {
  calculateProteinNeeds,
  calculateWaterNeeds,
} from "@/lib/nutrition/cow-needs"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import type { Cow, FeedIngredient } from "@/types"

// نقاط تنظيف: E تقديري مرجعي في عرض الاحتياجات، PDI كسب
// وزن البالغة، وماء شرب فعلي من صوديوم العليقة.
// المثال المرجعي: 640كغ، حليب 18، دهن 4.5، بروتين 3.6،
// DIM ‏280، حامل 225 يوم، ΔBW ‏+0.3، إسكان A1.

const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]

function exampleCow(overrides: Partial<Cow> = {}): Cow {
  return {
    id: "cow",
    name: "Cow",
    earTag: "T-001",
    breed: "Holstein",
    birthDate: "2020-01-15",
    weight: 640,
    lactationNumber: 3,
    daysInMilk: 280,
    dailyMilkProduction: 18,
    milkFat: 4.5,
    milkProtein: 3.6,
    bodyConditionScore: 3.25,
    pregnancyStatus: "pregnant",
    daysPregnant: 225,
    housingSystem: "A1",
    dailyWeightChangeKg: 0.3,
    ...overrides,
  }
}

test("عرض الاحتياجات: E تقديري مرجعي مصرّح به ويقرّب الهدف من هدف التحقق", () => {
  const animal = exampleCow()
  const needs = getAggregateNeeds([animal])

  // E بخشن نموذجي من المكتبة (سيلاج عشب VEF=1.00/UFL=0.88):
  // ‏1.242 عند 25كغ مقاسًا على حليب 18 = 0.894
  assert.equal(needs.correctionEEstimated, true)
  assert.ok(
    Math.abs((needs.energy.correctionE ?? 0) - 0.894) < 0.01,
    `correctionE ${needs.energy.correctionE}`
  )
  // الإجمالي كان 16.65 بلا E (حمل قياسي PR #27)، فصار ~17.55
  assert.ok(Math.abs(needs.energy.total - 17.55) < 0.02)

  // بتمرير قيم خشن فعلية لا تقدير: العلم false والقيمة من الخشن
  const actual = getAggregateNeeds([animal], undefined, {
    forageFillValue: 1.05,
    forageUfl: 0.94,
  })
  assert.equal(actual.correctionEEstimated, false)
  assert.ok((actual.energy.correctionE ?? 0) > 0.894)

  // خيارات فارغة صريحة (محسّن/تحقق بلا خشن): E=0 كما كان
  const none = getAggregateNeeds([animal], undefined, {})
  assert.equal(none.correctionEEstimated, false)
  assert.equal(none.energy.correctionE, 0)
  assert.ok(Math.abs(none.energy.total - 16.65) < 0.02)
})

test("PDI كسب الوزن: +0.3 كغ/يوم يعطي ~39غ إضافية دون ازدواج", () => {
  const gaining = calculateProteinNeeds(exampleCow())
  const steady = calculateProteinNeeds(
    exampleCow({ dailyWeightChangeKg: 0 })
  )
  assert.ok(Math.abs(gaining.growth - 39) < 0.01)
  assert.equal(steady.growth, 0)
  assert.ok(Math.abs(gaining.total - steady.total - 39) < 0.01)
  // إجمالي المثال كان 1556 فصار ~1595
  assert.ok(Math.abs(gaining.total - 1595) < 1)

  // فقدان الوزن لا يضيف PDI
  const losing = calculateProteinNeeds(
    exampleCow({ dailyWeightChangeKg: -0.5 })
  )
  assert.equal(losing.growth, 0)

  // أول إدرار مع كسب: الأكبر لا المجموع (نمو أول إدرار
  // 25 أو 55غ مقابل كسب 0.3×130=39غ)
  const firstLactation = calculateProteinNeeds(
    exampleCow({
      lactationNumber: 1,
      birthDate: "2023-06-15",
      daysInMilk: 60,
      pregnancyStatus: "open",
      daysPregnant: undefined,
    })
  )
  assert.ok(
    firstLactation.growth === 39 || firstLactation.growth === 55,
    `growth ${firstLactation.growth}`
  )
})

test("ماء فعلي في التحقق من صوديوم العليقة وDMI الفعلي", () => {
  const animal = exampleCow()
  const ration = optimizeRation([animal], library)
  const validation = validateRation([animal], ration, library)

  assert.ok(validation.totalSodium > 0)
  // الملح وحده ~0.08كغ × 390 = ~31غ صوديوم
  assert.ok(validation.totalSodium > 25)

  const expected = calculateWaterNeeds(animal, {
    dryMatterIntakeKg: validation.totalDM,
    sodiumIntakeG: validation.totalSodium,
  })
  assert.ok(Math.abs(validation.waterLiters - expected) < 0.01)
  assert.ok(
    Math.abs(
      validation.averagePerHead.waterLiters - validation.waterLiters
    ) < 0.01
  )
  assert.ok(validation.waterLiters > 60 && validation.waterLiters < 110)

  // عليقة فارغة: لا ماء فعلي
  const empty = validateRation([animal], [], library)
  assert.equal(empty.waterLiters, 0)
  assert.equal(empty.totalSodium, 0)
})
