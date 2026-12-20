import assert from "node:assert/strict"
import { test } from "node:test"
import { getAggregateNeeds } from "@/lib/nutrition/aggregate-needs"
import {
  calculateEnergyNeeds,
  calculateIntakeCapacity,
  calculateIntakeCapacityUEL,
  calculateMineralNeeds,
  calculateProteinNeeds,
  getHeiferEffectiveDailyGain,
  getMagnesiumFractionOfDmi,
} from "@/lib/nutrition/cow-needs"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import { INRA_STANDARDS } from "@/data/nutrition/inra-standards"
import { DRY_COW_STANDARDS } from "@/data/nutrition/dry-cow-standards"
import type { Cow, FeedIngredient } from "@/types"

// تدقيق Nora-G: عجلة هولشتاين 550كغ، BCS3.5، A1، حامل
// 260 يومًا، موسم0، بلا حليب، ΔBW فارغ.
const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]

const nora: Cow = {
  id: "nora",
  name: "Nora-G",
  earTag: "4008",
  breed: "Holstein",
  birthDate: "2025-01-09",
  weight: 550,
  lactationNumber: 0,
  daysInMilk: 0,
  dailyMilkProduction: 0,
  milkFat: 4,
  milkProtein: 3.3,
  bodyConditionScore: 3.5,
  pregnancyStatus: "pregnant",
  daysPregnant: 260,
  housingSystem: "A1",
  animalCategory: "heifer",
  isHeifer: true,
}

const close = (actual: number, expected: number, tolerance = 0.01) =>
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} مقابل ${expected}`
  )

test("Mg الجافة/العجلة كنسبة MS: Close-up ‏0.35% وFar-off ‏0.22%", () => {
  // Nora Close-up: DMI متوقع 11.55كغ ← Mg ‏40.4غ لا 11غ
  close(calculateIntakeCapacity(nora), 11.55)
  close(getMagnesiumFractionOfDmi(nora), 0.0035, 1e-9)
  close(calculateMineralNeeds(nora).magnesium, 40.425)

  // عجلة خارج التحضير: 0.22% MS
  const farOffHeifer = { ...nora, daysPregnant: 200 }
  close(getMagnesiumFractionOfDmi(farOffHeifer), 0.0022, 1e-9)
  close(
    calculateMineralNeeds(farOffHeifer).magnesium,
    0.0022 * calculateIntakeCapacity(farOffHeifer) * 1000
  )

  // جافة بالغة Far-off وClose-up بنفس النسبتين
  const dryFarOff: Cow = {
    ...nora,
    id: "dry-far",
    animalCategory: "dryCow",
    isHeifer: false,
    lactationNumber: 3,
    pregnancyStatus: "dry",
    daysPregnant: 200,
    dryPhaseOverride: "far-off",
  }
  close(getMagnesiumFractionOfDmi(dryFarOff), 0.0022, 1e-9)
  assert.ok(calculateMineralNeeds(dryFarOff).magnesium > 20)

  const dryCloseUp = {
    ...dryFarOff,
    id: "dry-close",
    pregnancyStatus: "pregnant" as const,
    daysPregnant: 260,
    dryPhaseOverride: "close-up" as const,
  }
  close(getMagnesiumFractionOfDmi(dryCloseUp), 0.0035, 1e-9)
  close(
    calculateMineralNeeds(dryCloseUp).magnesium,
    0.0035 * calculateIntakeCapacity(dryCloseUp) * 1000
  )

  // الحلوب تبقى أرضية 0.20% قائمة دون تغيير
  const lactating: Cow = {
    ...nora,
    id: "lactating",
    animalCategory: "lactatingCow",
    isHeifer: false,
    lactationNumber: 3,
    daysInMilk: 120,
    dailyMilkProduction: 30,
    pregnancyStatus: "open",
    daysPregnant: 0,
  }
  close(getMagnesiumFractionOfDmi(lactating), 0.002, 1e-9)
})

test("فائض Mg لا يُسقط الحكم إلا فوق سقف 0.50% MS، والعجز يبقى مسقطًا", () => {
  const ration = optimizeRation([nora], library)
  const validation = validateRation([nora], ration, library)
  // عليقة المحسّن: Mg مضبوط قرب هدف Close-up وحكم متوازن
  assert.ok(Math.abs(validation.magnesiumBalance) < 10)
  assert.ok(validation.magnesiumPercent <= 0.5)
  assert.equal(validation.isBalanced, true)
  assert.ok(
    !validation.warnings.some((warning) =>
      warning.includes("فائض في المغنيسيوم")
    )
  )

  // إضافة أكسيد مغنيسيوم ترفع التركيز فوق السقف: يسقط الحكم
  const mgO = library.find((feed) =>
    feed.name.includes("أكسيد المغنيسيوم")
  )!
  const excess = validateRation(
    [nora],
    [...ration, { ingredientId: mgO.id, quantity: 0.05 }],
    library
  )
  assert.ok(excess.magnesiumPercent > 0.5)
  assert.equal(excess.isBalanced, false)
  assert.ok(
    excess.warnings.some((warning) =>
      warning.includes("فوق سقف الحذر")
    )
  )

  // فائض نسبي كبير لكن التركيز ضمن السقف: تحذير بلا إسقاط
  // (عليقة Nora القديمة: Mg ‏21.8غ مقابل احتياج قديم 11غ)
  const silage = library.find((feed) =>
    feed.name.includes("سيلاج العشب - تحليل مخبري")
  )!
  const corn = library.find((feed) =>
    feed.name.includes("حبوب الذرة - تحليل مخبري")
  )!
  const oldRation = validateRation(
    [nora],
    [
      { ingredientId: silage.id, quantity: 8.085 },
      { ingredientId: corn.id, quantity: 2.394 },
    ],
    library
  )
  // الآن الاحتياج 40.4غ فالعليقة القديمة ناقصة Mg فعلًا
  assert.ok(oldRation.magnesiumBalance < -10)
  assert.equal(oldRation.isBalanced, false)
})

test("نمو آخر الحمل يُقصّ عند 0.25كغ/يوم ولا يزدوج مع بند الحمل", () => {
  close(getHeiferEffectiveDailyGain(nora), 0.25, 1e-9)

  const energy = calculateEnergyNeeds(nora, {})
  close(energy.maintenance, 4.7)
  close(energy.pregnancy, 2.6)
  // 0.25×4.6=1.15 بدل 0.6×4.6=2.76
  close(energy.growth, 1.15)
  close(energy.total, 8.45)

  const protein = calculateProteinNeeds(nora)
  // 0.25×270=67.5 بدل 162؛ الإجمالي قرب 637غ
  close(protein.growth, 67.5)
  close(protein.total, 636.61, 0.05)

  // خارج آخر الحمل يبقى النمو الكامل 0.6كغ/يوم
  const earlier = { ...nora, daysPregnant: 240 }
  close(getHeiferEffectiveDailyGain(earlier), 0.6, 1e-9)
  close(calculateEnergyNeeds(earlier, {}).growth, 2.76)
  close(calculateProteinNeeds(earlier).growth, 162)

  // حد 250 يومًا بالضبط داخل القصّ، و249 خارجه
  close(
    getHeiferEffectiveDailyGain({ ...nora, daysPregnant: 250 }),
    0.25,
    1e-9
  )
  close(
    getHeiferEffectiveDailyGain({ ...nora, daysPregnant: 249 }),
    0.6,
    1e-9
  )

  // هدف مدخل أكبر يُقصّ أيضًا في آخر الحمل
  close(
    getHeiferEffectiveDailyGain({ ...nora, targetDailyGain: 0.9 }),
    0.25,
    1e-9
  )
})

test("ملح/بريمكس التحضير في المحسّن وتحذير غيابهما في Close-up", () => {
  const ration = optimizeRation([nora], library)
  const byId = new Map(library.map((feed) => [feed.id, feed]))
  const quantityOf = (needle: string) =>
    ration
      .filter((component) =>
        byId.get(component.ingredientId)?.name.includes(needle)
      )
      .reduce((sum, component) => sum + component.quantity, 0)

  close(quantityOf("ملح الطعام"), 0.025, 0.001)
  close(quantityOf("بريمكس فيتامينات"), 0.075, 0.001)

  const validation = validateRation([nora], ration, library)
  close(validation.saltKg, 0.025, 0.001)
  close(validation.premixKg, 0.075, 0.001)
  assert.ok(
    !validation.warnings.some(
      (warning) =>
        warning.includes("ملح التحضير") ||
        warning.includes("بريمكس جفاف")
    )
  )

  // عليقة Close-up بلا ملح/بريمكس: تحذيران صريحان
  const withoutBasics = ration.filter((component) => {
    const name = byId.get(component.ingredientId)?.name ?? ""
    return (
      !name.includes("ملح الطعام") &&
      !name.includes("بريمكس فيتامينات")
    )
  })
  const warned = validateRation([nora], withoutBasics, library)
  assert.ok(
    warned.warnings.some((warning) =>
      warning.includes("ملح التحضير للولادة ناقص")
    )
  )
  assert.ok(
    warned.warnings.some((warning) =>
      warning.includes("بريمكس جفاف/تحضير")
    )
  )
})

test("توثيق BACA البكر وسعة العجلة كتقريب UEB", () => {
  // البكر: محايد/منخفض الإيجابية 0 إلى +100، لا −100
  assert.equal(INRA_STANDARDS.DCAD_TARGETS.HEIFER_CLOSE_UP_MIN, 0)
  assert.equal(INRA_STANDARDS.DCAD_TARGETS.HEIFER_CLOSE_UP_MAX, 100)
  assert.equal(
    INRA_STANDARDS.DCAD_TARGETS.MULTIPAROUS_CLOSE_UP_TARGET,
    -100
  )
  assert.equal(
    DRY_COW_STANDARDS.DCAD.HEIFER_CLOSE_UP_RANGE_MIN,
    0
  )
  assert.equal(
    DRY_COW_STANDARDS.DCAD.HEIFER_CLOSE_UP_RANGE_MAX,
    100
  )

  // سعة العجلة 0.022×الوزن (تقريب UEB موثق في الكود/العرض)
  close(calculateIntakeCapacityUEL(nora), 12.1)
  close(getAggregateNeeds([nora]).intakeCapacityUEL, 12.1)
})
