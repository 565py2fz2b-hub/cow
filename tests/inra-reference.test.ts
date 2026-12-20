import assert from "node:assert/strict"
import { test } from "node:test"
import {
  calculateEnergyNeeds,
  calculateProteinNeeds,
  calculateIntakeCapacity,
  calculateMineralNeeds,
} from "@/lib/nutrition/cow-needs"
import type { Cow } from "@/types"

// مقارنة مع جداول INRA 1988 (بقرة 600 كغ) ومعادلة NRC 2001.
// المصادر: جامعة جيجل (TD2)، ENSV 2009 (ملحق 3 و 4)، جامعة يوتا (NRC 2000).

function cow(overrides: Partial<Cow>): Cow {
  return {
    id: "c",
    name: "C",
    earTag: "T",
    breed: "Holstein",
    birthDate: "2022-04-15",
    weight: 600,
    lactationNumber: 3,
    daysInMilk: 90,
    dailyMilkProduction: 15,
    milkFat: 4,
    milkProtein: 3.2,
    bodyConditionScore: 3,
    pregnancyStatus: "open",
    ...overrides,
  }
}

function near(actual: number, expected: number, tolerance: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}: actual ${actual.toFixed(2)} vs expected ${expected} (±${tolerance})`
  )
}

test("lactating cow 600 kg, 15 L: matches INRA exercise (Jijel TD2)", () => {
  const c = cow({})
  const e = calculateEnergyNeeds(c)
  const p = calculateProteinNeeds(c)
  near(e.maintenance, 5.0, 0.01, "UFL maintenance")
  near(e.production, 6.45, 0.25, "UFL production")
  near(p.maintenance, 395, 15, "PDI maintenance")
  near(p.production, 750, 30, "PDI production")
  assert.equal(e.pregnancy, 0)
  assert.equal(e.growth, 0)
})

test("calcium/phosphorus follow INRA 1988 (6 g/100 kg + 4.15 g/kg milk)", () => {
  const m = calculateMineralNeeds(cow({}))
  near(m.calcium, 36 + 4.15 * 15, 1, "Ca")
  near(m.phosphorus, 27 + 1.75 * 15, 1, "P")
})

test("dry matter intake is close to NRC 2001 (≈16.6 kg), not 21 kg", () => {
  const dmi = calculateIntakeCapacity(cow({}))
  near(dmi, 16.6, 0.6, "DMI")
})

test("DMI rises with milk and with weeks in milk", () => {
  const low = calculateIntakeCapacity(cow({ dailyMilkProduction: 15 }))
  const high = calculateIntakeCapacity(cow({ dailyMilkProduction: 35 }))
  assert.ok(high > low + 4)
  const fresh = calculateIntakeCapacity(cow({ daysInMilk: 10 }))
  const peak = calculateIntakeCapacity(cow({ daysInMilk: 100 }))
  assert.ok(peak > fresh + 2)
})

test("pregnancy needs follow the month of gestation (INRA 1988)", () => {
  const base = { pregnancyStatus: "dry" as const, animalCategory: "dryCow" as const, dailyMilkProduction: 0, daysInMilk: 0, dryPhaseOverride: "far-off" as const }
  const d150 = calculateEnergyNeeds(cow({ ...base, daysPregnant: 150 }))
  const d200 = calculateEnergyNeeds(cow({ ...base, daysPregnant: 200 }))
  const d230 = calculateEnergyNeeds(cow({ ...base, daysPregnant: 230 }))
  const d260 = calculateEnergyNeeds(cow({ ...base, daysPregnant: 260 }))
  assert.equal(d150.pregnancy, 0)
  // شريحة قياسية PR #27: شهر7 ‏1.1 وشهر8 ‏1.8
  assert.equal(d200.pregnancy, 1.1)
  assert.equal(d230.pregnancy, 1.8)
  assert.equal(d260.pregnancy, 2.6)
  assert.equal(calculateProteinNeeds(cow({ ...base, daysPregnant: 200 })).pregnancy, 88)
  assert.equal(calculateProteinNeeds(cow({ ...base, daysPregnant: 230 })).pregnancy, 130)
  assert.equal(calculateProteinNeeds(cow({ ...base, daysPregnant: 260 })).pregnancy, 200)
})

test("dry cow: calcium includes maintenance + gestation (INRA: 36+25 = 61 g at month 9)", () => {
  const m = calculateMineralNeeds(
    cow({ pregnancyStatus: "dry", animalCategory: "dryCow", dailyMilkProduction: 0, daysInMilk: 0, daysPregnant: 260, dryPhaseOverride: "close-up" })
  )
  near(m.calcium, 61, 1, "Ca dry cow month 9")
})

test("first lactation cow gets growth needs (0.7 UFL / 55 PDI if calved before 28 months)", () => {
  const primi = cow({ lactationNumber: 1, birthDate: "2023-01-10", lastCalvingDate: "2025-02-10" }) // 25 mois
  const e = calculateEnergyNeeds(primi)
  const p = calculateProteinNeeds(primi)
  near(e.growth, 0.7, 0.001, "UFL growth")
  near(p.growth, 55, 0.001, "PDI growth")

  const older = cow({ lactationNumber: 1, birthDate: "2022-01-10", lastCalvingDate: "2025-02-10" }) // 37 mois
  near(calculateEnergyNeeds(older).growth, 0.35, 0.001, "UFL growth (older)")

  assert.equal(calculateEnergyNeeds(cow({ lactationNumber: 3 })).growth, 0)
})
