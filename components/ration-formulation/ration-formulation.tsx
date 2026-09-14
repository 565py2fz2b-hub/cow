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
  const [
    selectionMode,
    setSelectionMode,
  ] = useState<
    "cow" | "group"
  >("cow")

  const [
    selectedCow,
    setSelectedCow,
  ] = useState<Cow | null>(
    null
  )

  const [
    selectedGroup,
    setSelectedGroup,
  ] =
    useState<ProductionGroup | null>(
      null
    )

  const [
    currentRation,
    setCurrentRation,
  ] = useState<
    RationComponent[]
  >([])

  const [
    rationName,
    setRationName,
  ] = useState("")

  const [
    analyzing,
    setAnalyzing,
  ] = useState(false)

  const [
    analysisResult,
    setAnalysisResult,
  ] =
    useState<AnalysisResult | null>(
      null
    )

  const [
    showAddIngredient,
    setShowAddIngredient,
  ] = useState(false)

  const [
    expandedRationId,
    setExpandedRationId,
  ] = useState<string | null>(
    null
  )

  const [
    printRationId,
    setPrintRationId,
  ] = useState<string | null>(
    null
  )

  const [
    searchQuery,
    setSearchQuery,
  ] = useState("")

  const [
    ingredientQuantities,
    setIngredientQuantities,
  ] = useState<
    Record<string, number>
  >({})

  const [
    ingredientUnits,
    setIngredientUnits,
  ] = useState<
    Record<
      string,
      "kg" | "g"
    >
  >({})

  const [
    componentUnits,
    setComponentUnits,
  ] = useState<
    Record<
      string,
      "kg" | "g"
    >
  >({})

  const [
    generationMode,
    setGenerationMode,
  ] = useState<
    "ai" | "template"
  >("ai")

  const [
    selectedTemplateId,
    setSelectedTemplateId,
  ] = useState<string>(
    formulaTemplates[0]?.id ??
      ""
  )

  const [
    templateTotalKg,
    setTemplateTotalKg,
  ] = useState<number>(
    formulaTemplates[0]
      ?.totalKg ?? 1000
  )

  // ========================================
  // حيوانات الهدف
  // ========================================

  const activeCows =
    useMemo(() => {
      if (
        selectionMode ===
          "group" &&
        selectedGroup
      ) {
        return cows.filter(
          (cow) =>
            cow.groupId ===
            selectedGroup.id
        )
      }

      if (
        selectionMode ===
          "cow" &&
        selectedCow
      ) {
        return [selectedCow]
      }

      return []
    }, [
      selectionMode,
      selectedGroup,
      selectedCow,
      cows,
    ])

  const headCount =
    activeCows.length

  const safeHeadCount =
    Math.max(
      1,
      headCount
    )

  const aggregateNeeds =
    useMemo(
      () =>
        getAggregateNeeds(
          activeCows
        ),
      [activeCows]
    )

  const targetIsHeifer =
    activeCows.length > 0 &&
    activeCows.every(
      isHeiferAnimal
    )

  const targetIsDryCow =
    activeCows.length > 0 &&
    activeCows.every(
      isDryCowAnimal
    )

  const targetIsLactating =
    activeCows.length > 0 &&
    activeCows.every(
      isLactatingCowAnimal
    )

  const targetIsMixed =
    activeCows.length > 0 &&
    !targetIsHeifer &&
    !targetIsDryCow &&
    !targetIsLactating

  // ========================================
  // متوسط الرأس الواحد وكثافة العليقة
  // ========================================

  const averageDryMatter =
    analysisResult
      ? analysisResult.totalDM /
        safeHeadCount
      : 0

  const averageUFL =
    analysisResult
      ? analysisResult.totalUFL /
        safeHeadCount
      : 0

  const averagePDI =
    analysisResult
      ? analysisResult.totalPDI /
        safeHeadCount
      : 0

  const averageCalcium =
    analysisResult
      ? analysisResult.totalCalcium /
        safeHeadCount
      : 0

  const averagePhosphorus =
    analysisResult
      ? analysisResult.totalPhosphorus /
        safeHeadCount
      : 0

  const averageIntakeCapacity =
    analysisResult
      ? analysisResult.intakeCapacity /
        safeHeadCount
      : 0

  const energyDensity =
    analysisResult &&
    analysisResult.totalDM > 0
      ? analysisResult.totalUFL /
        analysisResult.totalDM
      : 0

  const proteinDensity =
    analysisResult &&
    analysisResult.totalDM > 0
      ? analysisResult.totalPDI /
        analysisResult.totalDM
      : 0

  // ========================================
  // تحديث التحليل تلقائيًا
  // ========================================

  useEffect(() => {
    if (
      activeCows.length === 0 ||
      currentRation.length === 0
    ) {
      setAnalysisResult(null)
      return
    }

    const validation =
      validateRation(
        activeCows,
        currentRation,
        feedLibrary
      )

    setAnalysisResult(
      validation as AnalysisResult
    )
  }, [
    activeCows,
    currentRation,
    feedLibrary,
  ])

  // ========================================
  // تهيئة الكميات والوحدات
  // ========================================

  useEffect(() => {
    if (!showAddIngredient) {
      return
    }

    const initialQuantities:
      Record<string, number> = {}

    const initialUnits:
      Record<
        string,
        "kg" | "g"
      > = {}

    feedLibrary.forEach(
      (feed) => {
        const isSmallDose =
          feed.type === "mineral" ||
          feed.type === "supplement"

        initialUnits[feed.id] =
          isSmallDose
            ? "g"
            : "kg"

        initialQuantities[
          feed.id
        ] = isSmallDose
          ? 0.05
          : 1
      }
    )

    setIngredientQuantities(
      initialQuantities
    )

    setIngredientUnits(
      initialUnits
    )
  }, [
    showAddIngredient,
    feedLibrary,
  ])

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
  // تحديث وزن القالب
  // ========================================

  useEffect(() => {
    const selectedTemplate =
      formulaTemplates.find(
        (template) =>
          template.id ===
          selectedTemplateId
      )

    if (selectedTemplate) {
      setTemplateTotalKg(
        selectedTemplate.totalKg
      )
    }
  }, [selectedTemplateId])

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
  // طباعة الوجبة
  // ========================================

  useEffect(() => {
    if (!printRationId) {
      return
    }

    const timer =
      window.setTimeout(
        () => {
          window.print()
        },
        150
      )

    return () =>
      window.clearTimeout(
        timer
      )
  }, [printRationId])

  useEffect(() => {
    const handleAfterPrint =
      () =>
        setPrintRationId(null)

    window.addEventListener(
      "afterprint",
      handleAfterPrint
    )

    return () =>
      window.removeEventListener(
        "afterprint",
        handleAfterPrint
      )
  }, [])

  // ========================================
  // إنشاء عليقة تلقائيًا
  // ========================================

  const handleAutoGenerate =
    () => {
      if (
        activeCows.length === 0
      ) {
        toast({
          title:
            "اختر هدفًا أولًا / Sélectionnez une cible",
          type: "error",
        })

        return
      }

      if (
        feedLibrary.length === 0
      ) {
        toast({
          title:
            "مكتبة الأعلاف فارغة / Bibliothèque vide",
          type: "error",
        })

        return
      }

      if (targetIsMixed) {
        toast({
          title:
            "لا يمكن إنشاء عليقة موحدة لمجموعة مختلطة",
          description:
            "افصل العجلات والجافة والحلوب في مجموعات مستقلة أولًا",
          type: "error",
        })

        return
      }

      setAnalyzing(true)

      window.setTimeout(
        () => {
          try {
            const optimized =
              optimizeRation(
                activeCows,
                feedLibrary
              )

            if (
              optimized.length === 0
            ) {
              toast({
                title:
                  "❌ تعذر إنشاء العليقة / Échec",
                description:
                  "تحقق من توفر الأعلاف وأسعارها وقيمها الغذائية",
                type: "error",
              })

              return
            }

            setCurrentRation(
              optimized.map(
                (component) => ({
                  ...component,
                })
              )
            )

            const validation =
              validateRation(
                activeCows,
                optimized,
                feedLibrary
              )

            setAnalysisResult(
              validation as AnalysisResult
            )

            toast({
              title:
                "✨ تم إنشاء العليقة / Ration générée",

              description:
                targetIsHeifer
                  ? "عليقة مخصصة للعجلات"
                  : targetIsDryCow
                    ? "عليقة مخصصة للأبقار الجافة"
                    : "عليقة مخصصة للأبقار الحلوب",

              type: "success",
            })
          } catch (error) {
            console.error(
              "Ration generation error:",
              error
            )

            toast({
              title:
                "❌ خطأ في إنشاء العليقة / Erreur",
              type: "error",
            })
          } finally {
            setAnalyzing(false)
          }
        },
        250
      )
    }
// ========================================
  // تطبيق قالب جاهز
  // ========================================

  const handleApplyTemplate =
    () => {
      if (
        activeCows.length === 0
      ) {
        toast({
          title:
            "اختر هدفًا أولًا / Sélectionnez une cible",
          type: "error",
        })

        return
      }

      if (targetIsMixed) {
        toast({
          title:
            "لا يمكن تطبيق قالب على مجموعة مختلطة",

          description:
            "افصل العجلات والجافة والحلوب في مجموعات مستقلة",

          type: "error",
        })

        return
      }

      if (!targetIsLactating) {
        toast({
          title:
            "القوالب الجاهزة مخصصة للأبقار الحلوب",

          description:
            targetIsHeifer
              ? "استخدم الإنشاء التلقائي للعجلات"
              : "استخدم الإنشاء التلقائي للجافة",

          type: "error",
        })

        return
      }

      const selectedTemplate =
        formulaTemplates.find(
          (template) =>
            template.id ===
            selectedTemplateId
        )

      if (!selectedTemplate) {
        toast({
          title:
            "القالب غير موجود",

          type: "error",
        })

        return
      }

      const updatedFeedLibrary =
        feedLibrary.map(
          (feed) => ({
            ...feed,
          })
        )

      const newComponents:
        RationComponent[] = []

      selectedTemplate.items.forEach(
        (item) => {
          const normalizedItemName =
            normalizeFeedName(
              item.name
            )

          let feed =
            updatedFeedLibrary.find(
              (
                currentFeed
              ) =>
                normalizeFeedName(
                  currentFeed.name
                ) ===
                normalizedItemName
            )

          if (!feed) {
            feed = {
              id: generateId(),

              name: item.name,

              type: item.type,

              dryMatter:
                item.defaultDryMatter ??
                88,

              crudeProtein:
                item.defaultCrudeProtein ??
                0,

              digestibleProtein:
                item.defaultDigestibleProtein ??
                0,

              ufl:
                item.defaultUfl ??
                0,

              ufv:
                item.defaultUfv ??
                0,

              ndf:
                item.defaultNdf ??
                0,

              adf:
                item.defaultAdf ??
                0,

              calcium:
                item.defaultCalcium ??
                0,

              phosphorus:
                item.defaultPhosphorus ??
                0,

              magnesium:
                item.defaultMagnesium ??
                0,

              potassium:
                item.defaultPotassium ??
                0,

              sodium:
                item.defaultSodium ??
                0,

              fillValue:
                item.defaultFillValue ??
                1,

              price: 0,

              availability:
                templateTotalKg,
            }

            updatedFeedLibrary.push(
              feed
            )
          }

          const quantity =
            (item.percentage /
              100) *
            templateTotalKg

          newComponents.push({
            ingredientId:
              feed.id,

            quantity,
          })
        }
      )

      if (
        newComponents.length ===
        0
      ) {
        toast({
          title:
            "القالب لا يحتوي مكونات صالحة",

          type: "error",
        })

        return
      }

      setFeedLibrary(
        updatedFeedLibrary
      )

      setCurrentRation(
        newComponents
      )

      const validation =
        validateRation(
          activeCows,
          newComponents,
          updatedFeedLibrary
        )

      setAnalysisResult(
        validation as AnalysisResult
      )

      toast({
        title:
          "✅ تم تطبيق القالب",

        type: "success",
      })
    }

  // ========================================
  // إضافة مكون للعليقة
  // ========================================

  const handleAddIngredient =
    (
      ingredient: FeedIngredient,
      quantity: number
    ) => {
      const safeQuantity =
        Number.isFinite(
          quantity
        )
          ? Math.max(
              0,
              quantity
            )
          : 0

      if (
        safeQuantity <= 0
      ) {
        toast({
          title:
            "أدخل كمية أكبر من صفر",

          type: "error",
        })

        return
      }

      setCurrentRation(
        (
          previousRation
        ) => {
          const existing =
            previousRation.find(
              (
                component
              ) =>
                component.ingredientId ===
                ingredient.id
            )

          if (existing) {
            return previousRation.map(
              (
                component
              ) =>
                component.ingredientId ===
                ingredient.id
                  ? {
                      ...component,

                      quantity:
                        component.quantity +
                        safeQuantity,
                    }
                  : component
            )
          }

          return [
            ...previousRation,

            {
              ingredientId:
                ingredient.id,

              quantity:
                safeQuantity,
            },
          ]
        }
      )

      setShowAddIngredient(
        false
      )

      setSearchQuery("")

      toast({
        title:
          "✅ تمت إضافة العلف",

        description:
          ingredient.name,

        type: "success",
      })
    }
const handleRemoveIngredient =
    (
      ingredientId: string
    ) => {
      setCurrentRation(
        (
          previousRation
        ) =>
          previousRation.filter(
            (
              component
            ) =>
              component.ingredientId !==
              ingredientId
          )
      )

      setComponentUnits(
        (
          previousUnits
        ) => {
          const updatedUnits =
            {
              ...previousUnits,
            }

          delete updatedUnits[
            ingredientId
          ]

          return updatedUnits
        }
      )
    }

  // ========================================
  // تحديث كمية مكون
  // ========================================

  const handleUpdateQuantity =
    (
      ingredientId: string,
      quantity: number
    ) => {
      const safeQuantity =
        Number.isFinite(
          quantity
        )
          ? Math.max(
              0,
              quantity
            )
          : 0

      if (
        safeQuantity <= 0
      ) {
        handleRemoveIngredient(
          ingredientId
        )

        return
      }

      setCurrentRation(
        (
          previousRation
        ) =>
          previousRation.map(
            (
              component
            ) =>
              component.ingredientId ===
              ingredientId
                ? {
                    ...component,

                    quantity:
                      Math.round(
                        safeQuantity *
                          1000
                      ) / 1000,
                  }
                : component
          )
      )
    }

  // ========================================
  // تغيير الهدف
  // ========================================

  const handleChangeTarget =
    () => {
      setSelectedCow(null)

      setSelectedGroup(
        null
      )

      setCurrentRation([])

      setAnalysisResult(
        null
      )

      setRationName("")

      setComponentUnits(
        {}
      )
    }

  // ========================================
  // حفظ العليقة
  // ========================================

  const handleSaveRation =
    () => {
      if (
        activeCows.length === 0
      ) {
        toast({
          title:
            "اختر حيوانًا أو مجموعة أولًا",

          type: "error",
        })

        return
      }

      if (
        currentRation.length ===
        0
      ) {
        toast({
          title:
            "أضف مكونات إلى العليقة",

          type: "error",
        })

        return
      }

      const safeRationName =
        rationName.trim()

      if (
        !safeRationName
      ) {
        toast({
          title:
            "أدخل اسم العليقة",

          type: "error",
        })

        return
      }

      const validation =
        validateRation(
          activeCows,
          currentRation,
          feedLibrary
        )

      const now =
        new Date().toISOString()

      const targetGroup =
        selectionMode ===
        "group"
          ? selectedGroup?.name ??
            ""
          : `${selectedCow?.name} (${selectedCow?.earTag})`

      const costPerDay =
        currentRation.reduce(
          (
            totalCost,
            component
          ) => {
            const ingredient =
              feedLibrary.find(
                (
                  feed
                ) =>
                  feed.id ===
                  component.ingredientId
              )

            if (
              !ingredient
            ) {
              return totalCost
            }

            return (
              totalCost +
              ingredient.price *
                component.quantity
            )
          },
          0
        )

      const newRation: Ration =
        {
          id: generateId(),

          name:
            safeRationName,

          targetGroup,

          components:
            currentRation,

          headCount,

          totalDryMatter:
            validation.totalDM,

          totalUFL:
            validation.totalUFL,

          totalPDI:
            validation.totalPDI,

          totalNDF:
            validation.totalNDF,

          totalCalcium:
            validation.totalCalcium,

          totalPhosphorus:
            validation.totalPhosphorus,

          energyNeeds: {
            ...aggregateNeeds.energy,
          },

          proteinNeeds: {
            ...aggregateNeeds.protein,
          },

          isBalanced:
            validation.isBalanced,

          warnings: [
            ...validation.warnings,
          ],

          recommendations: [
            ...validation.recommendations,
          ],

          costPerDay,

          createdAt: now,

          updatedAt: now,
        }

      setRations([
        ...rations,
        newRation,
      ])

      toast({
        title:
          "✅ تم حفظ العليقة",

        description:
          safeRationName,

        type: "success",
      })

      setCurrentRation([])

      setAnalysisResult(
        null
      )

      setRationName("")

      setComponentUnits(
        {}
      )
    }

  // ========================================
  // فلترة الأعلاف
  // ========================================

  const normalizedSearchQuery =
    searchQuery
      .trim()
      .toLowerCase()

  const filteredFeeds =
    feedLibrary.filter(
      (feed) => {
        if (
          !normalizedSearchQuery
        ) {
          return true
        }

        const names = [
          feed.name,
          feed.nameAr,
          feed.nameFr,
        ]
          .filter(Boolean)
          .map((name) =>
            name!.toLowerCase()
          )

        return names.some(
          (name) =>
            name.includes(
              normalizedSearchQuery
            )
        )
      }
    )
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
  // مؤشرات التغذية
  // ========================================

  const calciumRatio =
    aggregateNeeds
      .minerals.calcium > 0
      ? (
          (analysisResult
            ?.totalCalcium ??
            0) /
          aggregateNeeds
            .minerals.calcium
        ) *
        100
      : 0

  const phosphorusRatio =
    aggregateNeeds
      .minerals.phosphorus > 0
      ? (
          (analysisResult
            ?.totalPhosphorus ??
            0) /
          aggregateNeeds
            .minerals.phosphorus
        ) *
        100
      : 0

  const calciumToPhosphorusRatio =
    analysisResult &&
    analysisResult
      .totalPhosphorus > 0
      ? analysisResult.totalCalcium /
        analysisResult.totalPhosphorus
      : 0

  const forageLevel =
    analysisResult
      ?.foragePercent ?? 0

  const intakeUtilization =
    analysisResult &&
    analysisResult
      .intakeCapacity > 0
      ? (
          analysisResult.totalDM /
          analysisResult.intakeCapacity
        ) *
        100
      : 0

  // ========================================
  // معلومات متوسط الرأس
  // ========================================

  const averageSummary = {
    dryMatter:
      averageDryMatter,

    ufl:
      averageUFL,

    pdi:
      averagePDI,

    calcium:
      averageCalcium,

    phosphorus:
      averagePhosphorus,

    intake:
      averageIntakeCapacity,

    density:
      energyDensity,

    proteinDensity:
      proteinDensity,
  }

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
          <RationGenerator {...{ setGenerationMode, generationMode, handleAutoGenerate, analyzing, targetIsMixed, targetIsLactating, selectedTemplateId, setSelectedTemplateId, formulaTemplates, templateTotalKg, setTemplateTotalKg, handleApplyTemplate, feedLibrary, setShowAddIngredient }} />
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
