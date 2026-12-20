import type { NutritionNeeds } from "@/types"
import type { AllotmentAnalysis } from "./group-allotment"

export type { AllotmentAnalysis }

export interface RationValidationResult {
  totalDM: number
  totalUFL: number
  totalPDI: number
  totalNDF: number
  totalCalcium: number
  totalPhosphorus: number
  totalMagnesium: number
  foragePercent: number
  energyDensity: number
  proteinDensity: number
  energyNeeds: NutritionNeeds
  proteinNeeds: NutritionNeeds
  mineralNeeds: {
    calcium: number
    phosphorus: number
    magnesium: number
  }
  intakeCapacity: number
  intakeCapacityUEL: number
  dietFillValue: number
  energyBalance: number
  proteinBalance: number
  calciumBalance: number
  phosphorusBalance: number
  magnesiumBalance: number
  calciumToPhosphorus: number
  headCount: number
  averagePerHead: {
    dryMatter: number
    energy: number
    protein: number
    calcium: number
    phosphorus: number
    magnesium: number
    intakeCapacity: number
    rationCost: number
  }
  allotmentAnalysis: AllotmentAnalysis
  targetContainsOnlyCloseUpAnimals: boolean
  rationCost: number
  isBalanced: boolean
  warnings: string[]
  recommendations: string[]
}
