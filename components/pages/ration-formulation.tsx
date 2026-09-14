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

import type {
  Cow,
  FeedIngredient,
  ProductionGroup,
  Ration,
  RationComponent,
} from "@/types"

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

interface RationFormulationProps {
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

interface AnalysisResult {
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

// ==========================================
// إدخال كمية بكيلوغرام أو غرام
// ==========================================

function QuantityUnitInput({
  quantityKg,
  unit,
  onUnitChange,
  onQuantityChangeKg,
}: {
  quantityKg: number
  unit: "kg" | "g"

  onUnitChange: (
    unit: "kg" | "g"
  ) => void

  onQuantityChangeKg: (
    quantityKg: number
  ) => void
}) {
  const safeQuantity =
    Number.isFinite(quantityKg)
      ? Math.max(0, quantityKg)
      : 0

  const displayValue =
    unit === "g"
      ? Math.round(
          safeQuantity * 1000
        )
      : Math.round(
          safeQuantity * 1000
        ) / 1000

  return (
    <div className="flex items-center gap-1.5">
      <Input
        type="number"
        value={displayValue}
        min="0"
        step={
          unit === "g"
            ? "10"
            : "0.1"
        }
        className="w-24 text-center"
        onChange={(event) => {
          const parsedValue =
            Number.parseFloat(
              event.target.value
            )

          const safeValue =
            Number.isFinite(
              parsedValue
            )
              ? Math.max(
                  0,
                  parsedValue
                )
              : 0

          onQuantityChangeKg(
            unit === "g"
              ? safeValue / 1000
              : safeValue
          )
        }}
      />

      <select
        value={unit}
        onChange={(event) =>
          onUnitChange(
            event.target.value as
              | "kg"
              | "g"
          )
        }
        className="rounded-md border border-gray-300 bg-white px-1.5 py-1.5 text-sm text-gray-700"
      >
        <option value="kg">
          كغ / kg
        </option>

        <option value="g">
          غ / g
        </option>
      </select>
    </div>
  )
}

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
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-3">
            <span>
              1️⃣ اختر الهدف / Sélectionner la cible
            </span>

            {activeCows.length > 0 && (
              <Badge className="bg-green-100 text-green-800">
                {selectionMode === "group"
                  ? `👥 مجموعة (${headCount} رأس)`
                  : `🐄 ${selectedCow?.name}`}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>

        <CardContent>
          {activeCows.length === 0 && (
            <div className="mb-4 flex w-fit gap-2 rounded-lg bg-gray-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setSelectionMode("cow")
                  setSelectedGroup(null)
                }}
                className={`rounded-md px-4 py-1.5 text-sm font-medium ${
                  selectionMode === "cow"
                    ? "bg-white text-blue-700 shadow"
                    : "text-gray-600"
                }`}
              >
                🐄 حيوان فردي
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectionMode("group")
                  setSelectedCow(null)
                }}
                className={`rounded-md px-4 py-1.5 text-sm font-medium ${
                  selectionMode === "group"
                    ? "bg-white text-blue-700 shadow"
                    : "text-gray-600"
                }`}
              >
                👥 مجموعة إنتاج
              </button>
            </div>
          )}

          {activeCows.length === 0 ? (
            selectionMode === "cow" ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {cows.map((cow) => (
                  <Card
                    key={cow.id}
                    className="cursor-pointer transition-colors hover:border-blue-500"
                    onClick={() =>
                      setSelectedCow(cow)
                    }
                  >
                    <CardContent className="p-4">
                      <h3 className="text-lg font-bold">
                        {cow.name}{" "}

                        <span className="text-sm font-normal text-gray-600">
                          {cow.earTag}
                        </span>
                      </h3>

                      <p className="mt-1 text-sm text-gray-600">
                        {getAnimalCategoryLabel(cow)}
                      </p>

                      {isLactatingCowAnimal(cow) && (
                        <p className="mt-1 text-sm text-blue-700">
                          {Math.max(
                            0,
                            cow.dailyMilkProduction
                          )}{" "}
                          L/j
                        </p>
                      )}
                    </CardContent>
                  </Card>
                ))}

                {cows.length === 0 && (
                  <div className="col-span-full rounded-lg border border-dashed p-8 text-center text-gray-500">
                    لا توجد حيوانات مسجلة
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {groups.map((group) => {
                  const groupCows =
                    cows.filter(
                      (cow) =>
                        cow.groupId ===
                        group.id
                    )

                  return (
                    <Card
                      key={group.id}
                      className="cursor-pointer transition-colors hover:border-blue-500"
                      style={{
                        borderTopWidth: "4px",
                        borderTopColor:
                          group.color,
                      }}
                      onClick={() => {
                        if (
                          groupCows.length ===
                          0
                        ) {
                          toast({
                            title:
                              "هذه المجموعة فارغة",
                            description:
                              "أضف حيوانات إلى المجموعة أولًا",
                            type: "error",
                          })

                          return
                        }

                        setSelectedGroup(
                          group
                        )
                      }}
                    >
                      <CardContent className="p-4">
                        <h3 className="text-lg font-bold">
                          {group.name}
                        </h3>

                        <p className="mt-1 text-sm text-gray-600">
                          {groupCows.length}{" "}
                          حيوان
                        </p>

                        <p className="mt-1 text-xs text-blue-700">
                          {getGroupCategoryLabel(
                            groupCows
                          )}
                        </p>
                      </CardContent>
                    </Card>
                  )
                })}

                {groups.length === 0 && (
                  <div className="col-span-full rounded-lg border border-dashed p-8 text-center text-gray-500">
                    لا توجد مجموعات إنتاج
                  </div>
                )}
              </div>
            )
          ) : (
            <div className="flex flex-col justify-between gap-4 rounded-lg bg-blue-50 p-4 md:flex-row md:items-center">
              <div className="space-y-2">
                <h3 className="text-lg font-bold">
                  {selectedTargetLabel}
                </h3>

                <div className="flex flex-wrap gap-2">
                  <Badge className="bg-teal-100 text-teal-800">
                    {selectedTargetType}
                  </Badge>

                  <Badge variant="outline">
                    {selectionMode ===
                    "group"
                      ? `${headCount} رأس`
                      : "احتياجات فردية"}
                  </Badge>
                </div>
              </div>

              <Button
                variant="outline"
                onClick={
                  handleChangeTarget
                }
              >
                تغيير / Changer
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {activeCows.length > 0 && (
        <>
          {/* الاحتياجات الغذائية */}
          <Card className="border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Info className="h-5 w-5 text-blue-600" />

                2️⃣ الاحتياجات الغذائية / Besoins nutritionnels
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-5">
              {targetIsMixed && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />

                    <div>
                      <p className="font-medium">
                        المجموعة تحتوي أنواع حيوانات مختلفة
                      </p>

                      <p className="mt-1">
                        افصل العجلات والأبقار الجافة والأبقار الحلوب
                        قبل إنشاء عليقة موحدة.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                <div className="rounded-lg border border-amber-200 bg-white p-3 text-center">
                  <p className="text-xs text-gray-600">
                    سعة الاستهلاك MS
                  </p>

                  <p className="text-2xl font-bold text-amber-900">
                    {aggregateNeeds.intakeCapacity.toFixed(
                      1
                    )}

                    <span className="ml-1 text-xs">
                      kg
                    </span>
                  </p>

                  {headCount > 1 && (
                    <p className="mt-1 text-xs text-amber-700">
                      {(
                        aggregateNeeds.intakeCapacity /
                        safeHeadCount
                      ).toFixed(1)}{" "}
                      kg / tête
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-blue-200 bg-white p-3 text-center">
                  <p className="text-xs text-gray-600">
                    طاقة UFL
                  </p>

                  <p className="text-2xl font-bold text-blue-900">
                    {aggregateNeeds.energy.total.toFixed(
                      1
                    )}
                  </p>

                  {headCount > 1 && (
                    <p className="mt-1 text-xs text-blue-700">
                      {(
                        aggregateNeeds.energy.total /
                        safeHeadCount
                      ).toFixed(1)}{" "}
                      UFL / tête
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-red-200 bg-white p-3 text-center">
                  <p className="text-xs text-gray-600">
                    بروتين PDI
                  </p>

                  <p className="text-2xl font-bold text-red-900">
                    {aggregateNeeds.protein.total.toFixed(
                      0
                    )}

                    <span className="ml-1 text-xs">
                      g
                    </span>
                  </p>

                  {headCount > 1 && (
                    <p className="mt-1 text-xs text-red-700">
                      {(
                        aggregateNeeds.protein.total /
                        safeHeadCount
                      ).toFixed(0)}{" "}
                      g / tête
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-cyan-200 bg-white p-3 text-center">
                  <p className="text-xs text-gray-600">
                    كالسيوم Ca
                  </p>

                  <p className="text-2xl font-bold text-cyan-900">
                    {aggregateNeeds.minerals.calcium.toFixed(
                      0
                    )}

                    <span className="ml-1 text-xs">
                      g
                    </span>
                  </p>

                  {headCount > 1 && (
                    <p className="mt-1 text-xs text-cyan-700">
                      {(
                        aggregateNeeds.minerals.calcium /
                        safeHeadCount
                      ).toFixed(1)}{" "}
                      g / tête
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-2">
                <div className="rounded-lg border bg-white p-3">
                  <p className="mb-2 font-medium text-blue-900">
                    تفاصيل الطاقة
                  </p>

                  <div className="space-y-1 text-gray-700">
                    <p>
                      الصيانة:{" "}
                      {aggregateNeeds.energy.maintenance.toFixed(
                        1
                      )}{" "}
                      UFL
                    </p>

                    <p>
                      الإنتاج:{" "}
                      {aggregateNeeds.energy.production.toFixed(
                        1
                      )}{" "}
                      UFL
                    </p>

                    <p>
                      الحمل:{" "}
                      {aggregateNeeds.energy.pregnancy.toFixed(
                        1
                      )}{" "}
                      UFL
                    </p>

                    <p>
                      النمو:{" "}
                      {aggregateNeeds.energy.growth.toFixed(
                        1
                      )}{" "}
                      UFL
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border bg-white p-3">
                  <p className="mb-2 font-medium text-red-900">
                    تفاصيل البروتين
                  </p>

                  <div className="space-y-1 text-gray-700">
                    <p>
                      الصيانة:{" "}
                      {aggregateNeeds.protein.maintenance.toFixed(
                        0
                      )}{" "}
                      g PDI
                    </p>

                    <p>
                      الإنتاج:{" "}
                      {aggregateNeeds.protein.production.toFixed(
                        0
                      )}{" "}
                      g PDI
                    </p>

                    <p>
                      الحمل:{" "}
                      {aggregateNeeds.protein.pregnancy.toFixed(
                        0
                      )}{" "}
                      g PDI
                    </p>

                    <p>
                      النمو:{" "}
                      {aggregateNeeds.protein.growth.toFixed(
                        0
                      )}{" "}
                      g PDI
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* إنشاء العليقة */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="border-purple-200 bg-gradient-to-r from-purple-50 to-indigo-50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Brain className="h-5 w-5 text-purple-600" />

                  إنشاء تلقائي / Génération
                </CardTitle>
              </CardHeader>

              <CardContent>
                <div className="mb-4 flex gap-2 rounded-lg border border-purple-200 bg-white/60 p-1">
                  <button
                    type="button"
                    onClick={() =>
                      setGenerationMode(
                        "ai"
                      )
                    }
                    className={`flex-1 rounded-md py-1.5 text-sm font-medium ${
                      generationMode ===
                      "ai"
                        ? "bg-purple-600 text-white"
                        : "text-purple-700 hover:bg-purple-100"
                    }`}
                  >
                    🤖 إنشاء ذكي
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setGenerationMode(
                        "template"
                      )
                    }
                    className={`flex-1 rounded-md py-1.5 text-sm font-medium ${
                      generationMode ===
                      "template"
                        ? "bg-purple-600 text-white"
                        : "text-purple-700 hover:bg-purple-100"
                    }`}
                  >
                    📋 قالب جاهز
                  </button>
                </div>

                {generationMode ===
                "ai" ? (
                  <Button
                    onClick={
                      handleAutoGenerate
                    }
                    disabled={
                      analyzing ||
                      targetIsMixed
                    }
                    className="w-full bg-gradient-to-r from-purple-500 to-indigo-600"
                  >
                    <Sparkles className="mr-2 h-4 w-4" />

                    {analyzing
                      ? "جاري الإنشاء..."
                      : "إنشاء تلقائي / Générer"}
                  </Button>
                ) : (
                  <div className="space-y-3">
                    {!targetIsLactating && (
                      <div className="rounded-md border border-orange-200 bg-orange-50 p-2 text-xs text-orange-800">
                        القوالب الجاهزة مخصصة للأبقار الحلوب فقط.
                        استخدم الإنشاء التلقائي للعجلات أو الأبقار
                        الجافة.
                      </div>
                    )}

                    <select
                      value={
                        selectedTemplateId
                      }
                      onChange={(event) =>
                        setSelectedTemplateId(
                          event.target.value
                        )
                      }
                      disabled={
                        !targetIsLactating
                      }
                      className="w-full rounded-md border bg-white px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {formulaTemplates.map(
                        (template) => (
                          <option
                            key={
                              template.id
                            }
                            value={
                              template.id
                            }
                          >
                            {template.code} -{" "}
                            {template.nameAr}
                          </option>
                        )
                      )}
                    </select>

                    <div className="flex items-center gap-2">
                      <label className="text-sm">
                        الكمية الإجمالية:
                      </label>

                      <Input
                        type="number"
                        value={
                          templateTotalKg
                        }
                        min="0"
                        step="1"
                        disabled={
                          !targetIsLactating
                        }
                        onChange={(event) => {
                          const value =
                            Number.parseFloat(
                              event.target.value
                            )

                          setTemplateTotalKg(
                            Number.isFinite(
                              value
                            )
                              ? Math.max(
                                  0,
                                  value
                                )
                              : 0
                          )
                        }}
                        className="w-28 text-center"
                      />

                      <span className="text-sm">
                        كغ
                      </span>
                    </div>

                    <Button
                      onClick={
                        handleApplyTemplate
                      }
                      disabled={
                        !targetIsLactating ||
                        templateTotalKg <= 0
                      }
                      className="w-full bg-gradient-to-r from-purple-500 to-indigo-600"
                    >
                      <Sparkles className="mr-2 h-4 w-4" />

                      تطبيق القالب
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-green-200 bg-gradient-to-r from-green-50 to-emerald-50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="h-5 w-5 text-green-600" />

                  إضافة يدوية
                </CardTitle>
              </CardHeader>

              <CardContent>
                <p className="mb-4 text-sm text-gray-600">
                  اختر الأعلاف والكميات يدويًا، ثم راقب نتيجة
                  التحليل والتوازن.
                </p>

                <Button
                  onClick={() =>
                    setShowAddIngredient(
                      true
                    )
                  }
                  variant="outline"
                  className="w-full border-green-300"
                  disabled={
                    feedLibrary.length ===
                    0
                  }
                >
                  <Plus className="mr-2 h-4 w-4" />

                  إضافة علف
                </Button>
              </CardContent>
            </Card>
          </div>
{/* العليقة الحالية */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-3">
                <span>
                  3️⃣ العليقة الحالية / Ration actuelle
                </span>

                {currentRation.length > 0 && (
                  <Badge variant="outline">
                    {currentRation.length} مكونات
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>

            <CardContent>
              {currentRation.length === 0 ? (
                <div className="py-12 text-center text-gray-500">
                  <Calculator className="mx-auto mb-4 h-16 w-16 text-gray-300" />

                  <p>
                    لا توجد مكونات في العليقة
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence>
                    {currentRation.map(
                      (component) => {
                        const ingredient =
                          feedLibrary.find(
                            (feed) =>
                              feed.id ===
                              component.ingredientId
                          )

                        if (!ingredient) {
                          return null
                        }

                        return (
                          <motion.div
                            key={
                              component.ingredientId
                            }
                            initial={{
                              opacity: 0,
                              x: -20,
                            }}
                            animate={{
                              opacity: 1,
                              x: 0,
                            }}
                            exit={{
                              opacity: 0,
                              x: 20,
                            }}
                            className="flex flex-col gap-4 rounded-lg bg-gray-50 p-4 md:flex-row md:items-center"
                          >
                            <div className="flex-1">
                              <h4 className="font-medium">
                                {ingredient.name}
                              </h4>

                              <p className="mt-1 text-xs text-gray-600">
                                المادة الجافة:{" "}
                                {Number.isFinite(
                                  ingredient.dryMatter
                                )
                                  ? ingredient.dryMatter.toFixed(
                                      1
                                    )
                                  : "0"}{" "}
                                %
                              </p>

                              <p className="mt-1 text-xs text-blue-700">
                                ⚖️ الوزن الطازج:{" "}
                                {formatFreshWeight(
                                  component.quantity,
                                  ingredient.dryMatter
                                )}
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              <QuantityUnitInput
                                quantityKg={
                                  component.quantity
                                }
                                unit={getComponentUnit(
                                  component.ingredientId,
                                  component.quantity,
                                  ingredient.type
                                )}
                                onUnitChange={(
                                  unit
                                ) =>
                                  setComponentUnits(
                                    (
                                      previousUnits
                                    ) => ({
                                      ...previousUnits,

                                      [component.ingredientId]:
                                        unit,
                                    })
                                  )
                                }
                                onQuantityChangeKg={(
                                  quantityKg
                                ) =>
                                  handleUpdateQuantity(
                                    component.ingredientId,
                                    quantityKg
                                  )
                                }
                              />

                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  handleRemoveIngredient(
                                    component.ingredientId
                                  )
                                }
                                title="حذف المكون"
                              >
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </Button>
                            </div>
                          </motion.div>
                        )
                      }
                    )}
                  </AnimatePresence>
                </div>
              )}
            </CardContent>
          </Card>

          {/* نتيجة التحليل */}
          {analysisResult && (
            <Card
              className={
                analysisResult.isBalanced
                  ? "border-green-300"
                  : "border-orange-300"
              }
            >
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {analysisResult.isBalanced ? (
                    <>
                      <CheckCircle className="h-5 w-5 text-green-600" />

                      عليقة متوازنة
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-5 w-5 text-orange-600" />

                      العليقة تحتاج إلى تحسين
                    </>
                  )}
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* الإجماليات */}
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  <div className="rounded bg-blue-50 p-3 text-center">
                    <p className="text-xs text-gray-600">
                      المادة الجافة MS
                    </p>

                    <p className="text-xl font-bold">
                      {analysisResult.totalDM.toFixed(
                        1
                      )}
                    </p>

                    <p className="text-xs text-gray-600">
                      السعة:{" "}
                      {analysisResult.intakeCapacity.toFixed(
                        1
                      )}
                    </p>
                  </div>

                  <div className="rounded bg-green-50 p-3 text-center">
                    <p className="text-xs text-gray-600">
                      الطاقة UFL
                    </p>

                    <p className="text-xl font-bold">
                      {analysisResult.totalUFL.toFixed(
                        1
                      )}
                    </p>

                    <p className="text-xs text-gray-600">
                      الاحتياج:{" "}
                      {aggregateNeeds.energy.total.toFixed(
                        1
                      )}
                    </p>
                  </div>

                  <div className="rounded bg-purple-50 p-3 text-center">
                    <p className="text-xs text-gray-600">
                      البروتين PDI
                    </p>

                    <p className="text-xl font-bold">
                      {analysisResult.totalPDI.toFixed(
                        0
                      )}
                    </p>

                    <p className="text-xs text-gray-600">
                      الاحتياج:{" "}
                      {aggregateNeeds.protein.total.toFixed(
                        0
                      )}
                    </p>
                  </div>

                  <div className="rounded bg-yellow-50 p-3 text-center">
                    <p className="text-xs text-gray-600">
                      الألياف NDF
                    </p>

                    <p className="text-xl font-bold">
                      {analysisResult.totalNDF.toFixed(
                        1
                      )}
                      %
                    </p>

                    <p className="text-xs text-gray-600">
                      أعلاف خشنة:{" "}
                      {analysisResult.foragePercent.toFixed(
                        1
                      )}
                      %
                    </p>
                  </div>
                </div>

                {/* مؤشرات التوازن */}
                <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
                  <div className="rounded-lg border p-3">
                    <p className="text-gray-600">
                      توازن الطاقة
                    </p>

                    <p
                      className={`text-lg font-bold ${
                        analysisResult.energyBalance <
                        -5
                          ? "text-red-600"
                          : analysisResult.energyBalance >
                              10
                            ? "text-orange-600"
                            : "text-green-600"
                      }`}
                    >
                      {analysisResult.energyBalance.toFixed(
                        1
                      )}
                      %
                    </p>
                  </div>

                  <div className="rounded-lg border p-3">
                    <p className="text-gray-600">
                      توازن البروتين
                    </p>

                    <p
                      className={`text-lg font-bold ${
                        analysisResult.proteinBalance <
                        -5
                          ? "text-red-600"
                          : analysisResult.proteinBalance >
                              15
                            ? "text-orange-600"
                            : "text-green-600"
                      }`}
                    >
                      {analysisResult.proteinBalance.toFixed(
                        1
                      )}
                      %
                    </p>
                  </div>

                  <div className="rounded-lg border p-3">
                    <p className="text-gray-600">
                      قيمة الإشغال
                    </p>

                    <p className="text-lg font-bold">
                      {(
                        analysisResult.dietFillValue ??
                        0
                      ).toFixed(2)}
                    </p>
                  </div>
                </div>

                {/* متوسط الرأس الواحد */}
                <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4">
                  <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div>
                      <h4 className="font-bold text-cyan-950">
                        📊 متوسط الرأس الواحد
                      </h4>

                      <p className="text-xs text-cyan-800">
                        Moyenne par tête
                      </p>
                    </div>

                    <Badge className="w-fit bg-cyan-100 text-cyan-900 hover:bg-cyan-100">
                      {headCount}{" "}
                      {headCount > 1
                        ? "رؤوس"
                        : "رأس"}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
                    <div className="rounded-lg border border-cyan-100 bg-white p-3 text-center">
                      <p className="text-xs text-gray-600">
                        MS / tête
                      </p>

                      <p className="mt-1 text-lg font-bold text-cyan-950">
                        {averageSummary.dryMatter.toFixed(
                          2
                        )}
                      </p>

                      <p className="text-xs text-gray-500">
                        kg MS
                      </p>
                    </div>

                    <div className="rounded-lg border border-green-100 bg-white p-3 text-center">
                      <p className="text-xs text-gray-600">
                        UFL / tête
                      </p>

                      <p className="mt-1 text-lg font-bold text-green-700">
                        {averageSummary.ufl.toFixed(
                          2
                        )}
                      </p>

                      <p className="text-xs text-gray-500">
                        UFL
                      </p>
                    </div>

                    <div className="rounded-lg border border-purple-100 bg-white p-3 text-center">
                      <p className="text-xs text-gray-600">
                        PDI / tête
                      </p>

                      <p className="mt-1 text-lg font-bold text-purple-700">
                        {averageSummary.pdi.toFixed(
                          0
                        )}
                      </p>

                      <p className="text-xs text-gray-500">
                        g PDI
                      </p>
                    </div>

                    <div className="rounded-lg border border-orange-100 bg-white p-3 text-center">
                      <p className="text-xs text-gray-600">
                        سعة الاستهلاك / tête
                      </p>

                      <p className="mt-1 text-lg font-bold text-orange-700">
                        {averageSummary.intake.toFixed(
                          2
                        )}
                      </p>

                      <p className="text-xs text-gray-500">
                        kg MS
                      </p>
                    </div>

                    <div className="rounded-lg border border-blue-100 bg-white p-3 text-center">
                      <p className="text-xs text-gray-600">
                        Ca / tête
                      </p>

                      <p className="mt-1 text-lg font-bold text-blue-700">
                        {averageSummary.calcium.toFixed(
                          1
                        )}
                      </p>

                      <p className="text-xs text-gray-500">
                        g
                      </p>
                    </div>

                    <div className="rounded-lg border border-indigo-100 bg-white p-3 text-center">
                      <p className="text-xs text-gray-600">
                        P / tête
                      </p>

                      <p className="mt-1 text-lg font-bold text-indigo-700">
                        {averageSummary.phosphorus.toFixed(
                          1
                        )}
                      </p>

                      <p className="text-xs text-gray-500">
                        g
                      </p>
                    </div>
                  </div>

                  {/* كثافة العليقة */}
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
                      <p className="text-xs text-blue-700">
                        الكثافة الطاقية
                      </p>

                      <p className="mt-1 text-2xl font-bold text-blue-950">
                        {averageSummary.density.toFixed(
                          2
                        )}
                      </p>

                      <p className="text-sm text-blue-800">
                        UFL/kg MS
                      </p>
                    </div>

                    <div className="rounded-lg border border-purple-200 bg-purple-50 p-4">
                      <p className="text-xs text-purple-700">
                        الكثافة البروتينية
                      </p>

                      <p className="mt-1 text-2xl font-bold text-purple-950">
                        {averageSummary.proteinDensity.toFixed(
                          0
                        )}
                      </p>

                      <p className="text-sm text-purple-800">
                        g PDI/kg MS
                      </p>
                    </div>
                  </div>

                  {/* مؤشرات إضافية */}
                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
                    <div className="rounded-lg bg-white p-3">
                      <p className="text-xs text-gray-500">
                        استغلال السعة
                      </p>

                      <p className="font-bold text-gray-900">
                        {intakeUtilization.toFixed(
                          1
                        )}
                        %
                      </p>
                    </div>

                    <div className="rounded-lg bg-white p-3">
                      <p className="text-xs text-gray-500">
                        أعلاف خشنة
                      </p>

                      <p className="font-bold text-gray-900">
                        {forageLevel.toFixed(
                          1
                        )}
                        %
                      </p>
                    </div>

                    <div className="rounded-lg bg-white p-3">
                      <p className="text-xs text-gray-500">
                        تغطية Ca
                      </p>

                      <p className="font-bold text-gray-900">
                        {calciumRatio.toFixed(
                          1
                        )}
                        %
                      </p>
                    </div>

                    <div className="rounded-lg bg-white p-3">
                      <p className="text-xs text-gray-500">
                        Ca:P
                      </p>

                      <p className="font-bold text-gray-900">
                        {calciumToPhosphorusRatio.toFixed(
                          2
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                {/* التنبيهات */}
                {analysisResult.warnings.length >
                  0 && (
                  <div className="space-y-2">
                    <p className="font-medium text-orange-900">
                      التنبيهات
                    </p>

                    {analysisResult.warnings.map(
                      (
                        warning,
                        index
                      ) => (
                        <p
                          key={`warning-${index}`}
                          className="rounded bg-orange-50 p-2 text-sm text-orange-800"
                        >
                          {warning}
                        </p>
                      )
                    )}
                  </div>
                )}

                {/* التوصيات */}
                {analysisResult.recommendations.length >
                  0 && (
                  <div className="space-y-2">
                    <p className="font-medium text-blue-900">
                      التوصيات
                    </p>

                    {analysisResult.recommendations.map(
                      (
                        recommendation,
                        index
                      ) => (
                        <p
                          key={`recommendation-${index}`}
                          className="rounded bg-blue-50 p-2 text-sm text-blue-800"
                        >
                          {recommendation}
                        </p>
                      )
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
{/* حفظ العليقة */}
          {currentRation.length > 0 && (
            <Card className="border-green-200 bg-green-50">
              <CardContent className="flex flex-col gap-4 p-4 md:flex-row">
                <Input
                  value={rationName}
                  onChange={(event) =>
                    setRationName(
                      event.target.value
                    )
                  }
                  placeholder="اسم العليقة / Nom de la ration"
                  className="flex-1 bg-white"
                />

                <Button
                  onClick={
                    handleSaveRation
                  }
                  disabled={
                    !rationName.trim() ||
                    targetIsMixed
                  }
                  className="bg-green-600 hover:bg-green-700"
                >
                  <Save className="mr-2 h-4 w-4" />

                  حفظ العليقة
                </Button>
              </CardContent>
            </Card>
          )}

          {/* الوجبات المحفوظة */}
          {rations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-3">
                  <span>
                    الوجبات المحفوظة / Rations sauvegardées
                  </span>

                  <Badge variant="outline">
                    {rations.length} وجبة
                  </Badge>
                </CardTitle>
              </CardHeader>

              <CardContent>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {rations.map(
                    (ration) => {
                      const isExpanded =
                        expandedRationId ===
                        ration.id

                      const formulaRows =
                        getRationFormulaRows(
                          ration
                        )

                      const savedHeadCount =
                        Number.isFinite(
                          ration.headCount
                        ) &&
                        (
                          ration.headCount ??
                          0
                        ) > 1
                          ? (ration.headCount as number)
                          : 1

                      const savedEnergyDensity =
                        ration.totalDryMatter >
                        0
                          ? ration.totalUFL /
                            ration.totalDryMatter
                          : 0

                      const savedProteinDensity =
                        ration.totalDryMatter >
                        0
                          ? ration.totalPDI /
                            ration.totalDryMatter
                          : 0

                      return (
                        <motion.div
                          key={
                            ration.id
                          }
                          initial={{
                            opacity: 0,
                            scale: 0.97,
                          }}
                          animate={{
                            opacity: 1,
                            scale: 1,
                          }}
                        >
                          <Card
                            className={
                              ration.isBalanced
                                ? "border-green-300"
                                : "border-orange-300"
                            }
                          >
                            <CardContent className="p-4">
                              <div className="mb-3 flex items-start justify-between gap-3">
                                <div>
                                  <h4 className="font-bold">
                                    {
                                      ration.name
                                    }
                                  </h4>

                                  <p className="text-sm text-gray-600">
                                    {
                                      ration.targetGroup
                                    }
                                  </p>
                                </div>

                                {ration.isBalanced ? (
                                  <Badge className="bg-green-100 text-green-800">
                                    <CheckCircle className="mr-1 h-3 w-3" />

                                    متوازنة
                                  </Badge>
                                ) : (
                                  <Badge className="bg-orange-100 text-orange-800">
                                    <AlertCircle className="mr-1 h-3 w-3" />

                                    تحتاج تحسين
                                  </Badge>
                                )}
                              </div>

                              {/* إجماليات الوجبة المحفوظة */}
                              <div className="grid grid-cols-3 gap-2 text-xs">
                                <div>
                                  <span className="text-gray-600">
                                    MS{" "}
                                    {savedHeadCount >
                                    1
                                      ? "إجمالي"
                                      : ""}
                                    :
                                  </span>

                                  <p className="font-medium">
                                    {ration.totalDryMatter.toFixed(
                                      1
                                    )}{" "}
                                    kg
                                  </p>
                                </div>

                                <div>
                                  <span className="text-gray-600">
                                    UFL:
                                  </span>

                                  <p className="font-medium">
                                    {ration.totalUFL.toFixed(
                                      1
                                    )}
                                  </p>
                                </div>

                                <div>
                                  <span className="text-gray-600">
                                    Coût/يوم:
                                  </span>

                                  <p className="font-medium">
                                    {ration.costPerDay.toFixed(
                                      2
                                    )}
                                    €
                                  </p>
                                </div>
                              </div>

                              {/* متوسط الرأس للوجبة المحفوظة */}
                              <div className="mt-3 rounded-lg border border-cyan-200 bg-cyan-50 p-3">
                                <div className="mb-2 flex items-center justify-between gap-2">
                                  <p className="text-xs font-semibold text-cyan-900">
                                    📊 متوسط الرأس الواحد
                                  </p>

                                  <span className="text-xs text-cyan-700">
                                    Moyenne par tête
                                  </span>
                                </div>

                                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                                  <div className="rounded bg-white p-2">
                                    <span className="text-gray-600">
                                      MS/رأس:
                                    </span>

                                    <p className="font-medium text-cyan-900">
                                      {(
                                        ration.totalDryMatter /
                                        savedHeadCount
                                      ).toFixed(
                                        2
                                      )}{" "}
                                      kg
                                    </p>
                                  </div>

                                  <div className="rounded bg-white p-2">
                                    <span className="text-gray-600">
                                      UFL/رأس:
                                    </span>

                                    <p className="font-medium text-green-800">
                                      {(
                                        ration.totalUFL /
                                        savedHeadCount
                                      ).toFixed(
                                        2
                                      )}
                                    </p>
                                  </div>

                                  <div className="rounded bg-white p-2">
                                    <span className="text-gray-600">
                                      PDI/رأس:
                                    </span>

                                    <p className="font-medium text-purple-800">
                                      {(
                                        ration.totalPDI /
                                        savedHeadCount
                                      ).toFixed(
                                        0
                                      )}{" "}
                                      g
                                    </p>
                                  </div>

                                  <div className="rounded bg-white p-2">
                                    <span className="text-gray-600">
                                      Ca/رأس:
                                    </span>

                                    <p className="font-medium text-blue-800">
                                      {(
                                        ration.totalCalcium /
                                        savedHeadCount
                                      ).toFixed(
                                        1
                                      )}{" "}
                                      g
                                    </p>
                                  </div>

                                  <div className="rounded bg-white p-2">
                                    <span className="text-gray-600">
                                      P/رأس:
                                    </span>

                                    <p className="font-medium text-indigo-800">
                                      {(
                                        ration.totalPhosphorus /
                                        savedHeadCount
                                      ).toFixed(
                                        1
                                      )}{" "}
                                      g
                                    </p>
                                  </div>

                                  <div className="rounded bg-white p-2">
                                    <span className="text-gray-600">
                                      تكلفة/رأس:
                                    </span>

                                    <p className="font-medium text-emerald-800">
                                      {(
                                        ration.costPerDay /
                                        savedHeadCount
                                      ).toFixed(
                                        2
                                      )}
                                      €
                                    </p>
                                  </div>
                                </div>

                                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                                  <div className="rounded border border-blue-100 bg-blue-50 p-2">
                                    <span className="text-blue-700">
                                      كثافة الطاقة:
                                    </span>

                                    <p className="font-bold text-blue-950">
                                      {savedEnergyDensity.toFixed(
                                        2
                                      )}{" "}
                                      UFL/kg MS
                                    </p>
                                  </div>

                                  <div className="rounded border border-purple-100 bg-purple-50 p-2">
                                    <span className="text-purple-700">
                                      كثافة البروتين:
                                    </span>

                                    <p className="font-bold text-purple-950">
                                      {savedProteinDensity.toFixed(
                                        0
                                      )}{" "}
                                      g PDI/kg MS
                                    </p>
                                  </div>
                                </div>
                              </div>

                              {/* أزرار الوجبة المحفوظة */}
                              <div className="mt-3 flex gap-2 border-t pt-3">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="flex-1 text-xs"
                                  onClick={() =>
                                    setExpandedRationId(
                                      isExpanded
                                        ? null
                                        : ration.id
                                    )
                                  }
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="mr-1 h-3.5 w-3.5" />
                                  ) : (
                                    <ChevronDown className="mr-1 h-3.5 w-3.5" />
                                  )}

                                  التركيبة / Formule
                                </Button>

                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="flex-1 text-xs"
                                  onClick={() =>
                                    setPrintRationId(
                                      ration.id
                                    )
                                  }
                                >
                                  <Download className="mr-1 h-3.5 w-3.5" />

                                  تحميل PDF
                                </Button>

                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    setRations(
                                      rations.filter(
                                        (
                                          savedRation
                                        ) =>
                                          savedRation.id !==
                                          ration.id
                                      )
                                    )
                                  }
                                  title="حذف الوجبة"
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                                </Button>
                              </div>

                              {/* تركيبة الوجبة المحفوظة */}
                              <AnimatePresence>
                                {isExpanded && (
                                  <motion.div
                                    initial={{
                                      opacity: 0,
                                      height: 0,
                                    }}
                                    animate={{
                                      opacity: 1,
                                      height:
                                        "auto",
                                    }}
                                    exit={{
                                      opacity: 0,
                                      height: 0,
                                    }}
                                    className="overflow-hidden"
                                  >
                                    <div className="mt-2 overflow-x-auto border-t pt-2">
                                      <table className="w-full min-w-[480px] text-xs">
                                        <thead>
                                          <tr className="border-b text-gray-500">
                                            <th className="py-1 text-right font-medium">
                                              المكوّن
                                            </th>

                                            <th className="py-1 text-left font-medium">
                                              MS
                                            </th>

                                            <th className="py-1 text-left font-medium">
                                              طازج/as-fed
                                            </th>

                                            {savedHeadCount >
                                              1 && (
                                              <th className="py-1 text-left font-medium">
                                                MS/رأس
                                              </th>
                                            )}

                                            <th className="py-1 text-left font-medium">
                                              %
                                            </th>
                                          </tr>
                                        </thead>

                                        <tbody>
                                          {formulaRows.map(
                                            (
                                              row,
                                              index
                                            ) => (
                                              <tr
                                                key={`${ration.id}-${index}`}
                                                className="border-b border-gray-100 last:border-0"
                                              >
                                                <td className="py-1 text-gray-800">
                                                  {
                                                    row.name
                                                  }
                                                </td>

                                                <td className="py-1 text-left text-gray-600">
                                                  {formatQuantity(
                                                    row.quantity
                                                  )}
                                                </td>

                                                <td className="py-1 text-left text-blue-700">
                                                  {formatFreshWeight(
                                                    row.quantity,
                                                    row.dryMatter
                                                  )}
                                                </td>

                                                {savedHeadCount >
                                                  1 && (
                                                  <td className="py-1 text-left text-cyan-700">
                                                    {formatQuantity(
                                                      row.quantity /
                                                        savedHeadCount
                                                    )}
                                                  </td>
                                                )}

                                                <td className="py-1 text-left text-gray-600">
                                                  {row.percent.toFixed(
                                                    1
                                                  )}
                                                  %
                                                </td>
                                              </tr>
                                            )
                                          )}
                                        </tbody>
                                      </table>
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </CardContent>
                          </Card>
                        </motion.div>
                      )
                    }
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* نافذة إضافة علف */}
          <Dialog
            open={
              showAddIngredient
            }
            onOpenChange={
              setShowAddIngredient
            }
          >
            <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  إضافة علف / Ajouter un aliment
                </DialogTitle>

                <DialogDescription>
                  أدخل كمية المادة الجافة الإجمالية للهدف المحدد
                </DialogDescription>
              </DialogHeader>

              <Input
                value={searchQuery}
                onChange={(event) =>
                  setSearchQuery(
                    event.target.value
                  )
                }
                placeholder="ابحث عن علف..."
              />

              <div className="max-h-96 space-y-2 overflow-y-auto">
                {filteredFeeds.map(
                  (feed) => (
                    <div
                      key={feed.id}
                      className="flex flex-col justify-between gap-3 rounded-lg border p-3 md:flex-row md:items-center"
                    >
                      <div>
                        <p className="font-medium">
                          {feed.name}
                        </p>

                        <p className="text-xs text-gray-500">
                          {feed.type} • UFL{" "}

                          {Number.isFinite(
                            feed.ufl
                          )
                            ? feed.ufl.toFixed(
                                2
                              )
                            : "0.00"}{" "}

                          • PDI{" "}

                          {Number.isFinite(
                            feed.digestibleProtein
                          )
                            ? feed.digestibleProtein.toFixed(
                                0
                              )
                            : "0"}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <QuantityUnitInput
                          quantityKg={
                            ingredientQuantities[
                              feed.id
                            ] ?? 1
                          }
                          unit={
                            ingredientUnits[
                              feed.id
                            ] ?? "kg"
                          }
                          onUnitChange={(
                            unit
                          ) =>
                            setIngredientUnits(
                              (
                                previousUnits
                              ) => ({
                                ...previousUnits,

                                [feed.id]:
                                  unit,
                              })
                            )
                          }
                          onQuantityChangeKg={(
                            quantityKg
                          ) =>
                            setIngredientQuantities(
                              (
                                previousQuantities
                              ) => ({
                                ...previousQuantities,

                                [feed.id]:
                                  quantityKg,
                              })
                            )
                          }
                        />

                        <Button
                          size="sm"
                          onClick={() =>
                            handleAddIngredient(
                              feed,
                              ingredientQuantities[
                                feed.id
                              ] ?? 1
                            )
                          }
                          disabled={
                            (
                              ingredientQuantities[
                                feed.id
                              ] ?? 1
                            ) <= 0
                          }
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )
                )}

                {filteredFeeds.length ===
                  0 && (
                  <div className="rounded-lg border border-dashed p-8 text-center text-gray-500">
                    لا توجد أعلاف مطابقة للبحث
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
{/* منطقة الطباعة وتصدير PDF */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }

          #ration-print-area,
          #ration-print-area * {
            visibility: visible;
          }

          #ration-print-area {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            padding: 24px;
          }
        }

        @media screen {
          #ration-print-area {
            display: none;
          }
        }
      `}</style>

      {printRationId &&
        (() => {
          const printRation =
            rations.find(
              (ration) =>
                ration.id ===
                printRationId
            )

          if (!printRation) {
            return null
          }

          const rows =
            getRationFormulaRows(
              printRation
            )

          const headCountForPrint =
            Number.isFinite(
              printRation.headCount
            ) &&
            (
              printRation.headCount ??
              0
            ) > 0
              ? (printRation.headCount as number)
              : 1

          const dryMatterPerHead =
            printRation.totalDryMatter /
            headCountForPrint

          const uflPerHead =
            printRation.totalUFL /
            headCountForPrint

          const pdiPerHead =
            printRation.totalPDI /
            headCountForPrint

          const calciumPerHead =
            printRation.totalCalcium /
            headCountForPrint

          const phosphorusPerHead =
            printRation.totalPhosphorus /
            headCountForPrint

          const costPerHead =
            printRation.costPerDay /
            headCountForPrint

          const printedEnergyDensity =
            printRation.totalDryMatter >
            0
              ? printRation.totalUFL /
                printRation.totalDryMatter
              : 0

          const printedProteinDensity =
            printRation.totalDryMatter >
            0
              ? printRation.totalPDI /
                printRation.totalDryMatter
              : 0

          const totalFreshWeight =
            rows.reduce(
              (
                total,
                row
              ) =>
                total +
                getFreshWeight(
                  row.quantity,
                  row.dryMatter
                ),
              0
            )

          return (
            <div
              id="ration-print-area"
              dir="rtl"
            >
              <h1
                style={{
                  fontSize: "22px",
                  fontWeight:
                    "bold",
                  marginBottom:
                    "4px",
                }}
              >
                {printRation.name}
              </h1>

              <p
                style={{
                  fontSize: "14px",
                  color: "#555",
                  marginBottom:
                    "16px",
                }}
              >
                {printRation.targetGroup}
                {" • "}
                {new Date(
                  printRation.createdAt
                ).toLocaleDateString(
                  "fr-FR"
                )}
                {" • "}
                {headCountForPrint}{" "}
                {headCountForPrint >
                1
                  ? "رؤوس"
                  : "رأس"}
              </p>

              <h2
                style={{
                  fontSize: "16px",
                  fontWeight:
                    "bold",
                  marginBottom:
                    "8px",
                }}
              >
                التركيبة / Formule
                {headCountForPrint >
                1
                  ? " (إجمالي المجموعة)"
                  : ""}
              </h2>

              <table
                style={{
                  width: "100%",
                  borderCollapse:
                    "collapse",
                  marginBottom:
                    "20px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      borderBottom:
                        "2px solid #333",
                    }}
                  >
                    <th
                      style={{
                        textAlign:
                          "right",
                        padding:
                          "6px 4px",
                      }}
                    >
                      المكوّن
                    </th>

                    <th
                      style={{
                        textAlign:
                          "left",
                        padding:
                          "6px 4px",
                      }}
                    >
                      MS إجمالي
                    </th>

                    <th
                      style={{
                        textAlign:
                          "left",
                        padding:
                          "6px 4px",
                      }}
                    >
                      طازج / as-fed
                    </th>

                    <th
                      style={{
                        textAlign:
                          "left",
                        padding:
                          "6px 4px",
                      }}
                    >
                      MS / رأس
                    </th>

                    <th
                      style={{
                        textAlign:
                          "left",
                        padding:
                          "6px 4px",
                      }}
                    >
                      %
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {rows.map(
                    (
                      row,
                      index
                    ) => (
                      <tr
                        key={`${printRation.id}-${index}`}
                        style={{
                          borderBottom:
                            "1px solid #ddd",
                        }}
                      >
                        <td
                          style={{
                            padding:
                              "6px 4px",
                          }}
                        >
                          {row.name}
                        </td>

                        <td
                          style={{
                            padding:
                              "6px 4px",
                            textAlign:
                              "left",
                          }}
                        >
                          {formatQuantity(
                            row.quantity
                          )}
                        </td>

                        <td
                          style={{
                            padding:
                              "6px 4px",
                            textAlign:
                              "left",
                          }}
                        >
                          {formatFreshWeight(
                            row.quantity,
                            row.dryMatter
                          )}
                        </td>

                        <td
                          style={{
                            padding:
                              "6px 4px",
                            textAlign:
                              "left",
                          }}
                        >
                          {formatQuantity(
                            row.quantity /
                              headCountForPrint
                          )}
                        </td>

                        <td
                          style={{
                            padding:
                              "6px 4px",
                            textAlign:
                              "left",
                          }}
                        >
                          {row.percent.toFixed(
                            1
                          )}
                          %
                        </td>
                      </tr>
                    )
                  )}

                  <tr
                    style={{
                      borderTop:
                        "2px solid #333",
                      fontWeight:
                        "bold",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      الإجمالي
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {formatQuantity(
                        printRation.totalDryMatter
                      )}
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {formatQuantity(
                        totalFreshWeight
                      )}
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {formatQuantity(
                        dryMatterPerHead
                      )}
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      100%
                    </td>
                  </tr>
                </tbody>
              </table>

              <h2
                style={{
                  fontSize: "16px",
                  fontWeight:
                    "bold",
                  marginBottom:
                    "8px",
                }}
              >
                القيم الغذائية الإجمالية /
                Valeurs totales
              </h2>

              <table
                style={{
                  width: "100%",
                  borderCollapse:
                    "collapse",
                  marginBottom:
                    "20px",
                }}
              >
                <tbody>
                  <tr
                    style={{
                      borderBottom:
                        "1px solid #ddd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      المادة الجافة / MS
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {printRation.totalDryMatter.toFixed(
                        1
                      )}{" "}
                      kg
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #ddd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      الطاقة / UFL
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {printRation.totalUFL.toFixed(
                        1
                      )}
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #ddd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      البروتين / PDI
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {printRation.totalPDI.toFixed(
                        0
                      )}{" "}
                      g
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #ddd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      الألياف / NDF
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {printRation.totalNDF.toFixed(
                        1
                      )}
                      %
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #ddd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      الكالسيوم / Ca
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {printRation.totalCalcium.toFixed(
                        1
                      )}{" "}
                      g
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #ddd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      الفوسفور / P
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {printRation.totalPhosphorus.toFixed(
                        1
                      )}{" "}
                      g
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #ddd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      التكلفة اليومية
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {printRation.costPerDay.toFixed(
                        2
                      )}{" "}
                      €
                    </td>
                  </tr>
                </tbody>
              </table>

              <h2
                style={{
                  fontSize: "16px",
                  fontWeight:
                    "bold",
                  marginBottom:
                    "8px",
                }}
              >
                متوسط الرأس الواحد /
                Moyenne par tête
              </h2>

              <table
                style={{
                  width: "100%",
                  borderCollapse:
                    "collapse",
                  marginBottom:
                    "20px",
                  background:
                    "#ecfeff",
                  border:
                    "1px solid #a5f3fc",
                }}
              >
                <tbody>
                  <tr
                    style={{
                      borderBottom:
                        "1px solid #bae6fd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      MS / tête
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {dryMatterPerHead.toFixed(
                        2
                      )}{" "}
                      kg MS
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #bae6fd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      UFL / tête
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {uflPerHead.toFixed(
                        2
                      )}{" "}
                      UFL
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #bae6fd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      PDI / tête
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {pdiPerHead.toFixed(
                        0
                      )}{" "}
                      g PDI
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #bae6fd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      Ca / tête
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {calciumPerHead.toFixed(
                        1
                      )}{" "}
                      g
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #bae6fd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      P / tête
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {phosphorusPerHead.toFixed(
                        1
                      )}{" "}
                      g
                    </td>
                  </tr>

                  <tr>
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      تكلفة / رأس
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {costPerHead.toFixed(
                        2
                      )}{" "}
                      €
                    </td>
                  </tr>
                </tbody>
              </table>

              <h2
                style={{
                  fontSize: "16px",
                  fontWeight:
                    "bold",
                  marginBottom:
                    "8px",
                }}
              >
                كثافة العليقة /
                Densité nutritionnelle
              </h2>

              <table
                style={{
                  width: "100%",
                  borderCollapse:
                    "collapse",
                  marginBottom:
                    "20px",
                  background:
                    "#eff6ff",
                  border:
                    "1px solid #bfdbfe",
                }}
              >
                <tbody>
                  <tr
                    style={{
                      borderBottom:
                        "1px solid #bfdbfe",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      الكثافة الطاقية
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {printedEnergyDensity.toFixed(
                        2
                      )}{" "}
                      UFL/kg MS
                    </td>
                  </tr>

                  <tr>
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      الكثافة البروتينية
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {printedProteinDensity.toFixed(
                        0
                      )}{" "}
                      g PDI/kg MS
                    </td>
                  </tr>
                </tbody>
              </table>

              {printRation.warnings.length >
                0 && (
                <>
                  <h2
                    style={{
                      fontSize:
                        "16px",
                      fontWeight:
                        "bold",
                      marginBottom:
                        "8px",
                    }}
                  >
                    تحذيرات /
                    Avertissements
                  </h2>

                  <ul
                    style={{
                      marginBottom:
                        "20px",
                      paddingRight:
                        "18px",
                    }}
                  >
                    {printRation.warnings.map(
                      (
                        warning,
                        index
                      ) => (
                        <li
                          key={`print-warning-${index}`}
                          style={{
                            marginBottom:
                              "4px",
                            fontSize:
                              "13px",
                          }}
                        >
                          {warning}
                        </li>
                      )
                    )}
                  </ul>
                </>
              )}

              {printRation.recommendations.length >
                0 && (
                <>
                  <h2
                    style={{
                      fontSize:
                        "16px",
                      fontWeight:
                        "bold",
                      marginBottom:
                        "8px",
                    }}
                  >
                    توصيات /
                    Recommandations
                  </h2>

                  <ul
                    style={{
                      paddingRight:
                        "18px",
                    }}
                  >
                    {printRation.recommendations.map(
                      (
                        recommendation,
                        index
                      ) => (
                        <li
                          key={`print-recommendation-${index}`}
                          style={{
                            marginBottom:
                              "4px",
                            fontSize:
                              "13px",
                          }}
                        >
                          {recommendation}
                        </li>
                      )
                    )}
                  </ul>
                </>
              )}
            </div>
          )
        })()}
    </div>
  )
}
