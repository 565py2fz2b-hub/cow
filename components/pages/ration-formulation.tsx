"use client"

import { useState, useEffect, useMemo } from "react"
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
import { validateRation, getAggregateNeeds, optimizeRation, calculateActualIntakeCapacity } from "@/lib/calculations"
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
}

function QuantityUnitInput({
  quantityKg, unit, onUnitChange, onQuantityChangeKg,
}: {
  quantityKg: number, unit: "kg" | "g", onUnitChange: (unit: "kg" | "g") => void, onQuantityChangeKg: (kg: number) => void
}) {
  const displayValue = unit === "g" ? Math.round(quantityKg * 1000) : quantityKg
  return (
    <div className="flex items-center gap-1.5">
      <Input
        type="number" value={displayValue}
        onChange={(e) => { const raw = parseFloat(e.target.value) || 0; onQuantityChangeKg(unit === "g" ? raw / 1000 : raw) }}
        className="w-20 text-center" step={unit === "g" ? "10" : "0.1"} min="0"
      />
      <select value={unit} onChange={(e) => onUnitChange(e.target.value as "kg" | "g")} className="text-sm border border-gray-300 rounded-md px-1.5 py-1.5 bg-white text-gray-700">
        <option value="kg">كغ / kg</option>
        <option value="g">غ / g</option>
      </select>
    </div>
  )
}

export function RationFormulation({ rations, setRations, feedLibrary, setFeedLibrary, cows, groups = [] }: RationFormulationProps) {
  const [selectionMode, setSelectionMode] = useState<"cow" | "group">("cow")
  const [selectedCow, setSelectedCow] = useState<Cow | null>(null)
  const [selectedGroup, setSelectedGroup] = useState<ProductionGroup | null>(null)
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

  // التحديد الدقيق لأفراد الهدف
  const activeCows = useMemo(() => {
    if (selectionMode === "group" && selectedGroup) {
      return cows.filter(c => c.groupId === selectedGroup.id)
    } else if (selectionMode === "cow" && selectedCow) {
      return [selectedCow]
    }
    return []
  }, [selectionMode, selectedGroup, selectedCow, cows])

  const aggregateNeeds = useMemo(() => getAggregateNeeds(activeCows), [activeCows])
  const headCount = activeCows.length

  useEffect(() => {
    if (activeCows.length > 0 && currentRation.length > 0) {
      const result = validateRation(activeCows, currentRation, feedLibrary)
      setAnalysisResult(result as AnalysisResult)
    } else {
      setAnalysisResult(null)
    }
  }, [activeCows, currentRation, feedLibrary])

  useEffect(() => {
    if (showAddIngredient) {
      const initialQuantities: Record<string, number> = {}
      const initialUnits: Record<string, "kg" | "g"> = {}
      feedLibrary.forEach(feed => {
        const isSmallDose = feed.type === "mineral" || feed.type === "supplement"
        initialUnits[feed.id] = isSmallDose ? "g" : "kg"
        initialQuantities[feed.id] = isSmallDose ? 0.05 : 1 
      })
      setIngredientQuantities(initialQuantities)
      setIngredientUnits(initialUnits)
    }
  }, [showAddIngredient, feedLibrary])

  const getComponentUnit = (ingredientId: string, quantity: number, type: string): "kg" | "g" => {
    if (componentUnits[ingredientId]) return componentUnits[ingredientId]
    if (type === "mineral" || type === "supplement") return "g"
    return quantity < 1 ? "g" : "kg"
  }

  useEffect(() => {
    const template = formulaTemplates.find(t => t.id === selectedTemplateId)
    if (template) setTemplateTotalKg(template.totalKg)
  }, [selectedTemplateId])

  const handleAutoGenerate = () => {
    if (activeCows.length === 0) {
      toast({ title: "اختر هدفاً أولاً / Sélectionnez une cible", type: "error" })
      return
    }
    if (feedLibrary.length === 0) {
      toast({ title: "مكتبة الأعلاف فارغة / Bibliothèque vide", type: "error" })
      return
    }

    setAnalyzing(true)
    setTimeout(() => {
      try {
        const optimized = optimizeRation(activeCows, feedLibrary)
        if (optimized.length === 0) {
          toast({ title: "❌ فشل الإنشاء / Échec", description: "تأكد من توفر أسعار وكميات للأعلاف بالمكتبة", type: "error" })
        } else {
          setCurrentRation(optimized)
          toast({ title: "✨ تم إنشاء العليقة بنجاح / Ration générée", type: "success" })
        }
      } catch (error) {
        toast({ title: "❌ خطأ في الإنشاء / Erreur", type: "error" })
      }
      setAnalyzing(false)
    }, 1000)
  }

  const handleApplyTemplate = () => {
    const template = formulaTemplates.find(t => t.id === selectedTemplateId)
    if (!template || templateTotalKg <= 0) return

    const updatedFeedLibrary = [...feedLibrary]
    const newComponents: RationComponent[] = []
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
          id: generateId(), name: item.name, type: item.type,
          dryMatter: item.defaultDryMatter ?? 88, crudeProtein: item.defaultCrudeProtein ?? 0,
          digestibleProtein: item.defaultDigestibleProtein ?? 0, ufl: item.defaultUfl ?? 0,
          ufv: item.defaultUfv ?? 0, ndf: item.defaultNdf ?? 0, adf: item.defaultAdf ?? 0,
          calcium: item.defaultCalcium ?? 0, phosphorus: item.defaultPhosphorus ?? 0,
          magnesium: item.defaultMagnesium ?? 0, potassium: item.defaultPotassium ?? 0,
          sodium: item.defaultSodium ?? 0, fillValue: item.defaultFillValue ?? 1.0,
          price: 0, availability: 0,
        }
        updatedFeedLibrary.push(feed)
        createdCount++
      }
      newComponents.push({ ingredientId: feed.id, quantity: (item.percentage / 100) * templateTotalKg })
    })

    if (createdCount > 0) setFeedLibrary(updatedFeedLibrary)
    setCurrentRation(newComponents)
    toast({ title: "✅ تم تطبيق القالب / Formule appliquée", type: "success" })
  }

  const formatQuantity = (kg: number): string => kg < 1 ? `${Math.round(kg * 1000)} غ / g` : `${kg.toFixed(2)} كغ / kg`
  const getFreshWeight = (qMS: number, dmP: number): number => (!dmP || dmP <= 0) ? qMS : qMS / (dmP / 100)
  const formatFreshWeight = (qMS: number, dmP: number): string => formatQuantity(getFreshWeight(qMS, dmP))

  const getRationFormulaRows = (ration: Ration) => {
    return ration.components.map((comp) => {
      const ing = feedLibrary.find((f) => f.id === comp.ingredientId)
      if (!ing) return null
      const percent = ration.totalDryMatter > 0 ? (comp.quantity / ration.totalDryMatter) * 100 : 0
      return { name: ing.name, type: ing.type, quantity: comp.quantity, percent, dryMatter: ing.dryMatter }
    }).filter((row): row is NonNullable<typeof row> => row !== null)
  }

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

  const handleAddIngredient = (ingredient: FeedIngredient, quantity: number) => {
    const existing = currentRation.find(c => c.ingredientId === ingredient.id)
    if (existing) {
      setCurrentRation(currentRation.map(c => c.ingredientId === ingredient.id ? { ...c, quantity: c.quantity + quantity } : c))
    } else {
      setCurrentRation([...currentRation, { ingredientId: ingredient.id, quantity }])
    }
    setShowAddIngredient(false)
    setSearchQuery("")
    toast({ title: "✅ تمت الإضافة / Ajouté", type: "success" })
  }
  // دالة حذف مكون من العليقة
  const handleRemoveIngredient = (ingredientId: string) => {
    setCurrentRation(currentRation.filter(c => c.ingredientId !== ingredientId))
  }

  // دالة تحديث كمية مكون في العليقة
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

  const handleSaveRation = () => {
    if (activeCows.length === 0 || currentRation.length === 0 || !rationName.trim()) {
      toast({ title: "أكمل البيانات / Remplissez les champs", type: "error" })
      return
    }

    const validation = validateRation(activeCows, currentRation, feedLibrary)

    const newRation: Ration = {
      id: generateId(),
      name: rationName,
      targetGroup: selectionMode === "group" ? selectedGroup!.name : `${selectedCow!.name} (${selectedCow!.earTag})`,
      components: currentRation,
      headCount: headCount,
      totalDryMatter: validation.totalDM,
      totalUFL: validation.totalUFL,
      totalPDI: validation.totalPDI,
      totalNDF: validation.totalNDF,
      totalCalcium: validation.totalCalcium,
      totalPhosphorus: validation.totalPhosphorus,
      energyNeeds: aggregateNeeds.energy,
      proteinNeeds: aggregateNeeds.protein,
      isBalanced: validation.isBalanced,
      warnings: validation.warnings,
      recommendations: validation.recommendations,
      costPerDay: currentRation.reduce((sum, comp) => sum + ((feedLibrary.find(f => f.id === comp.ingredientId)?.price || 0) * comp.quantity), 0),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    setRations([...rations, newRation])
    toast({ title: "✅ تم حفظ العليقة / Ration sauvegardée", type: "success" })
    setCurrentRation([])
    setRationName("")
  }

  const filteredFeeds = feedLibrary.filter(feed => 
    feed.name.toLowerCase().includes(searchQuery.toLowerCase()) || feed.nameAr?.includes(searchQuery)
  )

  return (
    <div className="space-y-6 pb-20">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
          <Calculator className="h-8 w-8 text-blue-600" /> تكوين الوجبات / Formulation de Rations
        </h1>
        <p className="text-gray-600">إنشاء وجبات متوازنة حسب معايير INRA 2018 بالذكاء الاصطناعي</p>
      </motion.div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>1️⃣ اختر الهدف / Sélectionner la cible</span>
            {activeCows.length > 0 && (
              <Badge className="bg-green-100 text-green-800">
                {selectionMode === "group" ? `👥 مجموعة (${headCount} رأس)` : `🐄 ${selectedCow?.name}`}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activeCows.length === 0 && (
            <div className="flex gap-2 mb-4 bg-gray-100 p-1 rounded-lg w-fit">
              <button onClick={() => setSelectionMode("cow")} className={`text-sm font-medium px-4 py-1.5 rounded-md ${selectionMode === "cow" ? "bg-white shadow text-blue-700" : "text-gray-600"}`}>🐄 بقرة فردية</button>
              <button onClick={() => setSelectionMode("group")} className={`text-sm font-medium px-4 py-1.5 rounded-md ${selectionMode === "group" ? "bg-white shadow text-blue-700" : "text-gray-600"}`}>👥 مجموعة إنتاج</button>
            </div>
          )}

          {activeCows.length === 0 ? (
            selectionMode === "cow" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {cows.map((cow) => (
                  <Card key={cow.id} className="cursor-pointer hover:border-blue-500" onClick={() => setSelectedCow(cow)}>
                    <CardContent className="p-4">
                      <h3 className="font-bold text-lg">{cow.name} <span className="text-sm text-gray-600">{cow.earTag}</span></h3>
                      <p className="text-sm text-gray-600">{cow.dailyMilkProduction} L/j</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {groups.map((group) => {
                  const gCows = cows.filter(c => c.groupId === group.id)
                  return (
                    <Card key={group.id} className="cursor-pointer hover:border-blue-500" style={{ borderTopWidth: "4px", borderTopColor: group.color }} onClick={() => setSelectedGroup(group)}>
                      <CardContent className="p-4">
                        <h3 className="font-bold text-lg">{group.name}</h3>
                        <p className="text-sm text-gray-600">{gCows.length} أبقار</p>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )
          ) : (
            <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg">
              <div className="space-y-2">
                <h3 className="font-bold text-lg">
                  {selectionMode === "group" ? selectedGroup?.name : `${selectedCow?.name} - ${selectedCow?.earTag}`}
                </h3>
                <Badge className="bg-teal-100 text-teal-800">
                  {selectionMode === "group" ? `تمثل هذه الاحتياجات المجموع الدقيق لـ ${headCount} رأس` : "احتياجات فردية دقيقة"}
                </Badge>
              </div>
              <Button variant="outline" onClick={() => { setSelectedCow(null); setSelectedGroup(null); setCurrentRation([]) }}>تغيير / Changer</Button>
            </div>
          )}
        </CardContent>
      </Card>

      {activeCows.length > 0 && (
        <>
          <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
            <CardHeader><CardTitle className="flex items-center gap-2"><Info className="h-5 w-5 text-blue-600" />2️⃣ الاحتياجات المجمعة / Besoins globaux</CardTitle></CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white p-3 rounded-lg border border-amber-200 text-center">
                  <p className="text-xs text-gray-600">سعة الاستهلاك MS</p>
                  <p className="text-2xl font-bold text-amber-900">{aggregateNeeds.intakeCapacity.toFixed(1)} <span className="text-xs">kg</span></p>
                </div>
                <div className="bg-white p-3 rounded-lg border border-blue-200 text-center">
                  <p className="text-xs text-gray-600">طاقة UFL</p>
                  <p className="text-2xl font-bold text-blue-900">{aggregateNeeds.energy.total.toFixed(1)}</p>
                </div>
                <div className="bg-white p-3 rounded-lg border border-red-200 text-center">
                  <p className="text-xs text-gray-600">بروتين PDI</p>
                  <p className="text-2xl font-bold text-red-900">{aggregateNeeds.protein.total.toFixed(0)} <span className="text-xs">g</span></p>
                </div>
                <div className="bg-white p-3 rounded-lg border border-cyan-200 text-center">
                  <p className="text-xs text-gray-600">كالسيوم Ca</p>
                  <p className="text-2xl font-bold text-cyan-900">{aggregateNeeds.minerals.calcium.toFixed(0)} <span className="text-xs">g</span></p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-2 gap-4">
            <Card className="bg-gradient-to-r from-purple-50 to-indigo-50 border-purple-200">
              <CardHeader><CardTitle className="flex items-center gap-2"><Brain className="h-5 w-5 text-purple-600" /> إنشاء تلقائي / Génération</CardTitle></CardHeader>
              <CardContent>
                <div className="flex gap-2 mb-4 bg-white/60 p-1 rounded-lg border border-purple-200">
                  <button onClick={() => setGenerationMode("ai")} className={`flex-1 text-sm font-medium py-1.5 rounded-md ${generationMode === "ai" ? "bg-purple-600 text-white" : "text-purple-700 hover:bg-purple-100"}`}>🤖 AI ذكي</button>
                  <button onClick={() => setGenerationMode("template")} className={`flex-1 text-sm font-medium py-1.5 rounded-md ${generationMode === "template" ? "bg-purple-600 text-white" : "text-purple-700 hover:bg-purple-100"}`}>📋 قالب جاهز</button>
                </div>
                {generationMode === "ai" ? (
                  <Button onClick={handleAutoGenerate} disabled={analyzing} className="bg-gradient-to-r from-purple-500 to-indigo-600 w-full">
                    <Sparkles className="h-4 w-4 mr-2" /> {analyzing ? "جاري الإنشاء..." : "إنشاء تلقائي / Générer"}
                  </Button>
                ) : (
                  <div className="space-y-3">
                    <select value={selectedTemplateId} onChange={(e) => setSelectedTemplateId(e.target.value)} className="w-full text-sm border rounded-md px-3 py-2 bg-white">
                      {formulaTemplates.map((t) => <option key={t.id} value={t.id}>{t.code} - {t.nameAr}</option>)}
                    </select>
                    <div className="flex items-center gap-2">
                      <label className="text-sm">الكمية الإجمالية:</label>
                      <Input type="number" value={templateTotalKg} onChange={(e) => setTemplateTotalKg(parseFloat(e.target.value) || 0)} className="w-24 text-center" min="0" step="1" /> كغ
                    </div>
                    <Button onClick={handleApplyTemplate} className="bg-gradient-to-r from-purple-500 to-indigo-600 w-full"><Sparkles className="h-4 w-4 mr-2" /> تطبيق القالب</Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-r from-green-50 to-emerald-50 border-green-200">
              <CardHeader><CardTitle className="flex items-center gap-2"><Plus className="h-5 w-5 text-green-600" /> إضافة يدوية</CardTitle></CardHeader>
              <CardContent>
                <Button onClick={() => setShowAddIngredient(true)} variant="outline" className="w-full border-green-300" disabled={feedLibrary.length === 0}><Plus className="h-4 w-4 mr-2" /> إضافة علف</Button>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle className="flex items-center justify-between"><span>3️⃣ الوجبة الحالية / Ration actuelle</span></CardTitle></CardHeader>
            <CardContent>
              {currentRation.length === 0 ? (
                <div className="text-center py-12 text-gray-500"><Calculator className="h-16 w-16 mx-auto mb-4 text-gray-300" /><p>لا توجد مكونات بعد</p></div>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence>
                    {currentRation.map((comp) => {
                      const ingredient = feedLibrary.find(f => f.id === comp.ingredientId)
                      if (!ingredient) return null
                      return (
                        <motion.div key={comp.ingredientId} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
                          <div className="flex-1">
                            <h4 className="font-medium">{ingredient.name}</h4>
                            <p className="text-xs text-blue-700 mt-1">⚖️ الوزن الطازج (as-fed): {formatFreshWeight(comp.quantity, ingredient.dryMatter)}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <QuantityUnitInput quantityKg={comp.quantity} unit={getComponentUnit(comp.ingredientId, comp.quantity, ingredient.type)} onUnitChange={(unit) => setComponentUnits({ ...componentUnits, [comp.ingredientId]: unit })} onQuantityChangeKg={(kg) => handleUpdateQuantity(comp.ingredientId, kg)} />
                            <Button variant="ghost" size="sm" onClick={() => handleRemoveIngredient(comp.ingredientId)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                          </div>
                        </motion.div>
                      )
                    })}
                  </AnimatePresence>
                </div>
              )}
            </CardContent>
          </Card>

          {analysisResult && (
            <Card className={analysisResult.isBalanced ? "border-green-300" : "border-orange-300"}>
              <CardHeader><CardTitle>{analysisResult.isBalanced ? "✅ وجبة متوازنة" : "⚠️ يحتاج تحسين"}</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center p-3 bg-blue-50 rounded"><p className="text-xs">MS</p><p className="text-xl font-bold">{analysisResult.totalDM.toFixed(1)}</p><p className="text-xs">/ {analysisResult.intakeCapacity.toFixed(1)}</p></div>
                  <div className="text-center p-3 bg-green-50 rounded"><p className="text-xs">UFL</p><p className="text-xl font-bold">{analysisResult.totalUFL.toFixed(1)}</p><p className="text-xs">/ {aggregateNeeds.energy.total.toFixed(1)}</p></div>
                  <div className="text-center p-3 bg-purple-50 rounded"><p className="text-xs">PDI</p><p className="text-xl font-bold">{analysisResult.totalPDI.toFixed(0)}</p><p className="text-xs">/ {aggregateNeeds.protein.total.toFixed(0)}</p></div>
                  <div className="text-center p-3 bg-yellow-50 rounded"><p className="text-xs">NDF</p><p className="text-xl font-bold">{analysisResult.totalNDF.toFixed(1)}%</p></div>
                </div>
                {analysisResult.warnings.map((w, i) => <p key={i} className="text-sm text-orange-800 bg-orange-50 p-2 rounded">{w}</p>)}
              </CardContent>
            </Card>
          )}

          {currentRation.length > 0 && (
            <Card className="bg-green-50 border-green-200">
              <CardContent className="p-4 flex gap-4">
                <Input value={rationName} onChange={(e) => setRationName(e.target.value)} placeholder="اسم الوجبة" className="flex-1" />
                <Button onClick={handleSaveRation} disabled={!rationName.trim()} className="bg-green-600"><Save className="mr-2 h-4 w-4"/> حفظ</Button>
              </CardContent>
            </Card>
          )}

          <Dialog open={showAddIngredient} onOpenChange={setShowAddIngredient}>
            <DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>إضافة علف</DialogTitle><DialogDescription>أدخل الكمية الإجمالية للمجموعة</DialogDescription></DialogHeader>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {filteredFeeds.map(feed => (
                  <div key={feed.id} className="flex justify-between items-center p-3 border rounded">
                    <span>{feed.name}</span>
                    <div className="flex gap-2">
                      <QuantityUnitInput quantityKg={ingredientQuantities[feed.id] ?? 1} unit={ingredientUnits[feed.id] || "kg"} onUnitChange={(u) => setIngredientUnits({...ingredientUnits, [feed.id]: u})} onQuantityChangeKg={(kg) => setIngredientQuantities({...ingredientQuantities, [feed.id]: kg})} />
                      <Button size="sm" onClick={() => handleAddIngredient(feed, ingredientQuantities[feed.id] ?? 1)}><Plus className="h-4 w-4"/></Button>
                    </div>
                  </div>
                ))}
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  )
}
