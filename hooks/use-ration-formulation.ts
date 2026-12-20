"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import type { Cow, FeedIngredient, ProductionGroup, RationComponent } from "@/types"
import type { AnalysisResult } from "@/components/ration-formulation/types"
import type { Ration } from "@/types"
import { toast } from "@/hooks/use-toast"
import { generateId } from "@/lib/utils"
import { normalizeFeedName, formulaTemplates } from "@/lib/formula-templates"
import { getAggregateNeeds, optimizeRation, validateRation } from "@/lib/calculations"
import { isDryCowAnimal, isHeiferAnimal, isLactatingCowAnimal } from "@/lib/calculations"

export interface RationFormulationHookInput {
  cows: Cow[]
  groups: ProductionGroup[]
  feedLibrary: FeedIngredient[]
  rations: Ration[]
  setRations: (
    value: Ration[] | ((previous: Ration[]) => Ration[])
  ) => unknown
  setFeedLibrary: (
    value:
      | FeedIngredient[]
      | ((previous: FeedIngredient[]) => FeedIngredient[])
  ) => unknown
}

export function useRationFormulation({ cows, groups, feedLibrary, setRations, setFeedLibrary }: RationFormulationHookInput) {
  const [selectionMode, setSelectionMode] = useState<"cow" | "group">("cow")
  const [selectedCow, setSelectedCow] = useState<Cow | null>(null)
  const [selectedGroup, setSelectedGroup] = useState<ProductionGroup | null>(null)
  const [currentRation, setCurrentRation] = useState<RationComponent[]>([])
  const [rationName, setRationName] = useState("")
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null)
  const [showAddIngredient, setShowAddIngredient] = useState(false)
  const [expandedRationId, setExpandedRationId] = useState<string | null>(null)
  const [printRationId, setPrintRationId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [ingredientQuantities, setIngredientQuantities] = useState<Record<string, number>>({})
  const [ingredientUnits, setIngredientUnits] = useState<Record<string, "kg" | "g">>({})
  const [componentUnits, setComponentUnits] = useState<Record<string, "kg" | "g">>({})
  const [generationMode, setGenerationMode] = useState<"ai" | "template">("ai")
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(formulaTemplates[0]?.id ?? "")
  const [templateTotalKg, setTemplateTotalKg] = useState<number>(formulaTemplates[0]?.totalKg ?? 1000)

  // الهدف يُشتق من البيانات الحالية بالمعرّف، فتعديل بقرة أو حذفها
  // ينعكس فورًا بدل استعمال لقطة قديمة وقت الاختيار.
  const currentSelectedCow = selectedCow
    ? cows.find((cow) => cow.id === selectedCow.id) ?? null
    : null
  const currentSelectedGroup = selectedGroup
    ? groups.find((group) => group.id === selectedGroup.id) ?? null
    : null

  const activeCows = useMemo(() => {
    if (selectionMode === "group" && currentSelectedGroup) {
      return cows.filter((cow) => cow.groupId === currentSelectedGroup.id)
    }
    if (selectionMode === "cow" && currentSelectedCow) {
      return [currentSelectedCow]
    }
    return []
  }, [selectionMode, currentSelectedGroup, currentSelectedCow, cows])

  const aggregateNeeds = useMemo(() => getAggregateNeeds(activeCows), [activeCows])
  const headCount = activeCows.length
  const safeHeadCount = Math.max(1, headCount)
  const targetIsHeifer = activeCows.length > 0 && activeCows.every(isHeiferAnimal)
  const targetIsDryCow = activeCows.length > 0 && activeCows.every(isDryCowAnimal)
  const targetIsLactating = activeCows.length > 0 && activeCows.every(isLactatingCowAnimal)
  const targetIsMixed = activeCows.length > 0 && !targetIsHeifer && !targetIsDryCow && !targetIsLactating

  useEffect(() => {
    if (!showAddIngredient) return
    // تهيئة الأعلاف الجديدة فقط؛ لا نمسح كميات أدخلها المستخدم
    // إذا تغيّرت المكتبة أثناء فتح نافذة الإضافة.
    setIngredientQuantities((previous) => {
      const quantities = { ...previous }
      feedLibrary.forEach((feed) => {
        if (quantities[feed.id] === undefined) {
          const isSmallDose = feed.type === "mineral" || feed.type === "supplement"
          quantities[feed.id] = isSmallDose ? 0.05 : 1
        }
      })
      return quantities
    })
    setIngredientUnits((previous) => {
      const units = { ...previous }
      feedLibrary.forEach((feed) => {
        if (units[feed.id] === undefined) {
          const isSmallDose = feed.type === "mineral" || feed.type === "supplement"
          units[feed.id] = isSmallDose ? "g" : "kg"
        }
      })
      return units
    })
  }, [showAddIngredient, feedLibrary])

  useEffect(() => {
    const selectedTemplate = formulaTemplates.find((template) => template.id === selectedTemplateId)
    if (selectedTemplate) setTemplateTotalKg(selectedTemplate.totalKg)
  }, [selectedTemplateId])

  const normalizedSearchQuery = searchQuery.trim().toLowerCase()
  const filteredFeeds = feedLibrary.filter((feed) => {
    if (!normalizedSearchQuery) return true
    return [feed.name, feed.nameAr, feed.nameFr].filter(Boolean).some((name) => name!.toLowerCase().includes(normalizedSearchQuery))
  })

  const activeCowsRef = useRef("")
  activeCowsRef.current = activeCows.map((cow) => cow.id).join(",")
  const generationTokenRef = useRef(0)
  const generationTimeoutRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      generationTokenRef.current += 1
      if (generationTimeoutRef.current !== null) {
        window.clearTimeout(generationTimeoutRef.current)
      }
    }
  }, [])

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

      const generationToken = ++generationTokenRef.current
      const targetCowIds = activeCows.map((cow) => cow.id).join(",")
      if (generationTimeoutRef.current !== null) {
        window.clearTimeout(generationTimeoutRef.current)
      }
      generationTimeoutRef.current = window.setTimeout(
        () => {
          // تجاهل نتيجة توليد لم يعد هدفه هو الهدف الحالي
          if (
            generationToken !== generationTokenRef.current ||
            targetCowIds !== activeCowsRef.current
          ) {
            setAnalyzing(false)
            return
          }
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

      const addedFeeds = updatedFeedLibrary.filter(
        (feed) => !feedLibrary.some((existing) => existing.id === feed.id)
      )
      setFeedLibrary((previous) => {
        const existingIds = new Set(previous.map((feed) => feed.id))
        return [
          ...previous,
          ...addedFeeds.filter((feed) => !existingIds.has(feed.id)),
        ]
      })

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

      setRations((previous) => [
        ...previous,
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

  return {
    selectionMode, setSelectionMode, selectedCow, setSelectedCow, selectedGroup, setSelectedGroup,
    currentRation, setCurrentRation, rationName, setRationName, analyzing, setAnalyzing,
    analysisResult, setAnalysisResult, showAddIngredient, setShowAddIngredient,
    expandedRationId, setExpandedRationId, printRationId, setPrintRationId,
    searchQuery, setSearchQuery, ingredientQuantities, setIngredientQuantities,
    ingredientUnits, setIngredientUnits, componentUnits, setComponentUnits,
    generationMode, setGenerationMode, selectedTemplateId, setSelectedTemplateId,
    templateTotalKg, setTemplateTotalKg, activeCows, headCount, safeHeadCount,
    targetIsHeifer, targetIsDryCow, targetIsLactating, targetIsMixed, filteredFeeds,
    cows, groups, feedLibrary, aggregateNeeds,
    handleAutoGenerate, handleApplyTemplate, handleAddIngredient, handleRemoveIngredient,
    handleUpdateQuantity, handleChangeTarget, handleSaveRation,
  }
}
