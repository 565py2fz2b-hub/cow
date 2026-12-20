"use client"

import { useEffect, useMemo } from "react"
import type { Cow, FeedIngredient, RationComponent } from "@/types"
import type { AnalysisResult } from "@/components/ration-formulation/types"
import { getAggregateNeeds, validateRation } from "@/lib/calculations"

export function useRationAnalysis({ activeCows, currentRation, feedLibrary, analysisResult, setAnalysisResult }: {
  activeCows: Cow[]
  currentRation: RationComponent[]
  feedLibrary: FeedIngredient[]
  analysisResult: AnalysisResult | null
  setAnalysisResult: (result: AnalysisResult | null) => void
}) {
  const aggregateNeeds = useMemo(() => getAggregateNeeds(activeCows), [activeCows])

  useEffect(() => {
    if (activeCows.length === 0 || currentRation.length === 0) {
      setAnalysisResult(null)
      return
    }
    const validation = validateRation(activeCows, currentRation, feedLibrary)
    setAnalysisResult(validation as AnalysisResult)
  }, [activeCows, currentRation, feedLibrary, setAnalysisResult])

  const safeHeadCount = Math.max(1, activeCows.length)
  const averageDryMatter = analysisResult ? analysisResult.totalDM / safeHeadCount : 0
  const averageUFL = analysisResult ? analysisResult.totalUFL / safeHeadCount : 0
  const averagePDI = analysisResult ? analysisResult.totalPDI / safeHeadCount : 0
  const averageCalcium = analysisResult ? analysisResult.totalCalcium / safeHeadCount : 0
  const averagePhosphorus = analysisResult ? analysisResult.totalPhosphorus / safeHeadCount : 0
  const averageMagnesium = analysisResult ? (analysisResult.totalMagnesium ?? 0) / safeHeadCount : 0
  const averageIntakeCapacity = analysisResult ? analysisResult.intakeCapacity / safeHeadCount : 0
  const energyDensity = analysisResult && analysisResult.totalDM > 0 ? analysisResult.totalUFL / analysisResult.totalDM : 0
  const proteinDensity = analysisResult && analysisResult.totalDM > 0 ? analysisResult.totalPDI / analysisResult.totalDM : 0
  const calciumRatio = aggregateNeeds.minerals.calcium > 0 ? ((analysisResult?.totalCalcium ?? 0) / aggregateNeeds.minerals.calcium) * 100 : 0
  const phosphorusRatio = aggregateNeeds.minerals.phosphorus > 0 ? ((analysisResult?.totalPhosphorus ?? 0) / aggregateNeeds.minerals.phosphorus) * 100 : 0
  const magnesiumRatio = aggregateNeeds.minerals.magnesium > 0 ? ((analysisResult?.totalMagnesium ?? 0) / aggregateNeeds.minerals.magnesium) * 100 : 0
  const calciumToPhosphorusRatio = analysisResult && analysisResult.totalPhosphorus > 0 ? analysisResult.totalCalcium / analysisResult.totalPhosphorus : 0
  const forageLevel = analysisResult?.foragePercent ?? 0
  const intakeUtilization = analysisResult && analysisResult.intakeCapacity > 0 ? (analysisResult.totalDM / analysisResult.intakeCapacity) * 100 : 0
  const averageSummary = { dryMatter: averageDryMatter, ufl: averageUFL, pdi: averagePDI, calcium: averageCalcium, phosphorus: averagePhosphorus, magnesium: averageMagnesium, intake: averageIntakeCapacity, density: energyDensity, proteinDensity }

  return { aggregateNeeds, averageSummary, calciumRatio, phosphorusRatio, magnesiumRatio, calciumToPhosphorusRatio, forageLevel, intakeUtilization }
}
