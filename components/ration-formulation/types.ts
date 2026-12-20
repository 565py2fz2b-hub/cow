import type { Cow, FarmSettings, FeedIngredient, ProductionGroup, Ration } from "@/types"

export interface RationFormulationProps {
  rations: Ration[]

  setRations: (
    value: Ration[] | ((previous: Ration[]) => Ration[])
  ) => unknown

  feedLibrary: FeedIngredient[]

  setFeedLibrary: (
    value:
      | FeedIngredient[]
      | ((previous: FeedIngredient[]) => FeedIngredient[])
  ) => unknown

  cows: Cow[]
  groups?: ProductionGroup[]
  farmSettings?: FarmSettings
}

// ==========================================
// نتيجة تحليل العليقة
// ==========================================

export interface AnalysisResult {
  totalDM: number
  totalUFL: number
  totalPDI: number
  totalNDF: number
  totalCalcium: number
  totalPhosphorus: number
  totalMagnesium?: number
  foragePercent: number

  intakeCapacity: number
  intakeCapacityUEL?: number
  dietFillValue?: number

  energyBalance: number
  proteinBalance: number
  calciumBalance?: number
  phosphorusBalance?: number
  calciumToPhosphorus?: number
  rationCost?: number

  isBalanced: boolean
  warnings: string[]
  recommendations: string[]
}
