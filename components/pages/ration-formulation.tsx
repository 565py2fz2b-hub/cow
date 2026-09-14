"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { 
  Calculator, Plus, Trash2, Sparkles, AlertCircle, CheckCircle, 
  TrendingUp, DollarSign, Zap, Target, Brain, Download, Save, Search,
  Info, Beef, Droplet, Activity, Users, ChevronDown, ChevronUp
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import type { Ration, FeedIngredient, Cow, RationComponent, ProductionGroup } from "@/types"
import { toast } from "@/hooks/use-toast"
import { generateId } from "@/lib/utils"
import { validateRation, calculateEnergyNeeds, calculateProteinNeeds, calculateIntakeCapacity, calculateMineralNeeds } from "@/lib/calculations"
import { optimizeRationAI, calculatePreciseNeeds, analyzeNutritionalGaps } from "@/lib/advanced-calculations"
import { formulaTemplates, normalizeFeedName } from "@/lib/formula-templates"

interface RationFormulationProps {
  rations: Ration[]
  setRations: (rations: Ration[]) => void
  feedLibrary: FeedIngredient[]
  setFeedLibrary: (feedLibrary: FeedIngredient[]) => void
  cows: Cow[]
  groups?: ProductionGroup[]
}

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
  isBalanced: boolean
  warnings: string[]
  recommendations: string[]
  energyNeeds: {
    maintenance: number
    production: number
    pregnancy: number
    growth: number
    total: number
  }
  proteinNeeds: {
    maintenance: number
    production: number
    pregnancy: number
    growth: number
    total: number
  }
  mineralNeeds: {
    calcium: number
    phosphorus: number
    magnesium: number
  }
}

// حقل إدخال كمية مع اختيار الوحدة (كغ / غرام)
// القيمة المخزّنة داخلياً دائماً بالكيلوغرام؛ نعرضها ونحوّلها حسب الوحدة المختارة
function QuantityUnitInput({
  quantityKg,
  unit,
  onUnitChange,
  onQuantityChangeKg,
}: {
  quantityKg: number
  unit: "kg" | "g"
  onUnitChange: (unit: "kg" | "g") => void
  onQuantityChangeKg: (kg: number) => void
}) {
  const displayValue = unit === "g" ? Math.round(quantityKg * 1000) : quantityKg

  return (
    <div className="flex items-center gap-1.5">
      <Input
        type="number"
        value={displayValue}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
          const raw = parseFloat(e.target.value) || 0
          onQuantityChangeKg(unit === "g" ? raw / 1000 : raw)
        }}
        className="w-20 text-center"
        step={unit === "g" ? "10" : "0.1"}
        min="0"
      />
      <select
        value={unit}
        onChange={(e) => onUnitChange(e.target.value as "kg" | "g")}
        className="text-sm border border-gray-300 rounded-md px-1.5 py-1.5 bg-white text-gray-700"
      >
        <option value="kg">كغ / kg</option>
        <option value="g">غ / g</option>
      </select>
    </div>
  )
}

export function RationFormulation({ rations, setRations, feedLibrary, setFeedLibrary, cows, groups = [] }: RationFormulationProps) {
  const [selectionMode, setSelectionMode] = useState<"cow" | "group">("cow")
  const [selectedCow, setSelectedCow] = useState<Cow | null>(null)
  const [groupHeadCount, setGroupHeadCount] = useState<number>(1)
  const [printRationId, setPrintRationId] = useState<string | null>(null)
  const [expandedRationId, setExpandedRationId] = useState<string | null>(null)
  const [currentRation, setCurrentRation] = useState<RationComponent[]>([])
  const [rationName, setRationName] = useState("")
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null)
  const [showAddIngredient, setShowAddIngredient] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [ingredientQuantities, setIngredientQuantities] = useState<Record<string, number>>({})
  const [ingredientUnits, setIngredientUnits] = useState<Record<string, "kg" | "g">>({})
  const [componentUnits, setComponentUnits] = useState<Record<string, "kg" | "g">>({})
  const [generationMode, setGenerationMode] = useState<"ai" | "template">("ai")
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(formulaTemplates[0]?.id || "")
  const [templateTotalKg, setTemplateTotalKg] = useState<number>(formulaTemplates[0]?.totalKg || 1000)

  // تحليل العليقة الحالية
  useEffect(() => {
    if (selectedCow && currentRation.length > 0) {
      const result = validateRation(selectedCow, currentRation, feedLibrary, groupHeadCount)
      setAnalysisResult(result as AnalysisResult)
    } else {
      setAnalysisResult(null)
    }
  }, [selectedCow, currentRation, feedLibrary, groupHeadCount])

  // Initialize quantities when dialog opens
  // الأعلاف المعدنية والمكملات (CMV) تُضاف عادةً بالغرام وليس بالكيلوغرام
  useEffect(() => {
    if (showAddIngredient) {
      const initialQuantities: Record<string, number> = {}
      const initialUnits: Record<string, "kg" | "g"> = {}
      feedLibrary.forEach(feed => {
        const isSmallDose = feed.type === "mineral" || feed.type === "supplement"
        initialUnits[feed.id] = isSmallDose ? "g" : "kg"
        initialQuantities[feed.id] = isSmallDose ? 0.05 : 1 // 0.05 كغ = 50 غ
      })
      setIngredientQuantities(initialQuantities)
      setIngredientUnits(initialUnits)
    }
  }, [showAddIngredient, feedLibrary])

  // وحدة عرض/تعديل الكمية لمكون موجود في العليقة الحالية
  const getComponentUnit = (ingredientId: string, quantity: number, type: string): "kg" | "g" => {
    if (componentUnits[ingredientId]) return componentUnits[ingredientId]
    if (type === "mineral" || type === "supplement") return "g"
    return quantity < 1 ? "g" : "kg"
  }

  // تحديث الكمية الإجمالية الافتراضية عند تغيير القالب المختار
  useEffect(() => {
    const template = formulaTemplates.find(t => t.id === selectedTemplateId)
    if (template) {
      setTemplateTotalKg(template.totalKg)
    }
  }, [selectedTemplateId])

  // إنشاء عليقة تلقائياً بالذكاء الاصطناعي
  const handleAutoGenerate = () => {
    if (!selectedCow) {
      toast({
        title: "اختر بقرة أولاً / Sélectionnez une vache",
        type: "error",
      })
      return
    }

    if (feedLibrary.length === 0) {
      toast({
        title: "مكتبة الأعلاف فارغة / Bibliothèque vide",
        description: "أضف أعلاف أولاً / Ajoutez des aliments d'abord",
        type: "error",
      })
      return
    }

    setAnalyzing(true)
    
    setTimeout(() => {
      try {
        const optimized = optimizeRationAI(selectedCow, feedLibrary)
        
        if (optimized.length === 0) {
          toast({
            title: "❌ فشل الإنشاء / Échec",
            description: "لا توجد أعلاف متوفرة كافية",
            type: "error",
          })
          setAnalyzing(false)
          return
        }
        
        setCurrentRation(optimized)
        setAnalyzing(false)
        
        toast({
          title: "✨ تم إنشاء العليقة بنجاح / Ration générée",
          description: "تم تحسين العليقة حسب احتياجات البقرة",
          type: "success",
        })
      } catch (error) {
        console.error("Error generating ration:", error)
        toast({
          title: "❌ خطأ في الإنشاء / Erreur",
          description: "حدث خطأ أثناء إنشاء العليقة",
          type: "error",
        })
        setAnalyzing(false)
      }
    }, 1500)
  }

  // تطبيق قالب جاهز (فورمولة محددة مسبقاً) على العليقة الحالية
  const handleApplyTemplate = () => {
    const template = formulaTemplates.find(t => t.id === selectedTemplateId)
    if (!template) return

    if (!templateTotalKg || templateTotalKg <= 0) {
      toast({
        title: "أدخل كمية صحيحة / Quantité invalide",
        type: "error",
      })
      return
    }

    const updatedFeedLibrary = [...feedLibrary]
    const newComponents: RationComponent[] = []
    const itemNotes: string[] = []
    let createdCount = 0

    template.items.forEach(item => {
      const normalizedItemName = normalizeFeedName(item.name)
      let feed = updatedFeedLibrary.find(f =>
        normalizeFeedName(f.name) === normalizedItemName ||
        (f.nameFr && normalizeFeedName(f.nameFr) === normalizedItemName) ||
        (f.nameAr && normalizeFeedName(f.nameAr) === normalizedItemName)
      )

      if (!feed) {
        feed = {
          id: generateId(),
          name: item.name,
          type: item.type,
          dryMatter: item.defaultDryMatter ?? 88,
          crudeProtein: item.defaultCrudeProtein ?? 0,
          digestibleProtein: item.defaultDigestibleProtein ?? 0,
          ufl: item.defaultUfl ?? 0,
          ufv: item.defaultUfv ?? 0,
          ndf: item.defaultNdf ?? 0,
          adf: item.defaultAdf ?? 0,
          calcium: item.defaultCalcium ?? 0,
          phosphorus: item.defaultPhosphorus ?? 0,
          magnesium: item.defaultMagnesium ?? 0,
          potassium: item.defaultPotassium ?? 0,
          sodium: item.defaultSodium ?? 0,
          fillValue: item.defaultFillValue ?? (item.type === "forage" ? 1.0 : item.type === "concentrate" ? 0.85 : 0.05),
          price: 0,
          availability: 0,
        }
        updatedFeedLibrary.push(feed)
        createdCount++
        if (item.note) {
          itemNotes.push(`${item.name}: ${item.note}`)
        }
      }

      const quantityKg = (item.percentage / 100) * templateTotalKg
      newComponents.push({ ingredientId: feed.id, quantity: quantityKg })
    })

    if (createdCount > 0) {
      setFeedLibrary(updatedFeedLibrary)
    }

    setCurrentRation(newComponents)

    toast({
      title: "✅ تم تطبيق القالب / Formule appliquée",
      description:
        createdCount > 0
          ? `${template.nameAr} (${templateTotalKg} كغ) — تمت إضافة ${createdCount} أعلاف جديدة بقيم غذائية تقريبية من جداول INRA`
          : `${template.nameAr} — ${templateTotalKg} كغ موزعة على ${template.items.length} مكونات`,
      type: createdCount > 0 ? "info" : "success",
    })

    // تنبيه منفصل بالأعلاف اللي قيمها تقريبية أو تحتاج مراجعة يدوية (منتجات تجارية أو مصادر غير موحدة)
    if (itemNotes.length > 0) {
      toast({
        title: "⚠️ راجع هذي القيم يدوياً / À vérifier",
        description: itemNotes.join(" — "),
        type: "info",
      })
    }
  }

  // تنسيق الكمية للعرض: غرام إذا كانت أقل من 1 كغ (مناسب لـ CMV والمعادن)
  const formatQuantity = (kg: number): string => {
    if (kg < 1) return `${Math.round(kg * 1000)} غ / g`
    return `${kg.toFixed(2)} كغ / kg`
  }

  // تحويل الكمية من مادة جافة (MS) إلى الوزن الطازج (as-fed) - هذا اللي فعلياً يوزنه المزارع بالخلاط
  // مثال: 8 كغ MS من سيلاج ذرة (32% مادة جافة) = 8 ÷ 0.32 = 25 كغ طازج
  const getFreshWeight = (quantityMS: number, dryMatterPercent: number): number => {
    if (!dryMatterPercent || dryMatterPercent <= 0) return quantityMS
    return quantityMS / (dryMatterPercent / 100)
  }

  const formatFreshWeight = (quantityMS: number, dryMatterPercent: number): string => {
    return formatQuantity(getFreshWeight(quantityMS, dryMatterPercent))
  }

  // استخراج تفاصيل تركيبة (formule) وجبة محفوظة - كل مكوّن مع كميته ونسبته من الإجمالي
  const getRationFormulaRows = (ration: Ration) => {
    return ration.components
      .map((comp) => {
        const ing = feedLibrary.find((f) => f.id === comp.ingredientId)
        if (!ing) return null
        const percent = ration.totalDryMatter > 0 ? (comp.quantity / ration.totalDryMatter) * 100 : 0
        return { name: ing.name, type: ing.type, quantity: comp.quantity, percent, dryMatter: ing.dryMatter }
      })
      .filter((row): row is NonNullable<typeof row> => row !== null)
  }

  // تشغيل طباعة/تصدير PDF لوجبة محفوظة معينة (يستخدم نافذة الطباعة المدمجة بالمتصفح - تدعم العربي بدون مشاكل خطوط)
  useEffect(() => {
    if (printRationId) {
      const timer = setTimeout(() => window.print(), 150)
      return () => clearTimeout(timer)
    }
  }, [printRationId])

  useEffect(() => {
    const handleAfterPrint = () => setPrintRationId(null)
    window.addEventListener("afterprint", handleAfterPrint)
    return () => window.removeEventListener("afterprint", handleAfterPrint)
  }, [])

  // تحويل مجموعة إنتاج إلى "بقرة افتراضية" تمثّل متوسط المجموعة
  // بهذي الطريقة نقدر نستخدم كل دوال حساب الاحتياجات الموجودة (INRA) بدون أي تكرار للمنطق
  const isGroupSelection = (cow: Cow | null): boolean => !!cow?.id.startsWith("group-")

  const groupToVirtualCow = (group: ProductionGroup, allCows: Cow[]): Cow => {
    const groupCows = allCows.filter((c) => c.groupId === group.id)
    const avg = (fn: (c: Cow) => number, fallback: number) =>
      groupCows.length > 0 ? groupCows.reduce((sum, c) => sum + fn(c), 0) / groupCows.length : fallback

    const isDry = group.isDryGroup ?? false
    const fallbackMilk = isDry
      ? 0
      : group.maxMilkProduction >= 999
      ? group.minMilkProduction + 5
      : (group.minMilkProduction + group.maxMilkProduction) / 2

    return {
      id: `group-${group.id}`,
      name: group.name,
      earTag: `${groupCows.length} ${groupCows.length === 1 ? "بقرة" : "أبقار"}`,
      breed: "مجموعة إنتاج / Groupe",
      birthDate: "",
      weight: Math.round(avg((c) => c.weight, 650)),
      lactationNumber: Math.round(avg((c) => c.lactationNumber, 2)),
      daysInMilk: Math.round(avg((c) => c.daysInMilk, isDry ? 250 : 120)),
      dailyMilkProduction: Math.round(avg((c) => c.dailyMilkProduction, fallbackMilk) * 10) / 10,
      milkFat: avg((c) => c.milkFat, 4.0),
      milkProtein: avg((c) => c.milkProtein, 3.2),
      bodyConditionScore: Math.round(avg((c) => c.bodyConditionScore, 3.0) * 4) / 4,
      pregnancyStatus: isDry ? "dry" : "open",
      isHeifer: false,
    }
  }

  // إضافة مكون يدوياً (quantity دائماً بالكيلوغرام - التحويل من غرام يتم قبل الاستدعاء)
  const handleAddIngredient = (ingredient: FeedIngredient, quantity: number) => {
    const existing = currentRation.find(c => c.ingredientId === ingredient.id)
    if (existing) {
      setCurrentRation(
        currentRation.map(c =>
          c.ingredientId === ingredient.id
            ? { ...c, quantity: c.quantity + quantity }
            : c
        )
      )
      toast({
        title: "✅ تمت الإضافة / Ajouté",
        description: `${ingredient.name} - زيادة الكمية إلى ${formatQuantity(existing.quantity + quantity)}`,
        type: "success",
      })
    } else {
      setCurrentRation([...currentRation, { ingredientId: ingredient.id, quantity }])
      toast({
        title: "✅ تمت الإضافة / Ajouté",
        description: `${ingredient.name} - ${formatQuantity(quantity)}`,
        type: "success",
      })
    }
    setShowAddIngredient(false)
    setSearchQuery("")
  }

  // حذف مكون
  const handleRemoveIngredient = (ingredientId: string) => {
    setCurrentRation(currentRation.filter(c => c.ingredientId !== ingredientId))
  }

  // تعديل كمية
  const handleUpdateQuantity = (ingredientId: string, quantity: number) => {
    if (quantity <= 0) {
      handleRemoveIngredient(ingredientId)
    } else {
      setCurrentRation(
        currentRation.map(c =>
          c.ingredientId === ingredientId ? { ...c, quantity } : c
        )
      )
    }
  }

  // حفظ العليقة
  const handleSaveRation = () => {
    if (!selectedCow) {
      toast({
        title: "اختر بقرة أولاً / Sélectionnez une vache",
        type: "error",
      })
      return
    }

    if (currentRation.length === 0) {
      toast({
        title: "أضف مكونات / Ajoutez des ingrédients",
        type: "error",
      })
      return
    }

    if (!rationName.trim()) {
      toast({
        title: "أدخل اسم العليقة / Entrez un nom",
        type: "error",
      })
      return
    }

    const validation = validateRation(selectedCow, currentRation, feedLibrary, groupHeadCount)
    const needs = calculatePreciseNeeds(selectedCow)

    const newRation: Ration = {
      id: generateId(),
      name: rationName,
      targetGroup: `${selectedCow.name} (${selectedCow.earTag})`,
      components: currentRation,
      headCount: isGroupSelection(selectedCow) ? groupHeadCount : 1,
      totalDryMatter: validation.totalDM,
      totalUFL: validation.totalUFL,
      totalPDI: validation.totalPDI,
      totalNDF: validation.totalNDF,
      totalCalcium: validation.totalCalcium,
      totalPhosphorus: validation.totalPhosphorus,
      energyNeeds: needs.energy,
      proteinNeeds: needs.protein,
      isBalanced: validation.isBalanced,
      warnings: validation.warnings,
      recommendations: validation.recommendations,
      costPerDay: currentRation.reduce((sum, comp) => {
        const ing = feedLibrary.find(f => f.id === comp.ingredientId)
        return sum + (ing ? ing.price * comp.quantity : 0)
      }, 0),
      costPerLiter: selectedCow.dailyMilkProduction > 0
        ? currentRation.reduce((sum, comp) => {
            const ing = feedLibrary.find(f => f.id === comp.ingredientId)
            return sum + (ing ? ing.price * comp.quantity : 0)
          }, 0) / selectedCow.dailyMilkProduction
        : undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    setRations([...rations, newRation])
    
    toast({
      title: "✅ تم حفظ العليقة / Ration sauvegardée",
      description: `${rationName} - ${validation.totalDM.toFixed(1)} kg MS/jour`,
      type: "success",
    })

    // إعادة تعيين
    setCurrentRation([])
    setRationName("")
    setSelectedCow(null)
    setGroupHeadCount(1)
  }

  // الأعلاف المفلترة حسب البحث
  const filteredFeeds = feedLibrary.filter(feed => 
    feed.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    feed.nameAr?.includes(searchQuery) ||
    feed.nameFr?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-2"
      >
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
          <Calculator className="h-8 w-8 text-blue-600" />
          تكوين الوجبات / Formulation de Rations
        </h1>
        <p className="text-gray-600">
          إنشاء وجبات متوازنة حسب معايير INRA 2018 بالذكاء الاصطناعي
        </p>
      </motion.div>

      {/* Cow / Group Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>1️⃣ اختر الهدف / Sélectionner la cible</span>
            {selectedCow && (
              <Badge className="bg-green-100 text-green-800">
                {isGroupSelection(selectedCow) ? "👥 " : "🐄 "}
                {selectedCow.name} - {selectedCow.earTag}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!selectedCow && (
            <div className="flex gap-2 mb-4 bg-gray-100 p-1 rounded-lg w-fit">
              <button
                type="button"
                onClick={() => setSelectionMode("cow")}
                className={`text-sm font-medium px-4 py-1.5 rounded-md transition-colors ${
                  selectionMode === "cow" ? "bg-white shadow text-blue-700" : "text-gray-600"
                }`}
              >
                🐄 بقرة فردية
              </button>
              <button
                type="button"
                onClick={() => setSelectionMode("group")}
                className={`text-sm font-medium px-4 py-1.5 rounded-md transition-colors ${
                  selectionMode === "group" ? "bg-white shadow text-blue-700" : "text-gray-600"
                }`}
              >
                👥 مجموعة إنتاج
              </button>
            </div>
          )}

          {!selectedCow ? (
            selectionMode === "cow" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {cows.length === 0 ? (
                <div className="col-span-full text-center py-8 text-gray-500">
                  لا توجد أبقار. أضف أبقار أولاً / Aucune vache disponible
                </div>
              ) : (
                cows.map((cow) => (
                  <motion.div
                    key={cow.id}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <Card
                      className="cursor-pointer hover:border-blue-500 transition-colors"
                      onClick={() => {
                        setSelectedCow(cow)
                        setGroupHeadCount(1)
                      }}
                    >
                      <CardContent className="p-4">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <h3 className="font-bold text-lg">{cow.name}</h3>
                            <p className="text-sm text-gray-600">{cow.earTag}</p>
                          </div>
                          <Badge>{cow.breed}</Badge>
                        </div>
                        <div className="space-y-1 text-sm">
                          <div className="flex justify-between">
                            <span className="text-gray-600">الإنتاج / Production:</span>
                            <span className="font-medium">{cow.dailyMilkProduction} L/j</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">DIM:</span>
                            <span className="font-medium">{cow.daysInMilk} jours</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">NEC / BCS:</span>
                            <span className="font-medium">{cow.bodyConditionScore}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))
              )}
            </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {groups.length === 0 ? (
                <div className="col-span-full text-center py-8 text-gray-500">
                  لا توجد مجموعات إنتاج. أنشئ مجموعات أولاً من صفحة "مجموعات الإنتاج" / Aucun groupe disponible
                </div>
              ) : (
                groups.map((group) => {
                  const groupCows = cows.filter((c) => c.groupId === group.id)
                  const avgProd =
                    groupCows.length > 0
                      ? groupCows.reduce((s, c) => s + c.dailyMilkProduction, 0) / groupCows.length
                      : 0
                  return (
                    <motion.div key={group.id} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                      <Card
                        className="cursor-pointer hover:border-blue-500 transition-colors"
                        style={{ borderTopWidth: "4px", borderTopColor: group.color }}
                        onClick={() => {
                          setSelectedCow(groupToVirtualCow(group, cows))
                          setGroupHeadCount(Math.max(1, groupCows.length))
                        }}
                      >
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start mb-2">
                            <div>
                              <h3 className="font-bold text-lg">{group.name}</h3>
                              <p className="text-sm text-gray-600">{groupCows.length} أبقار</p>
                            </div>
                            {group.isDryGroup ? (
                              <Badge className="bg-gray-100 text-gray-800">Taries</Badge>
                            ) : (
                              <Badge variant="outline">
                                {group.minMilkProduction}-{group.maxMilkProduction >= 999 ? "∞" : group.maxMilkProduction}L
                              </Badge>
                            )}
                          </div>
                          <div className="space-y-1 text-sm">
                            <div className="flex justify-between">
                              <span className="text-gray-600">متوسط الإنتاج الفعلي:</span>
                              <span className="font-medium">{avgProd.toFixed(1)} L/j</span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  )
                })
              )}
            </div>
            )
          ) : (
            <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg">
              <div className="space-y-2">
                <h3 className="font-bold text-lg">{selectedCow.name} - {selectedCow.earTag}</h3>
                {groupHeadCount > 1 && (
                  <Badge className="bg-teal-100 text-teal-800">
                    👥 مجموعة من {groupHeadCount} رأس - قيم متوسطة تمثيلية
                  </Badge>
                )}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">السلالة / Race:</span>
                    <p className="font-medium">{selectedCow.breed}</p>
                  </div>
                  <div>
                    <span className="text-gray-600">الإنتاج / Production:</span>
                    <p className="font-medium">{selectedCow.dailyMilkProduction} L/j</p>
                  </div>
                  <div>
                    <span className="text-gray-600">الوزن / Poids:</span>
                    <p className="font-medium">{selectedCow.weight} kg</p>
                  </div>
                  <div>
                    <span className="text-gray-600">NEC / BCS:</span>
                    <p className="font-medium">{selectedCow.bodyConditionScore}</p>
                  </div>
                </div>
              </div>
              <Button variant="outline" onClick={() => {
                setSelectedCow(null)
                setCurrentRation([])
                setRationName("")
                setGroupHeadCount(1)
              }}>
                تغيير / Changer
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Cow Nutritional Needs */}
      {selectedCow && (
        <>
          <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Info className="h-5 w-5 text-blue-600" />
                2️⃣ احتياجات الهدف / Besoins nutritionnels
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Energy Needs */}
              <div className="space-y-3">
                <h4 className="font-bold text-blue-900 flex items-center gap-2">
                  <Zap className="h-4 w-4" />
                  احتياجات الطاقة (UFL/يوم) / Besoins énergétiques
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div className="bg-white p-3 rounded-lg border border-blue-200">
                    <p className="text-xs text-gray-600 mb-1">الذات / Entretien</p>
                    <p className="text-lg font-bold text-blue-900">
                      {calculateEnergyNeeds(selectedCow).maintenance.toFixed(1)}
                    </p>
                    <p className="text-xs text-gray-500">UFL</p>
                  </div>
                  {selectedCow.dailyMilkProduction > 0 && (
                    <div className="bg-white p-3 rounded-lg border border-blue-200">
                      <p className="text-xs text-gray-600 mb-1">الإنتاج / Production</p>
                      <p className="text-lg font-bold text-blue-900">
                        {calculateEnergyNeeds(selectedCow).production.toFixed(1)}
                      </p>
                      <p className="text-xs text-gray-500">UFL</p>
                    </div>
                  )}
                  {selectedCow.pregnancyStatus === "pregnant" && selectedCow.daysPregnant && selectedCow.daysPregnant > 190 && (
                    <div className="bg-white p-3 rounded-lg border border-purple-200">
                      <p className="text-xs text-gray-600 mb-1">الحمل / Gestation</p>
                      <p className="text-lg font-bold text-purple-900">
                        {calculateEnergyNeeds(selectedCow).pregnancy.toFixed(1)}
                      </p>
                      <p className="text-xs text-gray-500">UFL</p>
                    </div>
                  )}
                  {selectedCow.isHeifer && (
                    <div className="bg-white p-3 rounded-lg border border-green-200">
                      <p className="text-xs text-gray-600 mb-1">النمو / Croissance</p>
                      <p className="text-lg font-bold text-green-900">
                        {calculateEnergyNeeds(selectedCow).growth.toFixed(1)}
                      </p>
                      <p className="text-xs text-gray-500">UFL</p>
                    </div>
                  )}
                  <div className="bg-gradient-to-br from-blue-600 to-indigo-600 p-3 rounded-lg text-white col-span-2 md:col-span-1">
                    <p className="text-xs mb-1 opacity-90">المجموع / Total</p>
                    <p className="text-2xl font-bold">
                      {calculateEnergyNeeds(selectedCow).total.toFixed(1)}
                    </p>
                    <p className="text-xs opacity-90">UFL/jour</p>
                  </div>
                </div>
              </div>

              {/* Protein Needs */}
              <div className="space-y-3">
                <h4 className="font-bold text-red-900 flex items-center gap-2">
                  <Beef className="h-4 w-4" />
                  احتياجات البروتين (PDI غرام/يوم) / Besoins protéiques
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div className="bg-white p-3 rounded-lg border border-red-200">
                    <p className="text-xs text-gray-600 mb-1">الذات / Entretien</p>
                    <p className="text-lg font-bold text-red-900">
                      {calculateProteinNeeds(selectedCow).maintenance.toFixed(0)}
                    </p>
                    <p className="text-xs text-gray-500">g PDI</p>
                  </div>
                  {selectedCow.dailyMilkProduction > 0 && (
                    <div className="bg-white p-3 rounded-lg border border-red-200">
                      <p className="text-xs text-gray-600 mb-1">الإنتاج / Production</p>
                      <p className="text-lg font-bold text-red-900">
                        {calculateProteinNeeds(selectedCow).production.toFixed(0)}
                      </p>
                      <p className="text-xs text-gray-500">g PDI</p>
                    </div>
                  )}
                  {selectedCow.pregnancyStatus === "pregnant" && selectedCow.daysPregnant && selectedCow.daysPregnant > 190 && (
                    <div className="bg-white p-3 rounded-lg border border-purple-200">
                      <p className="text-xs text-gray-600 mb-1">الحمل / Gestation</p>
                      <p className="text-lg font-bold text-purple-900">
                        {calculateProteinNeeds(selectedCow).pregnancy.toFixed(0)}
                      </p>
                      <p className="text-xs text-gray-500">g PDI</p>
                    </div>
                  )}
                  {selectedCow.isHeifer && (
                    <div className="bg-white p-3 rounded-lg border border-green-200">
                      <p className="text-xs text-gray-600 mb-1">النمو / Croissance</p>
                      <p className="text-lg font-bold text-green-900">
                        {calculateProteinNeeds(selectedCow).growth.toFixed(0)}
                      </p>
                      <p className="text-xs text-gray-500">g PDI</p>
                    </div>
                  )}
                  <div className="bg-gradient-to-br from-red-600 to-pink-600 p-3 rounded-lg text-white col-span-2 md:col-span-1">
                    <p className="text-xs mb-1 opacity-90">المجموع / Total</p>
                    <p className="text-2xl font-bold">
                      {calculateProteinNeeds(selectedCow).total.toFixed(0)}
                    </p>
                    <p className="text-xs opacity-90">g PDI/jour</p>
                  </div>
                </div>
              </div>

              {/* Intake Capacity & Minerals */}
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-lg border border-amber-200">
                  <h4 className="font-bold text-amber-900 flex items-center gap-2 mb-3">
                    <Activity className="h-4 w-4" />
                    سعة الاستهلاك / Capacité d'ingestion
                  </h4>
                  <div className="flex items-end gap-2">
                    <p className="text-3xl font-bold text-amber-900">
                      {calculateIntakeCapacity(selectedCow).toFixed(1)}
                    </p>
                    <p className="text-sm text-gray-600 mb-1">kg MS/jour</p>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    الحد الأقصى من المادة الجافة التي يمكن للبقرة استهلاكها يومياً
                  </p>
                </div>

                <div className="bg-white p-4 rounded-lg border border-cyan-200">
                  <h4 className="font-bold text-cyan-900 flex items-center gap-2 mb-3">
                    <Droplet className="h-4 w-4" />
                    احتياجات المعادن / Besoins minéraux
                  </h4>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                      <p className="text-xs text-gray-600">Ca</p>
                      <p className="text-lg font-bold text-cyan-900">
                        {calculateMineralNeeds(selectedCow).calcium.toFixed(0)}
                      </p>
                      <p className="text-xs text-gray-500">g/j</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600">P</p>
                      <p className="text-lg font-bold text-cyan-900">
                        {calculateMineralNeeds(selectedCow).phosphorus.toFixed(0)}
                      </p>
                      <p className="text-xs text-gray-500">g/j</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600">Mg</p>
                      <p className="text-lg font-bold text-cyan-900">
                        {calculateMineralNeeds(selectedCow).magnesium.toFixed(0)}
                      </p>
                      <p className="text-xs text-gray-500">g/j</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Formula Reference */}
              <div className="bg-blue-100 border-l-4 border-blue-600 p-3 rounded">
                <p className="text-xs text-blue-900 flex items-center gap-2">
                  <Info className="h-3 w-3" />
                  <span className="font-semibold">القوانين المستخدمة:</span>
                  <span>UFL = 1.4 + (0.006 × الوزن) + (0.44 × الحليب) | PDI = 3.25 × (الوزن^0.75) + (48 × الحليب)</span>
                </p>
              </div>
            </CardContent>
          </Card>

          {/* احتياجات المجموعة الإجمالية - تظهر فقط عند تكوين وجبة لمجموعة (أكثر من رأس واحد) */}
          {groupHeadCount > 1 && (
            <Card className="bg-gradient-to-r from-teal-50 to-cyan-50 border-teal-300">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-teal-900">
                  <Users className="h-5 w-5" />
                  📊 احتياجات المجموعة الإجمالية ({groupHeadCount} رأس) / Besoins totaux du groupe
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-teal-800 mb-4">
                  بما أن أبقار هذي المجموعة متقاربة بالوزن والإنتاج، الاحتياجات أدناه = احتياج الرأس الواحد × {groupHeadCount}
                </p>
                <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                  <div className="bg-white p-3 rounded-lg border border-teal-200 text-center">
                    <p className="text-xs text-gray-600 mb-1">مادة جافة إجمالية</p>
                    <p className="text-xl font-bold text-teal-900">
                      {(calculateIntakeCapacity(selectedCow) * groupHeadCount).toFixed(0)}
                    </p>
                    <p className="text-xs text-gray-500">kg MS/يوم</p>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-teal-200 text-center">
                    <p className="text-xs text-gray-600 mb-1">طاقة إجمالية</p>
                    <p className="text-xl font-bold text-teal-900">
                      {(calculateEnergyNeeds(selectedCow).total * groupHeadCount).toFixed(0)}
                    </p>
                    <p className="text-xs text-gray-500">UFL/يوم</p>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-teal-200 text-center">
                    <p className="text-xs text-gray-600 mb-1">بروتين إجمالي</p>
                    <p className="text-xl font-bold text-teal-900">
                      {(calculateProteinNeeds(selectedCow).total * groupHeadCount / 1000).toFixed(1)}
                    </p>
                    <p className="text-xs text-gray-500">kg PDI/يوم</p>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-teal-200 text-center">
                    <p className="text-xs text-gray-600 mb-1">كالسيوم إجمالي</p>
                    <p className="text-xl font-bold text-teal-900">
                      {(calculateMineralNeeds(selectedCow).calcium * groupHeadCount / 1000).toFixed(2)}
                    </p>
                    <p className="text-xs text-gray-500">kg Ca/يوم</p>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-teal-200 text-center">
                    <p className="text-xs text-gray-600 mb-1">فوسفور إجمالي</p>
                    <p className="text-xl font-bold text-teal-900">
                      {(calculateMineralNeeds(selectedCow).phosphorus * groupHeadCount / 1000).toFixed(2)}
                    </p>
                    <p className="text-xs text-gray-500">kg P/يوم</p>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-teal-200 text-center">
                    <p className="text-xs text-gray-600 mb-1">مغنيسيوم إجمالي</p>
                    <p className="text-xl font-bold text-teal-900">
                      {(calculateMineralNeeds(selectedCow).magnesium * groupHeadCount / 1000).toFixed(2)}
                    </p>
                    <p className="text-xs text-gray-500">kg Mg/يوم</p>
                  </div>
                </div>
                <p className="text-xs text-teal-700 mt-3">
                  💡 هذي الأرقام تفيدك بمعرفة الكمية الإجمالية اللي تحتاج تحضّرها يومياً لعموم المجموعة (لخلطة TMR كاملة)
                </p>
              </CardContent>
            </Card>
          )}

          {/* AI Generation & Manual Addition */}
          <div className="grid md:grid-cols-2 gap-4">
            <Card className="bg-gradient-to-r from-purple-50 to-indigo-50 border-purple-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Brain className="h-5 w-5 text-purple-600" />
                  إنشاء تلقائي / Génération
                </CardTitle>
              </CardHeader>
              <CardContent>
                {/* Mode toggle: AI dynamique vs Formule prédéfinie */}
                <div className="flex gap-2 mb-4 bg-white/60 p-1 rounded-lg border border-purple-200">
                  <button
                    type="button"
                    onClick={() => setGenerationMode("ai")}
                    className={`flex-1 text-sm font-medium py-1.5 rounded-md transition-colors ${
                      generationMode === "ai"
                        ? "bg-purple-600 text-white"
                        : "text-purple-700 hover:bg-purple-100"
                    }`}
                  >
                    🤖 AI ذكي
                  </button>
                  <button
                    type="button"
                    onClick={() => setGenerationMode("template")}
                    className={`flex-1 text-sm font-medium py-1.5 rounded-md transition-colors ${
                      generationMode === "template"
                        ? "bg-purple-600 text-white"
                        : "text-purple-700 hover:bg-purple-100"
                    }`}
                  >
                    📋 قالب جاهز
                  </button>
                </div>

                {generationMode === "ai" ? (
                  <>
                    <p className="text-purple-900 font-medium mb-2">
                      دع الذكاء الاصطناعي يحسب أفضل وجبة تلقائياً
                    </p>
                    <p className="text-purple-700 text-sm mb-4">
                      يستخدم خوارزميات التحسين الخطي ومعايير INRA 2018
                    </p>
                    <Button
                      onClick={handleAutoGenerate}
                      disabled={analyzing}
                      className="bg-gradient-to-r from-purple-500 to-indigo-600 w-full"
                    >
                      {analyzing ? (
                        <>
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                            className="mr-2"
                          >
                            <Sparkles className="h-4 w-4" />
                          </motion.div>
                          جاري الإنشاء...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4 mr-2" />
                          إنشاء تلقائي / Générer
                        </>
                      )}
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="text-purple-900 font-medium mb-2">
                      اختر خلطة جاهزة (فورمولة) وطبّقها مباشرة على العليقة
                    </p>
                    <div className="space-y-3 mb-4">
                      <select
                        value={selectedTemplateId}
                        onChange={(e) => setSelectedTemplateId(e.target.value)}
                        className="w-full text-sm border border-purple-200 rounded-md px-3 py-2 bg-white text-gray-700"
                      >
                        {formulaTemplates.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.code} - {t.name} ({t.nameAr})
                          </option>
                        ))}
                      </select>

                      {/* معاينة مكونات القالب المختار */}
                      {(() => {
                        const template = formulaTemplates.find(t => t.id === selectedTemplateId)
                        if (!template) return null
                        return (
                          <div className="bg-white rounded-lg border border-purple-200 p-2 max-h-40 overflow-y-auto">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="text-purple-700 border-b border-purple-100">
                                  <th className="text-right font-medium py-1">المكوّن</th>
                                  <th className="text-left font-medium py-1">%</th>
                                </tr>
                              </thead>
                              <tbody>
                                {template.items.map((item, idx) => (
                                  <tr key={idx} className="border-b border-purple-50 last:border-0">
                                    <td className="py-1 text-gray-800">{item.name}</td>
                                    <td className="py-1 text-left text-gray-600">{item.percentage}%</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )
                      })()}

                      <div className="flex items-center gap-2">
                        <label className="text-sm text-purple-900 whitespace-nowrap">
                          الكمية الإجمالية:
                        </label>
                        <Input
                          type="number"
                          value={templateTotalKg}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            setTemplateTotalKg(parseFloat(e.target.value) || 0)
                          }
                          className="w-24 text-center"
                          min="0"
                          step="1"
                        />
                        <span className="text-sm text-purple-900">كغ</span>
                      </div>
                    </div>
                    <Button
                      onClick={handleApplyTemplate}
                      className="bg-gradient-to-r from-purple-500 to-indigo-600 w-full"
                    >
                      <Sparkles className="h-4 w-4 mr-2" />
                      تطبيق القالب / Appliquer
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-r from-green-50 to-emerald-50 border-green-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="h-5 w-5 text-green-600" />
                  إضافة يدوية / Ajout manuel
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-green-900 font-medium mb-2">
                  أضف مكونات من مكتبة الأعلاف يدوياً
                </p>
                <p className="text-green-700 text-sm mb-4">
                  اختر الأعلاف وحدد الكميات بنفسك
                </p>
                <Button
                  onClick={() => setShowAddIngredient(true)}
                  variant="outline"
                  className="w-full border-green-300 hover:bg-green-100"
                  disabled={feedLibrary.length === 0}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  إضافة علف / Ajouter aliment
                </Button>

              </CardContent>
            </Card>
          </div>

          {/* Current Ration */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>3️⃣ الوجبة الحالية / Ration actuelle</span>
                {currentRation.length > 0 && (
                  <Badge variant="outline">
                    {currentRation.length} مكونات / ingrédients
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {currentRation.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <Calculator className="h-16 w-16 mx-auto mb-4 text-gray-300" />
                  <p className="text-lg font-medium mb-2">لا توجد مكونات بعد</p>
                  <p className="text-sm">استخدم الإنشاء التلقائي أو أضف مكونات يدوياً</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence>
                    {currentRation.map((comp) => {
                      const ingredient = feedLibrary.find(f => f.id === comp.ingredientId)
                      if (!ingredient) return null

                      return (
                        <motion.div
                          key={comp.ingredientId}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 20 }}
                          className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-medium">{ingredient.name}</h4>
                              <Badge variant="outline" className="text-xs">
                                {ingredient.type === "forage" ? "خشن" : 
                                 ingredient.type === "concentrate" ? "مركز" :
                                 ingredient.type === "mineral" ? "معدني" : "مكمل"}
                              </Badge>
                            </div>
                            <div className="flex gap-4 text-xs text-gray-600">
                              <span>UFL: {(ingredient.ufl * comp.quantity).toFixed(2)}</span>
                              <span>PDI: {(ingredient.digestibleProtein * comp.quantity).toFixed(0)}g</span>
                              <span>NDF: {(ingredient.ndf * comp.quantity / 100).toFixed(1)}%</span>
                              <span>Prix: {(ingredient.price * comp.quantity).toFixed(2)}€</span>
                            </div>
                            <p className="text-xs text-blue-700 mt-1">
                              ⚖️ الوزن الطازج (as-fed، {ingredient.dryMatter}% MS): {formatFreshWeight(comp.quantity, ingredient.dryMatter)}
                            </p>
                            {groupHeadCount > 1 && (
                              <p className="text-xs text-teal-700 mt-1">
                                🐄 لكل رأس (من إجمالي المجموعة ÷ {groupHeadCount}): {formatQuantity(comp.quantity / groupHeadCount)}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <QuantityUnitInput
                              quantityKg={comp.quantity}
                              unit={getComponentUnit(comp.ingredientId, comp.quantity, ingredient.type)}
                              onUnitChange={(unit) =>
                                setComponentUnits({ ...componentUnits, [comp.ingredientId]: unit })
                              }
                              onQuantityChangeKg={(kg) => handleUpdateQuantity(comp.ingredientId, kg)}
                            />
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveIngredient(comp.ingredientId)}
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </div>
                        </motion.div>
                      )
                    })}
                  </AnimatePresence>
                  {/* إجمالي الوزن الطازج (as-fed) - الوزن الفعلي اللي يُحمّل بالخلاط */}
                  <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg border border-blue-200 mt-2">
                    <span className="text-sm font-medium text-blue-900">
                      ⚖️ إجمالي الوزن الطازج المطلوب (as-fed):
                    </span>
                    <span className="text-lg font-bold text-blue-900">
                      {formatQuantity(
                        currentRation.reduce((sum, comp) => {
                          const ing = feedLibrary.find((f) => f.id === comp.ingredientId)
                          return sum + (ing ? getFreshWeight(comp.quantity, ing.dryMatter) : comp.quantity)
                        }, 0)
                      )}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Analysis Results */}
          {analysisResult && (
            <Card className={analysisResult.isBalanced ? "border-green-300" : "border-orange-300"}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {analysisResult.isBalanced ? (
                    <>
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      <span className="text-green-900">وجبة متوازنة / Ration équilibrée</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-5 w-5 text-orange-600" />
                      <span className="text-orange-900">يحتاج تحسين / À améliorer</span>
                    </>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Summary Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center p-4 bg-blue-50 rounded-lg">
                    <p className="text-sm text-gray-600">المادة الجافة / MS</p>
                    <p className="text-2xl font-bold text-blue-900">
                      {analysisResult.totalDM.toFixed(1)}
                    </p>
                    <p className="text-xs text-gray-600">
                      / {analysisResult.intakeCapacity.toFixed(1)} kg
                    </p>
                  </div>                  <div className="text-center p-4 bg-green-50 rounded-lg">
                    <p className="text-sm text-gray-600">الطاقة / UFL</p>
                    <p className="text-2xl font-bold text-green-900">
                      {analysisResult.totalUFL.toFixed(1)}
                    </p>
                    <p className="text-xs text-gray-600">
                      / {analysisResult.energyNeeds.total.toFixed(1)}
                    </p>
                  </div>
                  <div className="text-center p-4 bg-purple-50 rounded-lg">
                    <p className="text-sm text-gray-600">البروتين / PDI</p>
                    <p className="text-2xl font-bold text-purple-900">
                      {analysisResult.totalPDI.toFixed(0)}
                    </p>
                    <p className="text-xs text-gray-600">
                      / {analysisResult.proteinNeeds.total.toFixed(0)} g
                    </p>
                  </div>
                  <div className="text-center p-4 bg-yellow-50 rounded-lg">
                    <p className="text-sm text-gray-600">الألياف / NDF</p>
                    <p className="text-2xl font-bold text-yellow-900">
                      {analysisResult.totalNDF.toFixed(1)}%
                    </p>
                    <p className="text-xs text-gray-600">
                      (32-45% optimal)
                    </p>
                  </div>
                </div>

                {/* قيمة الإشغال (UEL) - نظام INRA لسعة الاستهلاك الفعلية */}
                {analysisResult.dietFillValue !== undefined && (
                  <div className="flex items-center justify-between p-3 bg-indigo-50 rounded-lg border border-indigo-200 text-sm">
                    <div>
                      <span className="font-medium text-indigo-900">⚖️ قيمة إشغال العليقة (UEL):</span>{" "}
                      <span className="text-indigo-700">{analysisResult.dietFillValue.toFixed(2)} UEL/كغ</span>
                    </div>
                    <div className="text-xs text-indigo-600">
                      سعة نظرية: {analysisResult.intakeCapacityUEL?.toFixed(1)} UEL → سعة فعلية: {analysisResult.intakeCapacity.toFixed(1)} كغ
                    </div>
                  </div>
                )}

                {/* Balance Indicators */}
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span>توازن الطاقة / Équilibre énergétique</span>
                      <span className={
                        Math.abs(analysisResult.energyBalance) < 5 ? "text-green-600" :
                        Math.abs(analysisResult.energyBalance) < 10 ? "text-orange-600" :
                        "text-red-600"
                      }>
                        {analysisResult.energyBalance > 0 ? "+" : ""}
                        {analysisResult.energyBalance.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${
                          Math.abs(analysisResult.energyBalance) < 5 ? "bg-green-500" :
                          Math.abs(analysisResult.energyBalance) < 10 ? "bg-orange-500" :
                          "bg-red-500"
                        }`}
                        style={{
                          width: `${Math.min(100, Math.abs(analysisResult.energyBalance) * 5)}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span>توازن البروتين / Équilibre protéique</span>
                      <span className={
                        Math.abs(analysisResult.proteinBalance) < 5 ? "text-green-600" :
                        Math.abs(analysisResult.proteinBalance) < 10 ? "text-orange-600" :
                        "text-red-600"
                      }>
                        {analysisResult.proteinBalance > 0 ? "+" : ""}
                        {analysisResult.proteinBalance.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${
                          Math.abs(analysisResult.proteinBalance) < 5 ? "bg-green-500" :
                          Math.abs(analysisResult.proteinBalance) < 10 ? "bg-orange-500" :
                          "bg-red-500"
                        }`}
                        style={{
                          width: `${Math.min(100, Math.abs(analysisResult.proteinBalance) * 5)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Warnings */}
                {analysisResult.warnings.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium text-orange-900 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4" />
                      تحذيرات / Avertissements
                    </h4>
                    <div className="space-y-1">
                      {analysisResult.warnings.map((warning: string, idx: number) => (
                        <p key={idx} className="text-sm text-orange-800 bg-orange-50 p-2 rounded">
                          {warning}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                {/* Recommendations */}
                {analysisResult.recommendations.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium text-blue-900 flex items-center gap-2">
                      <Target className="h-4 w-4" />
                      توصيات / Recommandations
                    </h4>
                    <div className="space-y-1">
                      {analysisResult.recommendations.map((rec: string, idx: number) => (
                        <p key={idx} className="text-sm text-blue-800 bg-blue-50 p-2 rounded">
                          {rec}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Save Ration */}
          {currentRation.length > 0 && (
            <Card className="bg-gradient-to-r from-green-50 to-emerald-50 border-green-200">
              <CardHeader>
                <CardTitle>4️⃣ حفظ الوجبة / Sauvegarder la ration</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      اسم الوجبة / Nom de la ration
                    </label>
                    <Input
                      value={rationName}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRationName(e.target.value)}
                      placeholder="مثال: وجبة الإنتاج العالي / Ex: Ration haute production"
                      className="w-full"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <Button
                      onClick={handleSaveRation}
                      className="bg-gradient-to-r from-green-500 to-emerald-600"
                      disabled={!rationName.trim()}
                    >
                      <Save className="h-4 w-4 mr-2" />
                      حفظ / Sauvegarder
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Saved Rations */}
          {rations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>الوجبات المحفوظة / Rations sauvegardées</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {rations.map((ration) => {
                    const isExpanded = expandedRationId === ration.id
                    const formulaRows = getRationFormulaRows(ration)
                    return (
                    <motion.div
                      key={ration.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                    >
                      <Card className={ration.isBalanced ? "border-green-300" : "border-orange-300"}>
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start mb-3">
                            <div>
                              <h4 className="font-bold">{ration.name}</h4>
                              <p className="text-sm text-gray-600">{ration.targetGroup}</p>
                            </div>
                            {ration.isBalanced ? (
                              <Badge className="bg-green-100 text-green-800">
                                <CheckCircle className="h-3 w-3 mr-1" />
                                متوازنة
                              </Badge>
                            ) : (
                              <Badge className="bg-orange-100 text-orange-800">
                                <AlertCircle className="h-3 w-3 mr-1" />
                                تحتاج تحسين
                              </Badge>
                            )}
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-xs">
                            <div>
                              <span className="text-gray-600">
                                MS {ration.headCount && ration.headCount > 1 ? "إجمالي المجموعة" : ""}:
                              </span>
                              <p className="font-medium">{ration.totalDryMatter.toFixed(1)} kg</p>
                            </div>
                            <div>
                              <span className="text-gray-600">
                                UFL {ration.headCount && ration.headCount > 1 ? "إجمالي" : ""}:
                              </span>
                              <p className="font-medium">{ration.totalUFL.toFixed(1)}</p>
                            </div>
                            <div>
                              <span className="text-gray-600">
                                Coût {ration.headCount && ration.headCount > 1 ? "إجمالي/يوم" : ""}:
                              </span>
                              <p className="font-medium">{ration.costPerDay.toFixed(2)}€</p>
                            </div>
                          </div>
                          {ration.headCount && ration.headCount > 1 && (
                            <div className="mt-3 pt-3 border-t border-dashed">
                              <p className="text-xs font-medium text-teal-800 mb-1">
                                🐄 لكل رأس (÷ {ration.headCount}):
                              </p>
                              <div className="grid grid-cols-3 gap-2 text-xs">
                                <div>
                                  <span className="text-gray-600">MS / رأس:</span>
                                  <p className="font-medium text-teal-900">
                                    {(ration.totalDryMatter / ration.headCount).toFixed(1)} kg
                                  </p>
                                </div>
                                <div>
                                  <span className="text-gray-600">UFL / رأس:</span>
                                  <p className="font-medium text-teal-900">
                                    {(ration.totalUFL / ration.headCount).toFixed(1)}
                                  </p>
                                </div>
                                <div>
                                  <span className="text-gray-600">تكلفة/رأس/يوم:</span>
                                  <p className="font-medium text-teal-900">
                                    {(ration.costPerDay / ration.headCount).toFixed(2)}€
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* أزرار: عرض التركيبة (formule) + تحميل PDF */}
                          <div className="flex gap-2 mt-3 pt-3 border-t">
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1 text-xs"
                              onClick={() => setExpandedRationId(isExpanded ? null : ration.id)}
                            >
                              {isExpanded ? (
                                <ChevronUp className="h-3.5 w-3.5 mr-1" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5 mr-1" />
                              )}
                              التركيبة / Formule
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1 text-xs"
                              onClick={() => setPrintRationId(ration.id)}
                            >
                              <Download className="h-3.5 w-3.5 mr-1" />
                              تحميل PDF
                            </Button>
                          </div>

                          <AnimatePresence>
                            {isExpanded && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="overflow-hidden"
                              >
                                <div className="border-t pt-2 mt-2">
                                  <table className="w-full text-xs">
                                    <thead>
                                      <tr className="text-gray-500 border-b">
                                        <th className="text-right font-medium py-1">المكوّن</th>
                                        <th className="text-left font-medium py-1">MS</th>
                                        <th className="text-left font-medium py-1">طازج/as-fed</th>
                                        <th className="text-left font-medium py-1">%</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {formulaRows.map((row, idx) => (
                                        <tr key={idx} className="border-b border-gray-100 last:border-0">
                                          <td className="py-1 text-gray-800">{row.name}</td>
                                          <td className="py-1 text-left text-gray-600">
                                            {formatQuantity(row.quantity)}
                                          </td>
                                          <td className="py-1 text-left text-blue-700">
                                            {formatFreshWeight(row.quantity, row.dryMatter)}
                                          </td>
                                          <td className="py-1 text-left text-gray-600">
                                            {row.percent.toFixed(1)}%
                                          </td>
                                        </tr>
                                      ))}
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
                  })}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Add Ingredient Dialog */}
      <Dialog open={showAddIngredient} onOpenChange={setShowAddIngredient}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>إضافة علف من المكتبة / Ajouter un aliment</DialogTitle>
            <DialogDescription>
              اختر العلف وحدد الكمية بالكيلوغرام أو الغرام (مادة جافة) — يُفضل استخدام الغرام لإضافات CMV والمعادن
            </DialogDescription>
          </DialogHeader>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              value={searchQuery}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن علف... / Rechercher..."
              className="pl-10"
            />
          </div>

          {/* Feed List */}
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {filteredFeeds.length === 0 ? (
              <p className="text-center py-8 text-gray-500">
                لا توجد أعلاف / Aucun aliment trouvé
              </p>
            ) : (
              filteredFeeds.map((feed) => (
                <motion.div
                  key={feed.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-center gap-4 p-4 border rounded-lg hover:bg-gray-50"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-medium">{feed.name}</h4>
                      <Badge variant="outline" className="text-xs">
                        {feed.type === "forage" ? "خشن" : 
                         feed.type === "concentrate" ? "مركز" :
                         feed.type === "mineral" ? "معدني" : "مكمل"}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-xs text-gray-600">
                      <span>UFL: {feed.ufl}</span>
                      <span>PDI: {feed.digestibleProtein}g</span>
                      <span>NDF: {feed.ndf}%</span>
                      <span>Prix: {feed.price}€/kg</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <QuantityUnitInput
                      quantityKg={
                        ingredientQuantities[feed.id] ??
                        (feed.type === "mineral" || feed.type === "supplement" ? 0.05 : 1)
                      }
                      unit={
                        ingredientUnits[feed.id] ||
                        (feed.type === "mineral" || feed.type === "supplement" ? "g" : "kg")
                      }
                      onUnitChange={(unit) =>
                        setIngredientUnits({ ...ingredientUnits, [feed.id]: unit })
                      }
                      onQuantityChangeKg={(kg) =>
                        setIngredientQuantities({ ...ingredientQuantities, [feed.id]: kg })
                      }
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        handleAddIngredient(
                          feed,
                          ingredientQuantities[feed.id] ??
                            (feed.type === "mineral" || feed.type === "supplement" ? 0.05 : 1)
                        )
                      }
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* منطقة الطباعة/تصدير PDF - تظهر فقط أثناء الطباعة (window.print) */}
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #ration-print-area, #ration-print-area * { visibility: visible; }
          #ration-print-area {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            padding: 24px;
          }
        }
        @media screen {
          #ration-print-area { display: none; }
        }
      `}</style>
      {printRationId && (() => {
        const printRation = rations.find((r) => r.id === printRationId)
        if (!printRation) return null
        const rows = getRationFormulaRows(printRation)
        const headCount = printRation.headCount && printRation.headCount > 1 ? printRation.headCount : 1
        return (
          <div id="ration-print-area" dir="rtl">
            <h1 style={{ fontSize: "22px", fontWeight: "bold", marginBottom: "4px" }}>
              {printRation.name}
            </h1>
            <p style={{ fontSize: "14px", color: "#555", marginBottom: "16px" }}>
              {printRation.targetGroup} — {new Date(printRation.createdAt).toLocaleDateString("fr-FR")}
              {headCount > 1 ? ` — ${headCount} رأس` : ""}
            </p>

            <h2 style={{ fontSize: "16px", fontWeight: "bold", marginBottom: "8px" }}>
              التركيبة / Formule {headCount > 1 ? "(إجمالي المجموعة)" : ""}
            </h2>
            <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "20px" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #333" }}>
                  <th style={{ textAlign: "right", padding: "6px 4px" }}>المكوّن / Ingrédient</th>
                  <th style={{ textAlign: "left", padding: "6px 4px" }}>
                    {headCount > 1 ? "MS إجمالي" : "MS"}
                  </th>
                  <th style={{ textAlign: "left", padding: "6px 4px" }}>طازج / as-fed</th>
                  {headCount > 1 && (
                    <th style={{ textAlign: "left", padding: "6px 4px" }}>لكل رأس (÷{headCount})</th>
                  )}
                  <th style={{ textAlign: "left", padding: "6px 4px" }}>%</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr key={idx} style={{ borderBottom: "1px solid #ddd" }}>
                    <td style={{ padding: "6px 4px" }}>{row.name}</td>
                    <td style={{ padding: "6px 4px", textAlign: "left" }}>
                      {formatQuantity(row.quantity)}
                    </td>
                    <td style={{ padding: "6px 4px", textAlign: "left" }}>
                      {formatFreshWeight(row.quantity, row.dryMatter)}
                    </td>
                    {headCount > 1 && (
                      <td style={{ padding: "6px 4px", textAlign: "left" }}>
                        {formatQuantity(row.quantity / headCount)}
                      </td>
                    )}
                    <td style={{ padding: "6px 4px", textAlign: "left" }}>
                      {row.percent.toFixed(1)}%
                    </td>
                  </tr>
                ))}
                <tr style={{ borderTop: "2px solid #333", fontWeight: "bold" }}>
                  <td style={{ padding: "6px 4px" }}>الإجمالي / Total</td>
                  <td style={{ padding: "6px 4px", textAlign: "left" }}>
                    {formatQuantity(printRation.totalDryMatter)}
                  </td>
                  <td style={{ padding: "6px 4px", textAlign: "left" }}>
                    {formatQuantity(
                      rows.reduce((sum, row) => sum + getFreshWeight(row.quantity, row.dryMatter), 0)
                    )}
                  </td>
                  {headCount > 1 && (
                    <td style={{ padding: "6px 4px", textAlign: "left" }}>
                      {formatQuantity(printRation.totalDryMatter / headCount)}
                    </td>
                  )}
                  <td style={{ padding: "6px 4px", textAlign: "left" }}>100%</td>
                </tr>
              </tbody>
            </table>

            <h2 style={{ fontSize: "16px", fontWeight: "bold", marginBottom: "8px" }}>
              القيم الغذائية / Valeurs nutritionnelles {headCount > 1 ? "(إجمالي المجموعة)" : ""}
            </h2>
            <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "20px" }}>
              <tbody>
                <tr style={{ borderBottom: "1px solid #ddd" }}>
                  <td style={{ padding: "6px 4px" }}>المادة الجافة / MS</td>
                  <td style={{ padding: "6px 4px", textAlign: "left" }}>{printRation.totalDryMatter.toFixed(1)} kg</td>
                </tr>
                <tr style={{ borderBottom: "1px solid #ddd" }}>
                  <td style={{ padding: "6px 4px" }}>الطاقة / UFL</td>
                  <td style={{ padding: "6px 4px", textAlign: "left" }}>{printRation.totalUFL.toFixed(1)}</td>
                </tr>
                <tr style={{ borderBottom: "1px solid #ddd" }}>
                  <td style={{ padding: "6px 4px" }}>البروتين / PDI</td>
                  <td style={{ padding: "6px 4px", textAlign: "left" }}>{printRation.totalPDI.toFixed(0)} g</td>
                </tr>
                <tr style={{ borderBottom: "1px solid #ddd" }}>
                  <td style={{ padding: "6px 4px" }}>الألياف / NDF</td>
                  <td style={{ padding: "6px 4px", textAlign: "left" }}>{printRation.totalNDF.toFixed(1)}%</td>
                </tr>
                <tr style={{ borderBottom: "1px solid #ddd" }}>
                  <td style={{ padding: "6px 4px" }}>Ca</td>
                  <td style={{ padding: "6px 4px", textAlign: "left" }}>{printRation.totalCalcium.toFixed(1)} g</td>
                </tr>
                <tr style={{ borderBottom: "1px solid #ddd" }}>
                  <td style={{ padding: "6px 4px" }}>P</td>
                  <td style={{ padding: "6px 4px", textAlign: "left" }}>{printRation.totalPhosphorus.toFixed(1)} g</td>
                </tr>
                <tr style={{ borderBottom: "1px solid #ddd" }}>
                  <td style={{ padding: "6px 4px" }}>التكلفة اليومية {headCount > 1 ? "الإجمالية" : ""}</td>
                  <td style={{ padding: "6px 4px", textAlign: "left" }}>{printRation.costPerDay.toFixed(2)} €</td>
                </tr>
                {headCount > 1 && (
                  <tr style={{ borderBottom: "1px solid #ddd", fontWeight: "bold" }}>
                    <td style={{ padding: "6px 4px" }}>لكل رأس (÷{headCount})</td>
                    <td style={{ padding: "6px 4px", textAlign: "left" }}>
                      MS: {(printRation.totalDryMatter / headCount).toFixed(1)} kg — UFL: {(printRation.totalUFL / headCount).toFixed(1)} — {(printRation.costPerDay / headCount).toFixed(2)} €
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {printRation.warnings.length > 0 && (
              <>
                <h2 style={{ fontSize: "16px", fontWeight: "bold", marginBottom: "8px" }}>
                  تحذيرات / Avertissements
                </h2>
                <ul style={{ marginBottom: "20px", paddingRight: "18px" }}>
                  {printRation.warnings.map((w, idx) => (
                    <li key={idx} style={{ marginBottom: "4px", fontSize: "13px" }}>{w}</li>
                  ))}
                </ul>
              </>
            )}

            {printRation.recommendations.length > 0 && (
              <>
                <h2 style={{ fontSize: "16px", fontWeight: "bold", marginBottom: "8px" }}>
                  توصيات / Recommandations
                </h2>
                <ul style={{ paddingRight: "18px" }}>
                  {printRation.recommendations.map((r, idx) => (
                    <li key={idx} style={{ marginBottom: "4px", fontSize: "13px" }}>{r}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )
      })()}
    </div>
  )
}
