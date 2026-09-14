import assert from "node:assert/strict"
import { readFileSync, writeFileSync } from "node:fs"
import { test } from "node:test"
import * as nutrition from "@/lib/nutrition"
import * as advanced from "@/lib/nutrition/_advanced-calculations"

const SNAPSHOT_PATH = new URL("./nutrition-regression.snapshot.json", import.meta.url)

const FIXED_NOW = new Date("2025-01-15T12:00:00.000Z")
const RealDate = Date
class FrozenDate extends RealDate {
  constructor(value?: string | number | Date) {
    super(value === undefined ? FIXED_NOW.getTime() : value)
  }
  static now() {
    return FIXED_NOW.getTime()
  }
}
globalThis.Date = FrozenDate as DateConstructor

type Cow = import("@/types").Cow
type Calf = import("@/types").Calf
type FeedIngredient = import("@/types").FeedIngredient

test("nutrition behavior regression snapshot", () => {
  const actual = buildBehaviorSnapshot()
  if (process.env.UPDATE_SNAPSHOT === "1") {
    writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(actual, null, 2)}\n`)
    return
  }
  const expected = JSON.parse(readFileSync(SNAPSHOT_PATH, "utf8"))
  assert.deepStrictEqual(actual, expected)
})

function buildBehaviorSnapshot() {
  const lactatingCow = cow({
    id: "cow-lactating",
    name: "Lactating Cow",
    weight: 620,
    dailyMilkProduction: 28,
    milkFat: 4.2,
    milkProtein: 3.4,
    daysInMilk: 90,
    pregnancyStatus: "open",
  })
  const dryCow = cow({
    id: "cow-dry",
    name: "Dry Cow",
    weight: 680,
    dailyMilkProduction: 0,
    daysInMilk: 0,
    pregnancyStatus: "dry",
    dryPhaseOverride: "far-off",
  })
  const growingHeifer = cow({
    id: "heifer-growing",
    name: "Growing Heifer",
    animalCategory: "heifer",
    isHeifer: true,
    weight: 340,
    targetDailyGain: 0.75,
    pregnancyStatus: "open",
    birthDate: "2023-07-15",
  })
  const closeUpHeifer = cow({
    id: "heifer-close-up",
    name: "Close-up Heifer",
    animalCategory: "heifer",
    isHeifer: true,
    weight: 520,
    targetDailyGain: 0.45,
    pregnancyStatus: "pregnant",
    daysPregnant: 260,
    birthDate: "2022-01-15",
  })
  const closeUpDryCow = cow({
    id: "cow-close-up",
    name: "Close-up Cow",
    weight: 700,
    dailyMilkProduction: 0,
    pregnancyStatus: "pregnant",
    daysPregnant: 260,
    dryPhaseOverride: "close-up",
  })
  const herd = [lactatingCow, cow({ ...lactatingCow, id: "cow-lactating-2", name: "Lactating Cow 2", dailyMilkProduction: 24 })]
  const closeUpGroup = [closeUpDryCow, cow({ ...closeUpDryCow, id: "cow-close-up-2", daysPregnant: 250 })]
  const feeds = feedLibrary()
  const ration = [
    { ingredientId: "forage-hay", quantity: 8.5 },
    { ingredientId: "concentrate-grain", quantity: 6.25 },
    { ingredientId: "mineral-mix", quantity: 0.12 },
  ]

  return clean({
    fixedDate: FIXED_NOW.toISOString(),
    animals: {
      lactating: animalCase(lactatingCow),
      dry: animalCase(dryCow),
      growingHeifer: animalCase(growingHeifer),
      closeUpHeifer: animalCase(closeUpHeifer),
    },
    groups: {
      lactating: groupCase(herd),
      closeUp: groupCase(closeUpGroup),
    },
    rations: {
      empty: clean(nutrition.validateRation([lactatingCow], [], feeds)),
      mixed: clean(nutrition.validateRation([lactatingCow], ration, feeds)),
      optimized: clean(nutrition.optimizeRation([lactatingCow], feeds)),
      aiOptimized: clean(advanced.optimizeRationAI(lactatingCow, feeds)),
    },
    calves: calfCases(),
    groupHomogeneity: {
      lactating: clean(nutrition.analyzeGroupAllotment(herd)),
      closeUp: clean(nutrition.analyzeGroupAllotment(closeUpGroup)),
      mixed: clean(nutrition.analyzeGroupAllotment([growingHeifer, lactatingCow])),
    },
  })

  function animalCase(animal: Cow) {
    return {
      id: animal.id,
      category: animal.animalCategory ?? null,
      isHeifer: nutrition.isHeiferAnimal(animal),
      isDryCow: nutrition.isDryCowAnimal(animal),
      isLactating: nutrition.isLactatingCowAnimal(animal),
      isCloseUp: nutrition.isCloseUpAnimal(animal),
      stage: nutrition.getAnimalStageLabel(animal),
      energy: nutrition.calculateEnergyNeeds(animal),
      protein: nutrition.calculateProteinNeeds(animal),
      minerals: nutrition.calculateMineralNeeds(animal),
      intakeCapacity: nutrition.calculateIntakeCapacity(animal),
      aggregateNeeds: nutrition.getAggregateNeeds([animal]),
    }
  }

  function groupCase(animals: Cow[]) {
    return {
      count: animals.length,
      aggregateNeeds: nutrition.getAggregateNeeds(animals),
      analysis: clean(nutrition.analyzeGroupAllotment(animals)),
      classifications: animals.map((animal) => ({
        id: animal.id,
        isCloseUp: nutrition.isCloseUpAnimal(animal),
        stage: nutrition.getAnimalStageLabel(animal),
      })),
    }
  }

  function calfCases() {
    const calf: Calf = {
      id: "calf-1",
      name: "Test Calf",
      breed: "Holstein",
      sex: "female",
      birthDate: "2024-07-15",
      birthWeight: 42,
      currentWeight: 210,
      targetWeight: 430,
      targetDailyGain: 0.8,
      healthStatus: "healthy",
      nutritionStandard: "INRA2018",
      weightHistory: [
        { date: "2024-09-15", weight: 95 },
        { date: "2024-11-15", weight: 150 },
        { date: "2025-01-15", weight: 210 },
      ],
      createdAt: "2024-07-15T00:00:00.000Z",
      updatedAt: "2025-01-15T00:00:00.000Z",
    }
    return {
      ageInDays: nutrition.calculateCalfAgeInDays(calf.birthDate),
      targetDailyGain: nutrition.getTargetDailyGainByAge(184),
      targetWeight: nutrition.getTargetWeightByBreed(calf.breed),
      energy: nutrition.calculateCalfEnergyNeeds(calf),
      protein: nutrition.calculateCalfProteinNeeds(calf),
      minerals: nutrition.calculateCalfMineralNeeds(calf),
      intakeCapacity: nutrition.calculateCalfIntakeCapacity(calf),
      currentADG: nutrition.calculateCurrentADG(calf),
      growth: clean(nutrition.analyzeCalfGrowth(calf)),
      validation: nutrition.validateCalfData(calf),
    }
  }
}

function cow(overrides: Partial<Cow>): Cow {
  return {
    id: "cow",
    name: "Cow",
    earTag: "T-001",
    breed: "Holstein",
    birthDate: "2021-01-15",
    weight: 600,
    lactationNumber: 2,
    daysInMilk: 120,
    dailyMilkProduction: 20,
    milkFat: 4,
    milkProtein: 3.3,
    bodyConditionScore: 3,
    pregnancyStatus: "open",
    ...overrides,
  }
}

function feedLibrary(): FeedIngredient[] {
  const base = {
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
    fillValue: 1,
    availability: 1000,
  }
  return [
    { ...base, id: "forage-hay", name: "Test Hay", type: "forage", price: 0.18 },
    { ...base, id: "concentrate-grain", name: "Test Grain", type: "concentrate", dryMatter: 89, crudeProtein: 16, digestibleProtein: 105, ufl: 1.05, ndf: 18, adf: 8, calcium: 1.2, phosphorus: 3.2, price: 0.42 },
    { ...base, id: "mineral-mix", name: "Test Mineral", type: "mineral", dryMatter: 95, crudeProtein: 0, digestibleProtein: 0, ufl: 0, ndf: 0, adf: 0, calcium: 180, phosphorus: 60, magnesium: 25, fillValue: 0, price: 0.9 },
  ]
}

function clean<T>(value: T): T {
  if (typeof value === "number") return (Number.isFinite(value) ? Number(value.toFixed(12)) : value) as T
  if (Array.isArray(value)) return value.map(clean) as T
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .map(([key, item]) => [key, clean(item)])
    ) as T
  }
  return value
}
