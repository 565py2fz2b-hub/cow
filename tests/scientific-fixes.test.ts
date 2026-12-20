import assert from "node:assert/strict"
import { test } from "node:test"
import {
  calculateCalfMineralNeeds,
} from "@/lib/nutrition/calf-needs"
import {
  calculateIntakeCapacity,
  calculateIntakeCapacityUEL,
} from "@/lib/nutrition/cow-needs"
import { getAggregateNeeds } from "@/lib/nutrition/aggregate-needs"
import { validateRation } from "@/lib/nutrition/ration-validation"
import type { Calf, Cow, FeedIngredient } from "@/types"

// اختبارات الإصلاحات العلمية: معادن العجول العاملية (NRC 2001 /
// NASEM 2021 / AFRC 1991 / J Dairy Sci 2019) وفصل سعة الإشغال
// UEL (صيغة INRA 2018 المنشورة منذ المرحلة 1) عن سعة كغ
// المادة الجافة (NRC).

function calf(overrides: Partial<Calf>): Calf {
  return {
    id: "calf",
    name: "Calf",
    breed: "Holstein",
    sex: "female",
    birthDate: "2025-01-01",
    birthWeight: 42,
    currentWeight: 50,
    targetWeight: 430,
    targetDailyGain: 0.8,
    healthStatus: "healthy",
    nutritionStandard: "INRA2018",
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    ...overrides,
  }
}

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
    milkFat: 4,
    milkProtein: 3.3,
    bodyConditionScore: 3,
    pregnancyStatus: "open",
    ...overrides,
  }
}

function daysAgo(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date.toISOString().slice(0, 10)
}

test("calf minerals: 50 kg, ADG 0.8 gives plausible dietary Ca/P/Mg (g/day)", () => {
  const minerals = calculateCalfMineralNeeds(calf({}))
  // النموذج العاملي: Ca ≈ 9.8، P ≈ 12.3، Mg ≈ 2.6 غ/يوم
  // (الثوابت القديمة المختلطة كانت تعطي Ca ≈ 0.12 غ/يوم!)
  assert.ok(
    minerals.total.calcium >= 9 && minerals.total.calcium <= 14,
    `Ca ${minerals.total.calcium}`
  )
  assert.ok(
    minerals.total.phosphorus >= 8 &&
      minerals.total.phosphorus <= 13,
    `P ${minerals.total.phosphorus}`
  )
  assert.ok(
    minerals.total.magnesium >= 2 &&
      minerals.total.magnesium <= 4,
    `Mg ${minerals.total.magnesium}`
  )
  // maintenance + growth على الأساس الغذائي نفسه
  assert.ok(
    Math.abs(
      minerals.maintenance.calcium +
        minerals.growth.calcium -
        minerals.total.calcium
    ) < 1e-9
  )
})

test("calf minerals: no colostrum cliff between day 3 and day 4", () => {
  const day3 = calculateCalfMineralNeeds(
    calf({ birthDate: daysAgo(3) })
  )
  const day4 = calculateCalfMineralNeeds(
    calf({ birthDate: daysAgo(4) })
  )
  for (const key of [
    "calcium",
    "phosphorus",
    "magnesium",
  ] as const) {
    const diff = Math.abs(
      day3.total[key] - day4.total[key]
    )
    assert.ok(
      diff < 0.01 * day4.total[key],
      `${key}: day3 ${day3.total[key]} vs day4 ${day4.total[key]}`
    )
  }
})

test("calf minerals: rise with weight and ADG, zero at zero weight", () => {
  const base = calculateCalfMineralNeeds(calf({}))
  const heavier = calculateCalfMineralNeeds(
    calf({ currentWeight: 100 })
  )
  const faster = calculateCalfMineralNeeds(
    calf({ targetDailyGain: 1.2 })
  )
  assert.ok(heavier.total.calcium > base.total.calcium)
  assert.ok(
    heavier.total.phosphorus > base.total.phosphorus
  )
  assert.ok(faster.total.calcium > base.total.calcium)
  assert.ok(
    faster.total.phosphorus > base.total.phosphorus
  )
  assert.ok(
    faster.total.magnesium > base.total.magnesium
  )

  const zero = calculateCalfMineralNeeds(
    calf({ currentWeight: 0 })
  )
  assert.equal(zero.total.calcium, 0)
  assert.equal(zero.total.phosphorus, 0)
  assert.equal(zero.total.magnesium, 0)
})

test("calf minerals: unified model across INRA2018/NRC2001 keys", () => {
  const inra = calculateCalfMineralNeeds(calf({}))
  const nrc = calculateCalfMineralNeeds(
    calf({ nutritionStandard: "NRC2001" })
  )
  // Ca لا يعتمد على DMI فيتساوى تمامًا؛ P/Mg يختلفان قليلًا
  // لاختلاف DM_FACTOR بين المفتاحين فقط
  assert.equal(inra.total.calcium, nrc.total.calcium)
  assert.ok(
    Math.abs(
      inra.total.phosphorus - nrc.total.phosphorus
    ) <
      0.15 * inra.total.phosphorus
  )
  assert.ok(
    Math.abs(
      inra.total.magnesium - nrc.total.magnesium
    ) <
      0.15 * inra.total.magnesium
  )
})

test("intake capacity UEL: 650 kg, 30 kg milk, BCS 3, mid-lactation is 15-20 UEL", () => {
  const ci = calculateIntakeCapacityUEL(cow({}))
  assert.ok(ci >= 15 && ci <= 20, `CI ${ci} UEL`)
  // وليست كغ المادة الجافة NRC نفسها
  const dmiKg = calculateIntakeCapacity(cow({}))
  assert.ok(Math.abs(ci - dmiKg) > 0.5)
})

test("intake capacity UEL: rises with milk/weight, falls with BCS and late gestation", () => {
  const base = calculateIntakeCapacityUEL(cow({}))
  assert.ok(
    calculateIntakeCapacityUEL(
      cow({ dailyMilkProduction: 40 })
    ) > base
  )
  assert.ok(
    calculateIntakeCapacityUEL(cow({ weight: 750 })) >
      base
  )
  assert.ok(
    calculateIntakeCapacityUEL(
      cow({ bodyConditionScore: 4 })
    ) < base
  )
  assert.ok(
    calculateIntakeCapacityUEL(
      cow({
        pregnancyStatus: "pregnant",
        daysPregnant: 260,
      })
    ) < base
  )
  // صيغة 2018 لا مؤشر DIM فيها، لكن عامل IL الكلاسيكي
  // المضاف فوقها يخفّض CI أول الإدرار (DIM7 ← نحو 0.87)
  assert.ok(
    calculateIntakeCapacityUEL(cow({ daysInMilk: 7 })) <
      base * 0.9
  )
  // ويختفي أثره من DIM56 فصاعدًا
  assert.equal(
    calculateIntakeCapacityUEL(cow({ daysInMilk: 56 })),
    base
  )
  // Ind_PDI: عليقة فقيرة البروتين (PDI/UFL منخفض) تنقّص CI
  assert.ok(
    calculateIntakeCapacityUEL(cow({}), 60) < base
  )
  assert.ok(
    calculateIntakeCapacityUEL(cow({}), 120) > base
  )
})

test("intake capacity UEL: heifer follows INRA table, dry cow ignores milk", () => {
  const heifer = calculateIntakeCapacityUEL(
    cow({
      animalCategory: "heifer",
      isHeifer: true,
      weight: 300,
      dailyMilkProduction: 0,
      daysInMilk: 0,
    })
  )
  assert.ok(Math.abs(heifer - 6.6) < 0.01, `heifer CI ${heifer}`)

  const dryBase = {
    animalCategory: "dryCow" as const,
    pregnancyStatus: "dry" as const,
    daysInMilk: 0,
    daysPregnant: 260,
  }
  assert.equal(
    calculateIntakeCapacityUEL(
      cow({ ...dryBase, dailyMilkProduction: 30 })
    ),
    calculateIntakeCapacityUEL(
      cow({ ...dryBase, dailyMilkProduction: 0 })
    )
  )
  assert.equal(
    calculateIntakeCapacityUEL(cow({ weight: 0 })),
    0
  )
})

test("aggregate needs expose both kg DM (NRC) and UEL (INRA) capacities", () => {
  const aggregate = getAggregateNeeds([cow({}), cow({})])
  const singleUEL = calculateIntakeCapacityUEL(cow({}))
  const singleKg = calculateIntakeCapacity(cow({}))
  assert.ok(
    Math.abs(aggregate.intakeCapacityUEL - 2 * singleUEL) <
      1e-9
  )
  assert.ok(
    Math.abs(aggregate.intakeCapacity - 2 * singleKg) < 1e-9
  )
  assert.equal(getAggregateNeeds([]).intakeCapacityUEL, 0)
})

test("ration validation capacity is UEL / diet fill value, not kg DM / fill", () => {
  const feed: FeedIngredient = {
    id: "hay",
    name: "Hay",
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
    fillValue: 1.25,
    price: 0.18,
    availability: 1000,
  }
  const target = cow({})
  const result = validateRation(
    [target],
    [{ ingredientId: "hay", quantity: 10 }],
    [feed]
  )
  // التحقق يمرر نسبة PDI/UFL العليقة (75/0.85) لمؤشر Ind_PDI
  const dietPdiPerUfl = 75 / 0.85
  const expectedKg =
    calculateIntakeCapacityUEL(target, dietPdiPerUfl) /
    1.25
  assert.ok(
    Math.abs(result.intakeCapacity - expectedKg) < 1e-9,
    `capacity ${result.intakeCapacity} vs UEL-based ${expectedKg}`
  )
  assert.ok(
    Math.abs(
      result.intakeCapacityUEL -
        calculateIntakeCapacityUEL(target, dietPdiPerUfl)
    ) < 1e-9
  )
  // لو استُعملت سعة الكغ NRC لكانت النتيجة مختلفة بوضوح
  const wrongKg = calculateIntakeCapacity(target) / 1.25
  assert.ok(Math.abs(result.intakeCapacity - wrongKg) > 0.5)
})
