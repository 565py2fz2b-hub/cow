import type { Cow, NutritionNeeds } from "@/types"

import { getSafeNonNegativeNumber } from "./numeric"
import { calculateEnergyNeeds, calculateProteinNeeds, calculateMineralNeeds, calculateIntakeCapacity } from "./cow-needs"

// ==========================================
// تجميع احتياجات المجموعة
// ==========================================

export function getAggregateNeeds(
  cows: Cow[]
): {
  energy: NutritionNeeds
  protein: NutritionNeeds

  minerals: {
    calcium: number
    phosphorus: number
    magnesium: number
  }

  intakeCapacity: number
} {
  const energy: NutritionNeeds = {
    maintenance: 0,
    production: 0,
    pregnancy: 0,
    growth: 0,
    total: 0,
  }

  const protein: NutritionNeeds = {
    maintenance: 0,
    production: 0,
    pregnancy: 0,
    growth: 0,
    total: 0,
  }

  const minerals = {
    calcium: 0,
    phosphorus: 0,
    magnesium: 0,
  }

  let intakeCapacity = 0

  const safeCows = Array.isArray(cows) ? cows.filter(Boolean) : []
  if (safeCows.length === 0) {
    return {
      energy,
      protein,
      minerals,
      intakeCapacity,
    }
  }

  safeCows.forEach((cow) => {
    const cowEnergy =
      calculateEnergyNeeds(
        cow
      )

    const cowProtein =
      calculateProteinNeeds(
        cow
      )

    const cowMinerals =
      calculateMineralNeeds(
        cow
      )

    energy.maintenance +=
      getSafeNonNegativeNumber(
        cowEnergy.maintenance
      )

    energy.production +=
      getSafeNonNegativeNumber(
        cowEnergy.production
      )

    energy.pregnancy +=
      getSafeNonNegativeNumber(
        cowEnergy.pregnancy
      )

    energy.growth +=
      getSafeNonNegativeNumber(
        cowEnergy.growth
      )

    energy.total +=
      getSafeNonNegativeNumber(
        cowEnergy.total
      )

    protein.maintenance +=
      getSafeNonNegativeNumber(
        cowProtein.maintenance
      )

    protein.production +=
      getSafeNonNegativeNumber(
        cowProtein.production
      )

    protein.pregnancy +=
      getSafeNonNegativeNumber(
        cowProtein.pregnancy
      )

    protein.growth +=
      getSafeNonNegativeNumber(
        cowProtein.growth
      )

    protein.total +=
      getSafeNonNegativeNumber(
        cowProtein.total
      )

    minerals.calcium +=
      getSafeNonNegativeNumber(
        cowMinerals.calcium
      )

    minerals.phosphorus +=
      getSafeNonNegativeNumber(
        cowMinerals.phosphorus
      )

    minerals.magnesium +=
      getSafeNonNegativeNumber(
        cowMinerals.magnesium
      )

    intakeCapacity +=
      getSafeNonNegativeNumber(
        calculateIntakeCapacity(
          cow
        )
      )
  })

  return {
    energy,
    protein,
    minerals,
    intakeCapacity,
  }
}
