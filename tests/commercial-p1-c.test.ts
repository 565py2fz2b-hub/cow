import assert from "node:assert/strict"
import { test } from "node:test"

import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import {
  normalizeSearchText,
  paginate,
  queryHerd,
  searchRows,
  sortRows,
} from "@/lib/commercial/herd-query"
import {
  comparePlannedActual,
  summarizePlannedActual,
  type PlannedGroupDay,
} from "@/lib/commercial/planned-actual"
import { getAggregateNeeds } from "@/lib/nutrition/aggregate-needs"
import { validateRation } from "@/lib/nutrition/ration-validation"
import type { Cow, FeedIngredient } from "@/types"

function close(actual: number, expected: number, eps = 1e-9) {
  assert.ok(
    Math.abs(actual - expected) < eps,
    `${actual} ≈ ${expected}`
  )
}

function cow(overrides: Partial<Cow> = {}): Cow {
  return {
    id: "cow-1",
    name: "Bella",
    earTag: "1001",
    breed: "Holstein",
    birthDate: "2021-01-01",
    weight: 650,
    lactationNumber: 3,
    daysInMilk: 100,
    dailyMilkProduction: 30,
    milkFat: 4,
    milkProtein: 3.3,
    bodyConditionScore: 3,
    pregnancyStatus: "open",
    daysPregnant: 0,
    housingSystem: "A2",
    animalCategory: "lactatingCow",
    groupId: "g1",
    ...overrides,
  }
}

// ---------- P1-14: بحث/فلترة/ترتيب/ترقيم ----------

test("herd-query: تطبيع وبحث عربي/لاتيني بلا حساسية للتشكيل وصورة الحرف", () => {
  assert.equal(normalizeSearchText("  Énsilage  "), "ensilage")
  assert.equal(normalizeSearchText("إنتاج"), "انتاج")
  assert.equal(normalizeSearchText("بقرة"), "بقره")

  const rows = [
    cow({ id: "a", name: "Amal", earTag: "101", notes: "سيلاج ذرة" }),
    cow({ id: "b", name: "Bella", earTag: "102", breed: "Montbéliarde" }),
    cow({ id: "c", name: "أمل", earTag: "103" }),
  ]
  // كل كلمات الاستعلام مطلوبة (AND) عبر الحقول
  assert.deepEqual(
    searchRows(rows, "amal 101", (r) => [r.name, r.earTag]).map(
      (r) => r.id
    ),
    ["a"]
  )
  assert.deepEqual(
    searchRows(rows, "montbeliarde", (r) => [r.breed]).map(
      (r) => r.id
    ),
    ["b"]
  )
  assert.deepEqual(
    searchRows(rows, "امل", (r) => [r.name]).map((r) => r.id),
    ["c"]
  )
  assert.equal(searchRows(rows, "  ", (r) => [r.name]).length, 3)
})

test("herd-query: فلترة مجموعة/فئة/حليب/سلالة وبلا مجموعة", () => {
  const herd = [
    cow({ id: "a", groupId: "g1", dailyMilkProduction: 35 }),
    cow({ id: "b", groupId: "g1", dailyMilkProduction: 22 }),
    cow({
      id: "c",
      groupId: "g2",
      dailyMilkProduction: 38,
      breed: "Jersey",
    }),
    cow({
      id: "d",
      groupId: undefined,
      dailyMilkProduction: 0,
      daysInMilk: 0,
      pregnancyStatus: "dry",
      animalCategory: "dryCow",
    }),
  ]
  assert.deepEqual(
    queryHerd(herd, { groupId: "g1", minMilkLiters: 30 }).items.map(
      (c) => c.id
    ),
    ["a"]
  )
  assert.deepEqual(
    queryHerd(herd, { breed: "jersey" }).items.map((c) => c.id),
    ["c"]
  )
  assert.deepEqual(
    queryHerd(herd, { groupId: null }).items.map((c) => c.id),
    ["d"]
  )
  assert.deepEqual(
    queryHerd(herd, { category: "dryCow" }).items.map((c) => c.id),
    ["d"]
  )
  const all = queryHerd(herd, { maxMilkLiters: 30 })
  assert.equal(all.totalItems, 2)
  assert.equal(all.herdSize, 4)
})

test("herd-query: ترتيب طبيعي للحلقات واتجاهان دون تعديل الأصل والغائب أخيرًا", () => {
  const herd = [
    cow({ id: "a", earTag: "10", dailyMilkProduction: 20 }),
    cow({ id: "b", earTag: "9", dailyMilkProduction: 40 }),
    cow({ id: "c", earTag: "100", dailyMilkProduction: 30 }),
  ]
  assert.deepEqual(
    queryHerd(herd, { sortBy: "earTag" }).items.map((c) => c.earTag),
    ["9", "10", "100"]
  )
  assert.deepEqual(
    queryHerd(herd, {
      sortBy: "dailyMilkProduction",
      sortDirection: "desc",
    }).items.map((c) => c.id),
    ["b", "c", "a"]
  )
  // الأصل لم يتغير
  assert.deepEqual(
    herd.map((c) => c.id),
    ["a", "b", "c"]
  )
  const withMissing = [
    { v: 2 },
    { v: undefined as number | undefined },
    { v: 1 },
  ]
  assert.deepEqual(
    sortRows(withMissing, (r) => r.v, "desc").map((r) => r.v),
    [2, 1, undefined]
  )
})

test("herd-query: ترقيم يحصر الصفحة والحجم ويصف الفراغ", () => {
  const rows = Array.from({ length: 60 }, (_, i) => i + 1)
  const page2 = paginate(rows, 2, 25)
  assert.deepEqual(page2.items.slice(0, 2), [26, 27])
  assert.equal(page2.totalPages, 3)
  assert.equal(page2.hasPreviousPage, true)
  assert.equal(page2.hasNextPage, true)
  assert.equal(page2.startIndex, 25)
  assert.equal(page2.endIndex, 49)

  const clamped = paginate(rows, 99, 25)
  assert.equal(clamped.page, 3)
  assert.equal(clamped.items.length, 10)
  assert.equal(paginate(rows, 0, 0).pageSize, 1)
  assert.equal(paginate(rows, Number.NaN, Number.NaN).page, 1)
  assert.equal(paginate(rows, 1, 10_000).pageSize, 200)

  const empty = paginate([], 5, 25)
  assert.equal(empty.page, 1)
  assert.equal(empty.totalPages, 1)
  assert.equal(empty.startIndex, -1)
  assert.equal(empty.endIndex, -1)
})

// ---------- P1-14: أداء 500/1000 رأس ----------

/** توليد حتمي (LCG) — نفس القطيع في كل تشغيل وCI. */
function generateHerd(size: number): Cow[] {
  let seed = 42
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648
  }
  return Array.from({ length: size }, (_, i) => {
    const dry = i % 7 === 0
    const heifer = !dry && i % 11 === 0
    return cow({
      id: `cow-${i}`,
      name: `Cow ${i}`,
      earTag: String(1000 + i),
      breed: i % 3 === 0 ? "Montbéliarde" : "Holstein",
      weight: 520 + rnd() * 220,
      lactationNumber: heifer ? 0 : 1 + Math.floor(rnd() * 5),
      daysInMilk: dry || heifer ? 0 : Math.floor(rnd() * 300),
      dailyMilkProduction:
        dry || heifer ? 0 : 10 + rnd() * 32,
      milkFat: 3.5 + rnd(),
      milkProtein: 3 + rnd() * 0.7,
      bodyConditionScore: 2.5 + rnd() * 1.25,
      pregnancyStatus: dry ? "dry" : "open",
      daysPregnant: dry ? 230 + Math.floor(rnd() * 45) : 0,
      animalCategory: dry
        ? "dryCow"
        : heifer
          ? "heifer"
          : "lactatingCow",
      isHeifer: heifer || undefined,
      targetDailyGain: heifer ? 0.7 : undefined,
      groupId: `g${i % 8}`,
    })
  })
}

function averageMs(fn: () => void, reps: number): number {
  fn() // إحماء JIT قبل القياس
  fn()
  const start = performance.now()
  for (let i = 0; i < reps; i++) fn()
  return (performance.now() - start) / reps
}

test("أداء P1-14: احتياجات وتحقق واستعلام عند 500 و1000 رأس بحدود سخية", () => {
  const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]
  const components = [
    { ingredientId: "f1", quantity: 11 },
    { ingredientId: "f3", quantity: 3 },
    { ingredientId: "c1", quantity: 4 },
    { ingredientId: "c2", quantity: 2 },
    { ingredientId: "m1", quantity: 0.2 },
  ]
  const measurements: string[] = []

  for (const size of [500, 1000]) {
    const herd = generateHerd(size)
    assert.equal(herd.length, size)
    assert.equal(new Set(herd.map((c) => c.earTag)).size, size)

    let needsEnergy = 0
    const needsMs = averageMs(() => {
      needsEnergy = getAggregateNeeds(herd).energy.total
    }, 10)
    assert.ok(needsEnergy > 0)

    let warningCount = -1
    const validateMs = averageMs(() => {
      warningCount = validateRation(
        herd,
        components,
        library
      ).warnings.length
    }, 10)
    assert.ok(warningCount >= 0)

    let pageItems = 0
    const queryMs = averageMs(() => {
      pageItems = queryHerd(herd, {
        search: "holstein",
        minMilkLiters: 20,
        sortBy: "dailyMilkProduction",
        sortDirection: "desc",
        page: 2,
        pageSize: 25,
      }).items.length
    }, 20)
    assert.equal(pageItems, 25)

    measurements.push(
      `${size} رأس: احتياجات ${needsMs.toFixed(2)}ms، ` +
        `تحقق ${validateMs.toFixed(2)}ms، ` +
        `بحث/فلترة/ترتيب/ترقيم ${queryMs.toFixed(2)}ms (متوسط/نداء)`
    )

    // حدود سخية عمدًا (عشرات أضعاف المقاس محليًا)
    // حتى لا يكسر CI البطيء، وتلتقط فقط تراجعًا كارثيًا
    assert.ok(needsMs < 500, `needs ${needsMs}ms @${size}`)
    assert.ok(validateMs < 1000, `validate ${validateMs}ms @${size}`)
    assert.ok(queryMs < 500, `query ${queryMs}ms @${size}`)
  }
  console.log(`[P1-14 perf] ${measurements.join(" | ")}`)
})

// ---------- P1-16: مخطط مقابل فعلي ----------

const planned: PlannedGroupDay = {
  groupId: "g1",
  date: "2026-12-20",
  headCount: 100,
  plannedDmiKgMsPerHead: 22,
  plannedRefusPercentOfOffered: 4,
  plannedMilkLitersPerHead: 30,
  plannedTbPct: 4.0,
  plannedTpPct: 3.3,
  // مقدَّم مخطط/رأس = 22/0.96 = 22.9167 كغ MS
  // وتكلفته 5.50 ⇒ 0.24/كغ MS مستنتجة
  plannedFeedCostPerHeadPerDay: 5.5,
  milkPricePerLiter: 0.45,
}

test("planned-actual: استهلاك من مقدَّم ناقص مرفوضات وانحرافات وIOFC فعلي", () => {
  const r = comparePlannedActual(planned, {
    offeredKgMsTotal: 2300,
    refusalsKgMsTotal: 150,
    bulkMilkLitersTotal: 2900,
    bulkTbPct: 3.9,
    bulkTpPct: 3.25,
  })
  close(r.offeredKgMsPerHead!, 23)
  close(r.refusalsKgMsPerHead!, 1.5)
  close(r.actualDmiKgMsPerHead, 21.5)
  close(r.actualRefusPercentOfOffered!, (1.5 / 23) * 100)
  close(r.intake.absolute, -0.5)
  close(r.intake.percent!, (-0.5 / 22) * 100)
  close(r.bulkMilkLitersPerHead!, 29)
  close(r.milk!.percent!, (-1 / 30) * 100)
  close(r.tb!.absolute, -0.1)
  close(r.tp!.absolute, -0.05)
  close(r.bulkTbTpRatio!, 3.9 / 3.25)
  // IOFC: مخطط 30×0.45−5.50=8.00؛ فعلي
  // 29×0.45 − 23×0.24 = 13.05−5.52=7.53
  close(r.plannedIofcPerHeadPerDay, 8)
  close(r.actualFeedCostPerHeadPerDay, 5.52)
  assert.equal(r.actualFeedCostBasis, "impliedFromPlannedOffered")
  close(r.actualIofcPerHeadPerDay!, 7.53)
  close(r.iofc!.absolute, -0.47)
  assert.deepEqual(r.alerts, [])
})

test("planned-actual: تحويل brut بنسبة MS ورفض المستحيل", () => {
  const r = comparePlannedActual(planned, {
    offeredKgBrutTotal: 4600,
    refusalsKgBrutTotal: 300,
    rationDryMatterPct: 50,
    bulkMilkLitersPerHead: 29,
  })
  close(r.actualDmiKgMsPerHead, 21.5)

  // نسبة MS مرفوضات مختلفة عن العليقة
  const sorted = comparePlannedActual(planned, {
    offeredKgMsTotal: 2300,
    refusalsKgBrutTotal: 300,
    refusalsDryMatterPct: 40,
  })
  close(sorted.refusalsKgMsPerHead!, 1.2)
  close(sorted.actualDmiKgMsPerHead, 21.8)

  assert.throws(
    () =>
      comparePlannedActual(planned, {
        offeredKgBrutTotal: 4600,
      }),
    RangeError
  )
  assert.throws(
    () =>
      comparePlannedActual(planned, {
        offeredKgMsTotal: 1000,
        refusalsKgMsTotal: 1100,
      }),
    RangeError
  )
  assert.throws(
    () => comparePlannedActual(planned, {}),
    RangeError
  )
})

test("planned-actual: تنبيه فجوة استهلاك >8% فقط، والاتجاه والشدة", () => {
  const atBoundary = comparePlannedActual(
    { ...planned, plannedDmiKgMsPerHead: 25 },
    { actualDmiKgMsPerHead: 23 } // −8% تمامًا
  )
  assert.equal(
    atBoundary.alerts.some((a) => a.code === "intakeGap"),
    false
  )

  const under = comparePlannedActual(planned, {
    actualDmiKgMsPerHead: 19.8, // −10%
  })
  const underAlert = under.alerts.find(
    (a) => a.code === "intakeGap"
  )
  assert.ok(underAlert)
  assert.equal(underAlert.severity, "warning")
  close(underAlert.value, 10, 1e-9)
  assert.match(underAlert.message, /أقل من المخطط/)

  const overCritical = comparePlannedActual(planned, {
    actualDmiKgMsPerHead: 26.4, // +20%
  })
  const overAlert = overCritical.alerts.find(
    (a) => a.code === "intakeGap"
  )
  assert.ok(overAlert)
  assert.equal(overAlert.severity, "critical")
  assert.match(overAlert.message, /أعلى من المخطط/)
})

test("planned-actual: هبوط TB عند 0.20 نقطة وTB/TP حوض دون 1", () => {
  const smallDrop = comparePlannedActual(planned, {
    actualDmiKgMsPerHead: 22,
    bulkMilkLitersPerHead: 30,
    bulkTbPct: 3.81,
    bulkTpPct: 3.3,
  })
  assert.equal(
    smallDrop.alerts.some((a) => a.code === "tbDrop"),
    false
  )

  const drop = comparePlannedActual(planned, {
    actualDmiKgMsPerHead: 22,
    bulkMilkLitersPerHead: 30,
    bulkTbPct: 3.8,
    bulkTpPct: 3.3,
  })
  const tbAlert = drop.alerts.find((a) => a.code === "tbDrop")
  assert.ok(tbAlert)
  close(tbAlert.value, 0.2, 1e-9)

  const sara = comparePlannedActual(planned, {
    actualDmiKgMsPerHead: 22,
    bulkMilkLitersPerHead: 30,
    bulkTbPct: 3.1,
    bulkTpPct: 3.3,
  })
  const ratioAlert = sara.alerts.find(
    (a) => a.code === "bulkTbTpRatioLow"
  )
  assert.ok(ratioAlert)
  assert.equal(ratioAlert.severity, "critical")

  // بلا TB مخطط: لا مقارنة ولا تنبيه هبوط
  const noPlannedTb = comparePlannedActual(
    { ...planned, plannedTbPct: undefined },
    {
      actualDmiKgMsPerHead: 22,
      bulkMilkLitersPerHead: 30,
      bulkTbPct: 3.5,
    }
  )
  assert.equal(noPlannedTb.tb, null)
  assert.equal(
    noPlannedTb.alerts.some((a) => a.code === "tbDrop"),
    false
  )
})

test("planned-actual: مرفوضات عالية وأسس تكلفة IOFC وغياب حليب الحوض", () => {
  const highRefusals = comparePlannedActual(planned, {
    offeredKgMsTotal: 2500,
    refusalsKgMsTotal: 300, // 12% من المقدَّم
    bulkMilkLitersPerHead: 30,
  })
  assert.ok(
    highRefusals.alerts.some((a) => a.code === "refusalsHigh")
  )
  close(highRefusals.actualRefusPercentOfOffered!, 12)

  // تكلفة مباشرة تتقدم على الاستنتاج
  const provided = comparePlannedActual(planned, {
    actualDmiKgMsPerHead: 22,
    bulkMilkLitersPerHead: 30,
    actualFeedCostPerHeadPerDay: 6,
  })
  assert.equal(provided.actualFeedCostBasis, "provided")
  close(provided.actualIofcPerHeadPerDay!, 30 * 0.45 - 6)

  // سعر كغ MS مع استهلاك جاهز فقط: أساس المأكول مصرَّح
  const consumed = comparePlannedActual(planned, {
    actualDmiKgMsPerHead: 20,
    bulkMilkLitersPerHead: 28,
    feedCostPerKgMs: 0.25,
  })
  assert.equal(consumed.actualFeedCostBasis, "perKgMsConsumed")
  close(consumed.actualFeedCostPerHeadPerDay, 5)
  close(consumed.actualIofcPerHeadPerDay!, 28 * 0.45 - 5)

  // بلا حليب حوض: IOFC فعلي غير متاح لا صفر مخترع
  const noMilk = comparePlannedActual(planned, {
    actualDmiKgMsPerHead: 22,
  })
  assert.equal(noMilk.actualIofcPerHeadPerDay, null)
  assert.equal(noMilk.milk, null)
  close(noMilk.intake.percent!, 0)
})

test("planned-actual: ملخص أيام موزون بالرؤوس وTB موزون بلترات الحوض", () => {
  const summary = summarizePlannedActual([
    {
      planned,
      actual: {
        offeredKgMsTotal: 2300,
        refusalsKgMsTotal: 100,
        bulkMilkLitersTotal: 3000,
        bulkTbPct: 4.0,
        bulkTpPct: 3.3,
      },
    },
    {
      // يوم نصف الرؤوس وفجوة استهلاك وهبوط TB
      planned: { ...planned, headCount: 50 },
      actual: {
        offeredKgMsTotal: 1000,
        refusalsKgMsTotal: 50,
        bulkMilkLitersTotal: 1400,
        bulkTbPct: 3.7,
        bulkTpPct: 3.2,
      },
    },
  ])
  assert.equal(summary.days, 2)
  assert.equal(summary.cowDays, 150)
  // DMI فعلي: (22×100 + 19×50)/150 = 21
  close(summary.actualDmiKgMsPerHead, 21)
  close(summary.plannedDmiKgMsPerHead, 22)
  // TB حوض: (4.0×3000 + 3.7×1400)/4400
  close(summary.bulkTbPct!, (4.0 * 3000 + 3.7 * 1400) / 4400)
  close(summary.tb!.absolute, summary.bulkTbPct! - 4.0)
  assert.equal(summary.intakeGapDays, 1)
  assert.equal(summary.tbDropDays, 1)
  assert.equal(summary.alertCounts.intakeGap, 1)
  assert.ok(summary.actualIofcPerHeadPerDay !== null)
  assert.throws(() => summarizePlannedActual([]), RangeError)
})

test("planned-actual: تحقق مدخلات صارم", () => {
  assert.throws(
    () =>
      comparePlannedActual(
        { ...planned, headCount: 0 },
        { actualDmiKgMsPerHead: 22 }
      ),
    RangeError
  )
  assert.throws(
    () =>
      comparePlannedActual(
        { ...planned, plannedDmiKgMsPerHead: 0 },
        { actualDmiKgMsPerHead: 22 }
      ),
    RangeError
  )
  assert.throws(
    () =>
      comparePlannedActual(planned, {
        actualDmiKgMsPerHead: 22,
        bulkTbPct: 40,
      }),
    RangeError
  )
  assert.throws(
    () =>
      comparePlannedActual(
        { ...planned, plannedRefusPercentOfOffered: 100 },
        { actualDmiKgMsPerHead: 22 }
      ),
    RangeError
  )
})
