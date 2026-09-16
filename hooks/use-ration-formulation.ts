"use client"

import { useEffect, useMemo, useState } from "react"
import type { Cow, FeedIngredient, ProductionGroup, RationComponent } from "@/types"
import type { AnalysisResult } from "@/components/ration-formulation/types"
import type { Ration } from "@/types"
import { toast } from "@/hooks/use-toast"
import { generateId } from "@/lib/utils"
import { normalizeFeedName, formulaTemplates } from "@/lib/formula-templates"
import { getAggregateNeeds, validateRation } from "@/lib/calculations"
import { isDryCowAnimal, isHeiferAnimal, isLactatingCowAnimal } from "@/lib/calculations"
import { calculateRation } from "@/rationCalculator"
import type { FeedValues } from "@/rationCalculator"

export interface RationFormulationHookInput {
  cows: Cow[]
  groups: ProductionGroup[]
  feedLibrary: FeedIngredient[]
  rations: Ration[]
  setRations: (rations: Ration[]) => void
  setFeedLibrary: (feedLibrary: FeedIngredient[]) => void
}

export function useRationFormulation({ cows, groups, feedLibrary, rations, setRations, setFeedLibrary }: RationFormulationHookInput) {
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

  const activeCows = useMemo(() => {
    if (selectionMode === "group" && selectedGroup) {
      return cows.filter((cow) => cow.groupId === selectedGroup.id)
    }
    if (selectionMode === "cow" && selectedCow) {
      return [selectedCow]
    }
    return []
  }, [selectionMode, selectedGroup, selectedCow, cows])

  const aggregateNeeds = useMemo(() => getAggregateNeeds(activeCows), [activeCows])
  const headCount = activeCows.length
  const safeHeadCount = Math.max(1, headCount)
  const targetIsHeifer = activeCows.length > 0 && activeCows.every(isHeiferAnimal)
  const targetIsDryCow = activeCows.length > 0 && activeCows.every(isDryCowAnimal)
  const targetIsLactating = activeCows.length > 0 && activeCows.every(isLactatingCowAnimal)
  const targetIsMixed = activeCows.length > 0 && !targetIsHeifer && !targetIsDryCow && !targetIsLactating

  useEffect(() => {
    if (!showAddIngredient) return
    const quantities: Record<string, number> = {}
    const units: Record<string, "kg" | "g"> = {}
    feedLibrary.forEach((feed) => {
      const isSmallDose = feed.type === "mineral" || feed.type === "supplement"
      units[feed.id] = isSmallDose ? "g" : "kg"
      quantities[feed.id] = isSmallDose ? 0.05 : 1
    })
    setIngredientQuantities(quantities)
    setIngredientUnits(units)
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

  const toRationCalculatorFeed = (feed: FeedIngredient): FeedValues => ({
    UF: feed.ufl,
    VE: feed.fillValue ?? 1,
    PDIE: feed.digestibleProtein,
    PDIN: feed.digestibleProtein,
    Ca_abs: feed.calcium,
    P_abs: feed.phosphorus,
  })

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

      try {
        const availableFeeds = feedLibrary.filter((feed) => feed.availability > 0)
        const autoForage = availableFeeds.find((feed) => feed.type === "forage")
        const availableConcentrates = availableFeeds.filter((feed) => feed.type === "concentrate")
        const autoEnergyConcentrate = [...availableConcentrates]
          .sort((left, right) => left.digestibleProtein - right.digestibleProtein)[0]
        const autoProteinConcentrate = [...availableConcentrates]
          .filter((feed) => feed.id !== autoEnergyConcentrate?.id)
          .sort((left, right) => right.digestibleProtein - left.digestibleProtein)[0]
        const calculationComponents = currentRation.length > 0
          ? currentRation
          : [autoForage, autoEnergyConcentrate, autoProteinConcentrate]
              .filter((feed): feed is FeedIngredient => Boolean(feed))
              .map((feed) => ({ ingredientId: feed.id, quantity: 0 }))

        const currentIngredients = calculationComponents
          .map((component) => feedLibrary.find((feed) => feed.id === component.ingredientId))
          .filter((feed): feed is FeedIngredient => Boolean(feed))
        const forage = currentIngredients.find((feed) => feed.type === "forage")
        const concentrates = currentIngredients.filter((feed) => feed.type === "concentrate")
        const energyConcentrate = [...concentrates].sort((left, right) => left.digestibleProtein - right.digestibleProtein)[0]
        const proteinConcentrate = [...concentrates].sort((left, right) => right.digestibleProtein - left.digestibleProtein)[0]

        if (!forage || !energyConcentrate || !proteinConcentrate || energyConcentrate.id === proteinConcentrate.id) {
          toast({
            title: "أضف علفًا خشنًا ومركزًا للطاقة ومركزًا بروتينيًا / Ajoutez F, C1 et C2",
            description: "يجب أن تحتوي العليقة الحالية على ثلاثة مكونات قابلة للتصنيف.",
            type: "error",
          })
          return
        }

        const calculated = calculateRation({
          requirements: {
            CI: aggregateNeeds.intakeCapacity,
            BesUF: aggregateNeeds.energy.total,
            BesPDI: aggregateNeeds.protein.total,
            BesCa_abs: aggregateNeeds.minerals.calcium,
            BesP_abs: aggregateNeeds.minerals.phosphorus,
            E: 0,
          },
          constants: { Sg: 1 },
          forage: toRationCalculatorFeed(forage),
          energyConcentrate: toRationCalculatorFeed(energyConcentrate),
          proteinConcentrate: toRationCalculatorFeed(proteinConcentrate),
        })

        const quantities = new Map([
          [forage.id, calculated.QIf],
          [energyConcentrate.id, calculated.QIc1],
          [proteinConcentrate.id, calculated.QIc2],
        ])

        const deficitCa = Math.max(0, aggregateNeeds.minerals.calcium - calculated.totalApportsCa_abs)
        const deficitP = Math.max(0, aggregateNeeds.minerals.phosphorus - calculated.totalApportsP_abs)
        const mineralFeed = feedLibrary.find((feed) => feed.type === "mineral" || feed.type === "supplement")
        let componentsToUpdate = calculationComponents

        if (mineralFeed && (deficitCa > 0 || deficitP > 0)) {
          const safeCa = mineralFeed.calcium || 1
          const safeP = mineralFeed.phosphorus || 1
          const doseCa = deficitCa / safeCa
          const doseP = deficitP / safeP
          const mineralQuantity = Math.max(doseCa, doseP)
          quantities.set(mineralFeed.id, mineralQuantity)

          if (!componentsToUpdate.some((component) => component.ingredientId === mineralFeed.id)) {
            componentsToUpdate = [
              ...componentsToUpdate,
              { ingredientId: mineralFeed.id, quantity: 0 },
            ]
          }
        }

        const updatedRation = componentsToUpdate
          .map((component) => {
            const calculatedQuantity = quantities.get(component.ingredientId)
            if (calculatedQuantity === undefined) return component
            return {
              ...component,
              quantity: Number.isFinite(calculatedQuantity) ? Math.max(0, calculatedQuantity) : 0,
            }
          })
          .filter((component) => component.quantity > 0)

        setCurrentRation(updatedRation)
        setAnalysisResult(validateRation(activeCows, updatedRation, feedLibrary) as AnalysisResult)
        toast({
          title: "✨ تم حساب العليقة / Ration calculée",
          description: `QIf: ${calculated.QIf.toFixed(2)} كغ، QIc1: ${calculated.QIc1.toFixed(2)} كغ، QIc2: ${calculated.QIc2.toFixed(2)} كغ`,
          type: "success",
        })
      } catch (error) {
        console.error("Ration calculation error:", error)
        toast({ title: "❌ خطأ في حساب العليقة / Erreur", type: "error" })
      } finally {
        setAnalyzing(false)
      }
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
