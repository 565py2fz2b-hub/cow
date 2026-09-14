"use client"

import { useEffect, useMemo } from "react"
import type { FeedIngredient, Ration } from "@/types"

export function useRationPrint({ printRationId, setPrintRationId, rations, feedLibrary, getRationFormulaRows, getFreshWeight }: {
  printRationId: string | null
  setPrintRationId: (id: string | null) => void
  rations: Ration[]
  feedLibrary: FeedIngredient[]
  getRationFormulaRows: (ration: Ration) => Array<{ name: string; type: string; quantity: number; percent: number; dryMatter: number }>
  getFreshWeight: (dryMatterQuantity: number, dryMatterPercent: number) => number
}) {
  useEffect(() => {
    if (!printRationId) return
    const timer = window.setTimeout(() => window.print(), 150)
    return () => window.clearTimeout(timer)
  }, [printRationId])

  useEffect(() => {
    const handleAfterPrint = () => setPrintRationId(null)
    window.addEventListener("afterprint", handleAfterPrint)
    return () => window.removeEventListener("afterprint", handleAfterPrint)
  }, [setPrintRationId])

  const printRation = useMemo(() => {
    if (!printRationId) return null
    return rations.find((ration) => ration.id === printRationId) ?? null
  }, [printRationId, rations])

  const rows = useMemo(() => printRation ? getRationFormulaRows(printRation) : [], [printRation, getRationFormulaRows])
  const totalFreshWeight = useMemo(() => rows.reduce((total, row) => total + getFreshWeight(row.quantity, row.dryMatter), 0), [rows, getFreshWeight])

  return { printRation, rows, totalFreshWeight, feedLibrary }
}
