"use client"

import {
  useEffect,
  useMemo,
  useState,
} from "react"

import {
  AnimatePresence,
  motion,
} from "framer-motion"

import {
  Calculator,
  Plus,
  Trash2,
  Sparkles,
  AlertCircle,
  CheckCircle,
  Brain,
  Save,
  Info,
  ChevronDown,
  ChevronUp,
  Download,
} from "lucide-react"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import type { Cow, FeedIngredient, ProductionGroup, Ration, RationComponent } from "@/types"
import type { RationFormulationProps, AnalysisResult } from "./types"
import { QuantityUnitInput } from "./quantity-unit-input"
import { TargetSelector } from "./target-selector"
import { SaveRationCard } from "./save-ration-card"
import { SavedRations } from "./saved-rations"
import { IngredientDialog } from "./ingredient-dialog"
import { NutritionNeedsCard } from "./nutrition-needs-card"
import { RationGenerator } from "./ration-generator"
import { CurrentRation } from "./current-ration"
import { RationAnalysis } from "./ration-analysis"
import { RationPrintView } from "./ration-print-view"
import { useRationFormulation } from "@/hooks/use-ration-formulation"
import { useRationAnalysis } from "@/hooks/use-ration-analysis"
import { useRationPrint } from "@/hooks/use-ration-print"

import { toast } from "@/hooks/use-toast"
import { generateId } from "@/lib/utils"

import {
  getAggregateNeeds,
  isDryCowAnimal,
  isHeiferAnimal,
  isLactatingCowAnimal,
  optimizeRation,
  validateRation,
} from "@/lib/calculations"

import {
  formulaTemplates,
  normalizeFeedName,
} from "@/lib/formula-templates"

// ==========================================
// خصائص المكون
// ==========================================


// ==========================================
// إدخال كمية بكيلوغرام أو غرام
// ==========================================


// ==========================================
// وصف نوع الحيوان
// ==========================================

function getAnimalCategoryLabel(
  cow: Cow
): string {
  if (isHeiferAnimal(cow)) {
    return "عجلة / Génisse"
  }

  if (isDryCowAnimal(cow)) {
    return "بقرة جافة / Tarie"
  }

  if (
    isLactatingCowAnimal(cow)
  ) {
    return "بقرة حلوب / Vache laitière"
  }

  return "غير مصنف"
}

// ==========================================
// وصف نوع المجموعة
// ==========================================

function getGroupCategoryLabel(
  groupCows: Cow[]
): string {
  if (groupCows.length === 0) {
    return "مجموعة فارغة"
  }

  if (
    groupCows.every(
      isHeiferAnimal
    )
  ) {
    return "مجموعة عجلات / Génisses"
  }

  if (
    groupCows.every(
      isDryCowAnimal
    )
  ) {
    return "مجموعة جافة / Taries"
  }

  if (
    groupCows.every(
      isLactatingCowAnimal
    )
  ) {
    return "مجموعة حلوب / Laitières"
  }

  return "مجموعة مختلطة"
}

// ==========================================
// المكون الرئيسي
// ==========================================

export function RationFormulation({
  rations,
  setRations,
  feedLibrary,
  setFeedLibrary,
  cows,
  groups = [],
}: RationFormulationProps) {
  const rationState = useRationFormulation({ cows, groups, feedLibrary, rations, setRations, setFeedLibrary })
  const {
    selectionMode, setSelectionMode, selectedCow, setSelectedCow, selectedGroup, setSelectedGroup,
    currentRation, setCurrentRation, rationName, setRationName, analyzing, setAnalyzing,
    analysisResult, setAnalysisResult, showAddIngredient, setShowAddIngredient,
    expandedRationId, setExpandedRationId, printRationId, setPrintRationId,
    searchQuery, setSearchQuery, ingredientQuantities, setIngredientQuantities,
    ingredientUnits, setIngredientUnits, componentUnits, setComponentUnits,
    generationMode, setGenerationMode, selectedTemplateId, setSelectedTemplateId,
    templateTotalKg, setTemplateTotalKg, activeCows, headCount, safeHeadCount,
    targetIsHeifer, targetIsDryCow, targetIsLactating, targetIsMixed, filteredFeeds,
    geminiApiKey, setGeminiApiKey, isGeminiGenerating,
    handleAutoGenerate, handleGenerateWithGemini, handleApplyTemplate, handleAddIngredient, handleRemoveIngredient,
    handleUpdateQuantity, handleChangeTarget, handleSaveRation,
  } = rationState

  const {
    aggregateNeeds, averageSummary, calciumRatio, phosphorusRatio,
    calciumToPhosphorusRatio, forageLevel, intakeUtilization,
  } = useRationAnalysis({ activeCows, currentRation, feedLibrary, analysisResult, setAnalysisResult })

  // ========================================
  // وحدة عرض المكون
  // ========================================

  const getComponentUnit = (
    ingredientId: string,
    quantity: number,
    type: string
  ): "kg" | "g" => {
    const selectedUnit =
      componentUnits[
        ingredientId
      ]

    if (selectedUnit) {
      return selectedUnit
    }

    if (
      type === "mineral" ||
      type === "supplement"
    ) {
      return "g"
    }

    return quantity < 1
      ? "g"
      : "kg"
  }

  // ========================================
  // تنسيق الكميات
  // ========================================

  const formatQuantity = (
    quantityKg: number
  ): string => {
    const safeQuantity =
      Number.isFinite(quantityKg)
        ? Math.max(
            0,
            quantityKg
          )
        : 0

    if (safeQuantity < 1) {
      return `${Math.round(
        safeQuantity * 1000
      )} غ / g`
    }

    return `${safeQuantity.toFixed(
      2
    )} كغ / kg`
  }

  const getFreshWeight = (
    dryMatterQuantity: number,
    dryMatterPercent: number
  ): number => {
    if (
      !Number.isFinite(
        dryMatterPercent
      ) ||
      dryMatterPercent <= 0
    ) {
      return Math.max(
        0,
        dryMatterQuantity
      )
    }

    return (
      Math.max(
        0,
        dryMatterQuantity
      ) /
      (
        dryMatterPercent /
        100
      )
    )
  }

  const formatFreshWeight = (
    dryMatterQuantity: number,
    dryMatterPercent: number
  ): string =>
    formatQuantity(
      getFreshWeight(
        dryMatterQuantity,
        dryMatterPercent
      )
    )

  // ========================================
  // تفاصيل تركيبة الوجبة المحفوظة
  // ========================================

  const getRationFormulaRows = (
    ration: Ration
  ) => {
    return ration.components
      .map((component) => {
        const ingredient =
          feedLibrary.find(
            (feed) =>
              feed.id ===
              component.ingredientId
          )

        if (!ingredient) {
          return null
        }

        const quantity =
          Number.isFinite(
            component.quantity
          )
            ? Math.max(
                0,
                component.quantity
              )
            : 0

        const percent =
          ration.totalDryMatter > 0
            ? (
                quantity /
                ration.totalDryMatter
              ) *
              100
            : 0

        return {
          name: ingredient.name,
          type: ingredient.type,
          quantity,
          percent,

          dryMatter:
            ingredient.dryMatter,
        }
      })
      .filter(
        (
          row
        ): row is NonNullable<
          typeof row
        > => row !== null
      )
  }

  // ========================================
// ========================================
  // تسمية الهدف المختار
  // ========================================

  const selectedTargetLabel =
    selectionMode === "group"
      ? selectedGroup?.name ??
        ""
      : selectedCow
        ? `${selectedCow.name} (${selectedCow.earTag})`
        : ""

  const selectedTargetType =
    selectionMode ===
      "group"
      ? getGroupCategoryLabel(
          activeCows
        )
      : selectedCow
        ? getAnimalCategoryLabel(
            selectedCow
          )
        : ""

  // ========================================
  // بداية الواجهة
  // ========================================

  return (
<div className="space-y-6 pb-20">
      {/* عنوان الصفحة */}
      <motion.div
        initial={{
          opacity: 0,
          y: 20,
        }}
        animate={{
          opacity: 1,
          y: 0,
        }}
        className="space-y-2"
      >
        <h1 className="flex items-center gap-3 text-3xl font-bold text-gray-900">
          <Calculator className="h-8 w-8 text-blue-600" />

          تكوين الوجبات / Formulation de Rations
        </h1>

        <p className="text-gray-600">
          إنشاء وتحليل علائق العجلات والأبقار الجافة والحلوب
        </p>
      </motion.div>

      {/* اختيار الهدف */}
      <TargetSelector {...{ activeCows, selectionMode, setSelectionMode, selectedCow, setSelectedCow, selectedGroup, setSelectedGroup, cows, groups, headCount, selectedTargetLabel, selectedTargetType, handleChangeTarget, getAnimalCategoryLabel, getGroupCategoryLabel, toast }} />
      {activeCows.length > 0 && (
        <>
          {/* الاحتياجات الغذائية */}
          <NutritionNeedsCard {...{ targetIsMixed, aggregateNeeds, headCount, safeHeadCount }} />

          {/* إنشاء العليقة */}
          <RationGenerator {...{ setGenerationMode, generationMode, handleAutoGenerate, analyzing, targetIsMixed, targetIsLactating, selectedTemplateId, setSelectedTemplateId, formulaTemplates, templateTotalKg, setTemplateTotalKg, handleApplyTemplate, feedLibrary, setShowAddIngredient, geminiApiKey, setGeminiApiKey, isGeminiGenerating, handleGenerateWithGemini }} />
          {/* العليقة الحالية */}
          <CurrentRation {...{ currentRation, feedLibrary, formatFreshWeight, getComponentUnit, setComponentUnits, handleUpdateQuantity, handleRemoveIngredient }} />

          {/* نتيجة التحليل */}
          <RationAnalysis {...{ analysisResult, aggregateNeeds, headCount, averageSummary, intakeUtilization, forageLevel, calciumRatio, calciumToPhosphorusRatio }} />
{/* حفظ العليقة */}
      <SaveRationCard {...{ currentRation, rationName, setRationName, handleSaveRation, targetIsMixed }} />

          {/* الوجبات المحفوظة */}
      <SavedRations {...{ rations, expandedRationId, setExpandedRationId, setPrintRationId, setRations, feedLibrary, getRationFormulaRows, formatQuantity, formatFreshWeight, getFreshWeight }} />
          {/* نافذة إضافة علف */}
      <IngredientDialog {...{ showAddIngredient, setShowAddIngredient, searchQuery, setSearchQuery, filteredFeeds, ingredientQuantities, ingredientUnits, setIngredientQuantities, setIngredientUnits, handleAddIngredient }} />
        </>
      )}
      <RationPrintView {...{ printRationId, rations, getRationFormulaRows, getFreshWeight, formatQuantity, formatFreshWeight }} />
    </div>
  )
}
