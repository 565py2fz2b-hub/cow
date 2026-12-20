import assert from "node:assert/strict"
import { test } from "node:test"
import {
  buildRationTransitionPlan,
  rationsDiffer,
} from "@/lib/nutrition/ration-transition"
import { getRumenStarchDegradability } from "@/lib/nutrition/feed-classification"
import { calculateWaterNeeds } from "@/lib/nutrition/cow-needs"
import { getAggregateNeeds } from "@/lib/nutrition/aggregate-needs"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { validateStoredFeedLibrary } from "@/lib/storage-schema"
import type { Cow, FeedIngredient } from "@/types"

// إضافات مقرر Nutrition animale (Dr Elaffifi, ESAM):
// انتقال تدريجي 10 أيام، نشا متحلل كرشيًا حسب الحبة،
// شكل الخشن والاجترار، وماء الشرب بمعادلة Murphy 1983.

function cow(overrides: Partial<Cow>): Cow {
  return {
    id: "cow",
    name: "Cow",
    earTag: "T-001",
    breed: "Holstein",
    birthDate: "2020-01-15",
    weight: 650,
    lactationNumber: 3,
    daysInMilk: 120,
    dailyMilkProduction: 30,
    milkFat: 3.5,
    milkProtein: 3.0,
    bodyConditionScore: 3,
    pregnancyStatus: "open",
    ...overrides,
  }
}

function feed(
  overrides: Partial<FeedIngredient>
): FeedIngredient {
  return {
    id: "feed",
    name: "Feed",
    type: "concentrate",
    dryMatter: 88,
    crudeProtein: 12,
    digestibleProtein: 90,
    ufl: 1.1,
    ufv: 1.1,
    ndf: 15,
    adf: 6,
    calcium: 1,
    phosphorus: 4,
    magnesium: 1,
    potassium: 5,
    sodium: 0.2,
    fillValue: 0.8,
    price: 0.3,
    availability: 100,
    ...overrides,
  }
}

test("الانتقال التدريجي: 10 أيام من 90/10 إلى 0/100 مع دمج المكرر", () => {
  const plan = buildRationTransitionPlan(
    [
      { ingredientId: "hay", quantity: 10 },
      { ingredientId: "hay", quantity: 2 },
    ],
    [
      { ingredientId: "silage", quantity: 14 },
      { ingredientId: "barley", quantity: 6 },
    ]
  )
  assert.equal(plan.length, 10)
  assert.equal(plan[0].oldPercent, 90)
  assert.equal(plan[0].newPercent, 10)
  assert.equal(plan[9].oldPercent, 0)
  assert.equal(plan[9].newPercent, 100)
  const day1Hay = plan[0].components.find(
    (c) => c.ingredientId === "hay"
  )
  assert.ok(day1Hay)
  assert.ok(Math.abs(day1Hay.quantity - 10.8) < 1e-9)
  assert.ok(Math.abs(plan[9].totalDryMatter - 20) < 1e-9)
  // إدخال تدريجي بلا عليقة سابقة
  const intro = buildRationTransitionPlan([], [
    { ingredientId: "silage", quantity: 10 },
  ])
  assert.ok(Math.abs(intro[0].totalDryMatter - 1) < 1e-9)
  assert.equal(
    rationsDiffer(
      [{ ingredientId: "hay", quantity: 10 }],
      [{ ingredientId: "hay", quantity: 10 }]
    ),
    false
  )
  assert.equal(
    rationsDiffer(
      [{ ingredientId: "hay", quantity: 10 }],
      [{ ingredientId: "hay", quantity: 11 }]
    ),
    true
  )
})

test("معامل تحلل النشا: ذرة 0.78 وشعير/قمح 0.95 والصريح يسبق الاسم", () => {
  assert.equal(
    getRumenStarchDegradability(
      feed({ nameFr: "Maïs grain concassé" })
    ),
    0.78
  )
  assert.equal(
    getRumenStarchDegradability(feed({ nameFr: "Orge" })),
    0.95
  )
  assert.equal(
    getRumenStarchDegradability(
      feed({ name: "نخالة القمح / Son de blé" })
    ),
    0.95
  )
  // سيلاج الذرة وتبن القمح ليسا حبوبًا
  assert.equal(
    getRumenStarchDegradability(
      feed({ nameFr: "Ensilage de maïs", type: "forage" })
    ),
    null
  )
  assert.equal(
    getRumenStarchDegradability(
      feed({ nameFr: "Paille de blé", type: "forage" })
    ),
    null
  )
  assert.equal(
    getRumenStarchDegradability(
      feed({
        nameFr: "Orge",
        starchRumenDegradability: 0.6,
      })
    ),
    0.6
  )
  assert.equal(
    getRumenStarchDegradability(feed({ nameFr: "Tourteau de soja" })),
    null
  )
})

test("التحقق: نشا متحلل كرشيًا يفرّق الشعير عن الذرة ويحذّر فوق 20%", () => {
  const hay = feed({
    id: "hay",
    name: "Dris",
    type: "forage",
    starch: 0,
    sugars: 5,
    etherExtract: 2,
    ndf: 55,
    fillValue: 1.05,
  })
  const barley = feed({
    id: "barley",
    nameFr: "Orge",
    starch: 60,
    sugars: 3,
    etherExtract: 2,
  })
  const corn = feed({
    id: "corn",
    nameFr: "Maïs grain concassé",
    starch: 73,
    sugars: 2,
    etherExtract: 4,
  })
  const library = [hay, barley, corn]

  const barleyRation = validateRation(
    [cow({})],
    [
      { ingredientId: "hay", quantity: 10 },
      { ingredientId: "barley", quantity: 8 },
    ],
    library
  )
  // نشا كلي 26.7%، متحلل 25.3% > 20
  assert.ok(barleyRation.starchPercent !== null)
  assert.ok(
    Math.abs((barleyRation.starchPercent ?? 0) - 26.67) < 0.1
  )
  assert.ok(
    Math.abs(
      (barleyRation.rumenDegradableStarchPercent ?? 0) - 25.33
    ) < 0.1
  )
  assert.ok(
    barleyRation.warnings.some((w) =>
      w.includes("النشا المتحلل كرشيًا")
    )
  )

  const cornRation = validateRation(
    [cow({})],
    [
      { ingredientId: "hay", quantity: 10 },
      { ingredientId: "corn", quantity: 8 },
    ],
    library
  )
  // نشا كلي أعلى (32.4%) لكن المتحلل 25.3% بمعامل 0.78
  assert.ok(
    (cornRation.rumenDegradableStarchPercent ?? 0) <
      (cornRation.starchPercent ?? 0)
  )
})

test("التحقق: خشن مطحون مع مركّز عالٍ يحذّر، والطويل لا يحذّر", () => {
  const groundHay = feed({
    id: "hay",
    type: "forage",
    forageForm: "ground",
    starch: 0,
    sugars: 5,
    etherExtract: 2,
    ndf: 55,
  })
  const concentrate = feed({
    id: "conc",
    starch: 20,
    sugars: 5,
    etherExtract: 3,
    starchRumenDegradability: 0.8,
  })
  const components = [
    { ingredientId: "hay", quantity: 8 },
    { ingredientId: "conc", quantity: 8 },
  ]
  const ground = validateRation(
    [cow({})],
    components,
    [groundHay, concentrate]
  )
  assert.ok(Math.abs(ground.groundForagePercent - 50) < 0.1)
  assert.ok(Math.abs(ground.concentratePercent - 50) < 0.1)
  assert.ok(
    ground.warnings.some((w) => w.includes("مطحون"))
  )

  const long = validateRation([cow({})], components, [
    { ...groundHay, forageForm: "long" as const },
    concentrate,
  ])
  assert.equal(long.groundForagePercent, 0)
  assert.ok(!long.warnings.some((w) => w.includes("مطحون")))
})

test("ماء الشرب Murphy 1983: صيغة صريحة وافتراضات موثقة", () => {
  const explicit = calculateWaterNeeds(cow({}), {
    dryMatterIntakeKg: 24,
    sodiumIntakeG: 50,
    minTemperatureC: 15,
  })
  // 15.99 + 1.58×24 + 0.90×30 + 0.05×50 + 1.20×15
  assert.ok(Math.abs(explicit - 101.41) < 0.01)

  const hotter = calculateWaterNeeds(cow({}), {
    dryMatterIntakeKg: 24,
    sodiumIntakeG: 50,
    minTemperatureC: 25,
  })
  assert.ok(Math.abs(hotter - explicit - 12) < 0.01)

  const aggregate = getAggregateNeeds([cow({}), cow({})])
  assert.ok(aggregate.waterLiters > 100)
  assert.equal(getAggregateNeeds([]).waterLiters, 0)
})

test("مخطط التخزين يقبل شكل الخشن ومعامل التحلل ويرفض التالف", () => {
  const valid = feed({
    forageForm: "ground",
    starchRumenDegradability: 0.78,
  })
  const invalid = {
    ...feed({}),
    id: "bad",
    forageForm: "powder",
  }
  const result = validateStoredFeedLibrary([valid, invalid])
  assert.equal(result?.length, 1)
  assert.equal(result?.[0].forageForm, "ground")
})
