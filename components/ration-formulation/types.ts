import type { Cow, FeedIngredient, ProductionGroup, Ration, RationComponent } from "@/types"

export interface RationFormulationProps {
  rations: Ration[]

  setRations: (
    rations: Ration[]
  ) => void

  feedLibrary: FeedIngredient[]

  setFeedLibrary: (
    feedLibrary: FeedIngredient[]
  ) => void

  cows: Cow[]
  groups?: ProductionGroup[]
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
