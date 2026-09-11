"use client"

import { useState, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { 
  Moon, Calendar, AlertTriangle, CheckCircle, TrendingUp, 
  Activity, Droplet, Heart, Beef, Zap, Target, Info,
  Bell, Clock, Award, Shield, Thermometer, Scale
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { Cow, FeedIngredient, RationComponent } from "@/types"
import { calculatePreciseNeeds, optimizeRationAI } from "@/lib/advanced-calculations"
import { INRA_STANDARDS, DRY_COW_STANDARDS } from "@/lib/constants"
import { toast } from "@/hooks/use-toast"

interface DryCowManagementProps {
  cows: Cow[]
  feedLibrary: FeedIngredient[]
  setCows: (cows: Cow[]) => void
}

interface DryCowAnalysis {
  cow: Cow
  daysUntilCalving: number
  dryPeriodDays: number
  stage: "early" | "mid" | "close-up" | "overdue"
  stageLabel: string
  targetBCS: number
  currentBCSStatus: "low" | "optimal" | "high"
  energyNeeds: {
    maintenance: number
    pregnancy: number
    total: number
  }
  proteinNeeds: {
    maintenance: number
    pregnancy: number
    total: number
  }
  mineralNeeds: {
    calcium: number
    phosphorus: number
    magnesium: number
    dcad: {
      target: number // mEq/kg MS المستهدف حسب المرحلة
      rangeMin: number
      rangeMax: number
      label: "BACA+" | "BACA-" // موجب (بداية/منتصف الجفاف) أو سالب (Close-up)
    }
  }
  phaseIsManual: boolean // هل المرحلة محددة يدوياً من المربي أو محسوبة تلقائياً من التاريخ
  recommendations: string[]
  alerts: {
    type: "critical" | "warning" | "info"
    message: string
  }[]
  ration: {
    components: Array<{
      name: string
      quantity: number
      unit: string
    }>
    totals: {
      energy: number
      protein: number
      dryMatter: number
      calcium: number
      phosphorus: number
    }
  } | null
}

export function DryCowManagement({ cows, feedLibrary, setCows }: DryCowManagementProps) {
  const [selectedCow, setSelectedCow] = useState<Cow | null>(null)
  const [generatingRation, setGeneratingRation] = useState(false)

  // تصفية الأبقار الجافة فقط
  const dryCows = useMemo(() => {
    return cows.filter(cow => cow.pregnancyStatus === "dry")
  }, [cows])

  // تحليل شامل لكل بقرة جافة
  const dryCowAnalyses = useMemo(() => {
    return dryCows.map(cow => analyzeDryCow(cow, feedLibrary))
  }, [dryCows, feedLibrary])

  // إحصائيات عامة
  const stats = useMemo(() => {
    const total = dryCowAnalyses.length
    const earlyStage = dryCowAnalyses.filter(a => a.stage === "early").length
    const midStage = dryCowAnalyses.filter(a => a.stage === "mid").length
    const closeUpStage = dryCowAnalyses.filter(a => a.stage === "close-up").length
    const overdue = dryCowAnalyses.filter(a => a.stage === "overdue").length
    const criticalBCS = dryCowAnalyses.filter(a => a.currentBCSStatus !== "optimal").length
    const criticalAlerts = dryCowAnalyses.reduce((sum, a) => 
      sum + a.alerts.filter(alert => alert.type === "critical").length, 0
    )

    return {
      total,
      earlyStage,
      midStage,
      closeUpStage,
      overdue,
      criticalBCS,
      criticalAlerts
    }
  }, [dryCowAnalyses])

  // تحكم يدوي: تحديد مرحلة الجفاف يدوياً (بداية الجفاف BACA+ أو Close-up BACA-) بدل الاعتماد فقط على التاريخ
  const handleSetPhase = (cowId: string, phase: "far-off" | "close-up" | null) => {
    setCows(cows.map(c => c.id === cowId ? { ...c, dryPhaseOverride: phase ?? undefined } : c))
    toast({
      title: phase ? "✅ تم تحديث المرحلة يدوياً / Phase mise à jour" : "↩️ رجعت للحساب التلقائي / Retour au calcul automatique",
      description: phase === "close-up" ? "Close-up (BACA-)" : phase === "far-off" ? "بداية الجفاف (BACA+)" : undefined,
      type: "success",
    })
  }

  // توليد وجبة لبقرة محددة
  const handleGenerateRation = (cowId: string) => {
    const cow = cows.find(c => c.id === cowId)
    if (!cow || feedLibrary.length === 0) {
      toast({
        title: "❌ خطأ / Erreur",
        description: "لا توجد أعلاف متوفرة / Aucun aliment disponible",
        type: "error",
      })
      return
    }

    setGeneratingRation(true)
    
    setTimeout(() => {
      try {
        const optimized = optimizeRationAI(cow, feedLibrary, Infinity, {
          preferForage: true,
          maxConcentratePercent: 20 // الأبقار الجافة تحتاج أعلاف خشنة أكثر
        })

        if (optimized.length > 0) {
          toast({
            title: "✅ تم إنشاء الوجبة / Ration générée",
            description: `وجبة خاصة لفترة الجفاف - ${cow.name}`,
            type: "success",
          })
        }
      } catch (error) {
        console.error("Error generating ration:", error)
        toast({
          title: "❌ خطأ / Erreur",
          description: "فشل إنشاء الوجبة",
          type: "error",
        })
      }
      setGeneratingRation(false)
    }, 1500)
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-2"
      >
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
          <Moon className="h-8 w-8 text-indigo-600" />
          إدارة فترة الجفاف / Gestion du Tarissement
        </h1>
        <p className="text-gray-600">
          إدارة متقدمة للأبقار الجافة - بروتوكول INRA 2018 + DCAD
        </p>
      </motion.div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard
          title="المجموع / Total"
          value={stats.total}
          icon={Moon}
          color="from-indigo-500 to-purple-600"
        />
        <StatCard
          title="بداية الجفاف / Début"
          value={stats.earlyStage}
          icon={Calendar}
          color="from-blue-500 to-cyan-600"
        />
        <StatCard
          title="منتصف / Milieu"
          value={stats.midStage}
          icon={Activity}
          color="from-green-500 to-emerald-600"
        />
        <StatCard
          title="تحضير للولادة / Close-up"
          value={stats.closeUpStage}
          icon={Target}
          color="from-orange-500 to-amber-600"
        />
        <StatCard
          title="متأخرة / En retard"
          value={stats.overdue}
          icon={AlertTriangle}
          color="from-red-500 to-rose-600"
        />
        <StatCard
          title="تنبيهات حرجة / Alertes"
          value={stats.criticalAlerts}
          icon={Bell}
          color={stats.criticalAlerts > 0 ? "from-red-500 to-red-600" : "from-gray-400 to-gray-500"}
        />
      </div>

      {/* Main Content */}
      {dryCows.length === 0 ? (
        <Card className="bg-gradient-to-r from-indigo-50 to-purple-50 border-indigo-200">
          <CardContent className="p-12 text-center">
            <Moon className="h-16 w-16 text-indigo-400 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-indigo-900 mb-2">
              لا توجد أبقار في فترة الجفاف
            </h3>
            <p className="text-indigo-700">
              جميع الأبقار في حالة إنتاج أو حامل. عندما تدخل بقرة فترة الجفاف، ستظهر هنا.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 lg:grid-cols-4">
            <TabsTrigger value="overview">نظرة عامة / Vue d'ensemble</TabsTrigger>
            <TabsTrigger value="nutrition">التغذية / Nutrition</TabsTrigger>
            <TabsTrigger value="health">الصحة / Santé</TabsTrigger>
            <TabsTrigger value="protocol">البروتوكول / Protocole</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            {dryCowAnalyses.map((analysis, index) => (
              <DryCowCard
                key={analysis.cow.id}
                analysis={analysis}
                index={index}
                onGenerateRation={handleGenerateRation}
                generatingRation={generatingRation}
                onSetPhase={handleSetPhase}
              />
            ))}
          </TabsContent>

          {/* Nutrition Tab */}
          <TabsContent value="nutrition" className="space-y-4">
            <NutritionGuidelines />
            
            {dryCowAnalyses.map((analysis) => (
              <NutritionCard
                key={analysis.cow.id}
                analysis={analysis}
                onGenerateRation={handleGenerateRation}
                generatingRation={generatingRation}
              />
            ))}
          </TabsContent>

          {/* Health Tab */}
          <TabsContent value="health" className="space-y-4">
            <HealthMonitoring analyses={dryCowAnalyses} />
          </TabsContent>

          {/* Protocol Tab */}
          <TabsContent value="protocol" className="space-y-4">
            <DryingOffProtocol />
            <TransitionRationProtocol />
            <AnionicSaltsProtocol />
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}

// ==========================================
// Helper Functions
// ==========================================

function analyzeDryCow(cow: Cow, feedLibrary: FeedIngredient[]): DryCowAnalysis {
  // حساب عدد الأيام المتبقية للولادة
  const daysUntilCalving = cow.daysPregnant ? 280 - cow.daysPregnant : 60
  const dryPeriodDays = cow.daysPregnant ? cow.daysPregnant - 220 : 0 // افتراض بداية الجفاف عند 220 يوم

  // تحديد المرحلة: يدوياً (لو المربي حددها) أو تلقائياً حسب التاريخ
  let stage: "early" | "mid" | "close-up" | "overdue"
  let stageLabel: string
  const phaseIsManual = !!cow.dryPhaseOverride

  if (cow.dryPhaseOverride === "close-up") {
    stage = "close-up"
    stageLabel = "تحضير للولادة / Close-up (محدد يدوياً)"
  } else if (cow.dryPhaseOverride === "far-off") {
    stage = "early"
    stageLabel = "بداية الجفاف / Far-off (محدد يدوياً)"
  } else if (daysUntilCalving < 0) {
    stage = "overdue"
    stageLabel = "متأخرة عن الولادة / Vêlage en retard"
  } else if (daysUntilCalving <= 21) {
    stage = "close-up"
    stageLabel = "تحضير للولادة / Close-up (≤21j)"
  } else if (daysUntilCalving <= 40) {
    stage = "mid"
    stageLabel = "منتصف الجفاف / Milieu (22-40j)"
  } else {
    stage = "early"
    stageLabel = "بداية الجفاف / Début (>40j)"
  }

  // حالة الجسم المثالية
  let targetBCS: number
  if (stage === "close-up") {
    targetBCS = DRY_COW_STANDARDS.TARGET_BCS.CLOSE_UP
  } else {
    targetBCS = DRY_COW_STANDARDS.TARGET_BCS.FAR_OFF
  }

  // تقييم حالة الجسم الحالية
  let currentBCSStatus: "low" | "optimal" | "high"
  if (cow.bodyConditionScore < targetBCS - 0.5) {
    currentBCSStatus = "low"
  } else if (cow.bodyConditionScore > targetBCS + 0.5) {
    currentBCSStatus = "high"
  } else {
    currentBCSStatus = "optimal"
  }

  // حساب الاحتياجات
  const needs = calculatePreciseNeeds(cow)

  // احتياجات المعادن مع BACA (DCAD) - يختلف الهدف جذرياً بين المرحلتين
  const isCloseUp = stage === "close-up"
  const mineralNeeds = {
    calcium: DRY_COW_STANDARDS.MINERALS.CALCIUM[isCloseUp ? "CLOSE_UP" : "FAR_OFF"],
    phosphorus: DRY_COW_STANDARDS.MINERALS.PHOSPHORUS[isCloseUp ? "CLOSE_UP" : "FAR_OFF"],
    magnesium: DRY_COW_STANDARDS.MINERALS.MAGNESIUM[isCloseUp ? "CLOSE_UP" : "FAR_OFF"],
    dcad: isCloseUp
      ? {
          target: DRY_COW_STANDARDS.DCAD.CLOSE_UP_TARGET,
          rangeMin: DRY_COW_STANDARDS.DCAD.RANGE_MIN,
          rangeMax: DRY_COW_STANDARDS.DCAD.RANGE_MAX,
          label: "BACA-" as const,
        }
      : {
          target: DRY_COW_STANDARDS.DCAD.FAR_OFF_TARGET,
          rangeMin: DRY_COW_STANDARDS.DCAD.FAR_OFF_RANGE_MIN,
          rangeMax: DRY_COW_STANDARDS.DCAD.FAR_OFF_RANGE_MAX,
          label: "BACA+" as const,
        },
  }

  // توصيات
  const recommendations: string[] = []
  const alerts: Array<{ type: "critical" | "warning" | "info"; message: string }> = []

  // التوصيات حسب المرحلة
  if (stage === "early") {
    recommendations.push("🟢 بداية الجفاف (BACA+) - راحة وتعافي")
    recommendations.push("• وجبة منخفضة الطاقة (80-85% من احتياجات الذات)")
    recommendations.push("• أعلاف خشنة عالية الجودة (دريس برسيم، سيلاج عشب)")
    recommendations.push(`• هدف BACA+ (DCAD موجب): ${mineralNeeds.dcad.rangeMin} إلى +${mineralNeeds.dcad.rangeMax} mEq/kg MS - لا حاجة لأملاح أنيونية بهذي المرحلة`)
    recommendations.push("• تجنب السمنة - هدف BCS: " + targetBCS)
    recommendations.push("• مساحة واسعة للحركة")
    recommendations.push("• مياه نظيفة متوفرة دائماً")
  } else if (stage === "mid") {
    recommendations.push("🟡 منتصف الجفاف (BACA+) - حفاظ على الحالة")
    recommendations.push("• استمرار الوجبة منخفضة الطاقة")
    recommendations.push(`• هدف BACA+ (DCAD موجب): ${mineralNeeds.dcad.rangeMin} إلى +${mineralNeeds.dcad.rangeMax} mEq/kg MS`)
    recommendations.push("• مراقبة حالة الجسم أسبوعياً")
    recommendations.push("• تحضير لمرحلة Close-up (BACA-)")
    recommendations.push("• فحص صحي شامل")
  } else if (stage === "close-up") {
    recommendations.push("🔴 تحضير للولادة (BACA-) - مرحلة حرجة!")
    recommendations.push("• ابدأ ration de transition (3 أسابيع قبل الولادة)")
    recommendations.push(`• أضف أملاح أنيونية - هدف BACA- (DCAD سالب): ${mineralNeeds.dcad.rangeMin} إلى ${mineralNeeds.dcad.rangeMax} mEq/kg MS`)
    recommendations.push("• زيادة تدريجية للمركزات (0.5 كغ كل 3 أيام)")
    recommendations.push("• مراقبة يومية: شهية، درجة حرارة، حركة")
    recommendations.push("• هدف: pH بول 6.0-6.5 (مؤشر BACA/DCAD فعال)")
    recommendations.push("• مكملات: فيتامين E (1000 IU)، سيلينيوم (3 mg)")
    recommendations.push("• تجهيز مكان الولادة")
  } else {
    recommendations.push("⚠️ متأخرة عن الولادة!")
    recommendations.push("• مراقبة مكثفة 24/7")
    recommendations.push("• استدعاء البيطري فوراً")
    recommendations.push("• تحضير للتدخل إذا لزم")
  }

  // التنبيهات
  if (stage === "overdue") {
    alerts.push({
      type: "critical",
      message: `متأخرة ${Math.abs(daysUntilCalving)} يوم عن موعد الولادة المتوقع!`
    })
  }

  if (stage === "close-up" && daysUntilCalving <= 7) {
    alerts.push({
      type: "critical",
      message: `الولادة خلال ${daysUntilCalving} أيام - مراقبة مكثفة!`
    })
  }

  if (currentBCSStatus === "low") {
    alerts.push({
      type: "warning",
      message: `حالة جسم منخفضة (${cow.bodyConditionScore}) - الهدف: ${targetBCS}`
    })
    recommendations.push("⚠️ زيادة الطاقة تدريجياً لرفع حالة الجسم")
  } else if (currentBCSStatus === "high") {
    alerts.push({
      type: "warning",
      message: `حالة جسم عالية (${cow.bodyConditionScore}) - الهدف: ${targetBCS}`
    })
    recommendations.push("⚠️ تقليل الطاقة لتجنب السمنة ومشاكل الولادة")
  }

  if (stage === "close-up") {
    alerts.push({
      type: "info",
      message: "ابدأ بروتوكول الأنيونات الآن إذا لم يتم البدء"
    })
  }

  // توليد وجبة مقترحة
  let ration: DryCowAnalysis["ration"] = null
  if (feedLibrary.length > 0) {
    try {
      const components = optimizeRationAI(cow, feedLibrary)
      if (components.length > 0) {
        let totalEnergy = 0
        let totalProtein = 0
        let totalDM = 0
        let totalCalcium = 0
        let totalPhosphorus = 0

        const rationComponents = components.map(comp => {
          const ingredient = feedLibrary.find(f => f.id === comp.ingredientId)
          if (!ingredient) return null

          totalEnergy += ingredient.ufl * comp.quantity
          totalProtein += ingredient.digestibleProtein * comp.quantity
          totalDM += comp.quantity
          totalCalcium += ingredient.calcium * comp.quantity
          totalPhosphorus += ingredient.phosphorus * comp.quantity

          let quantity = comp.quantity
          let unit = "kg"
          if (quantity < 1) {
            quantity = quantity * 1000
            unit = "g"
          }

          return {
            name: ingredient.name,
            quantity: parseFloat(quantity.toFixed(quantity < 1 ? 0 : 1)),
            unit: unit
          }
        }).filter(Boolean) as Array<{name: string, quantity: number, unit: string}>

        ration = {
          components: rationComponents,
          totals: {
            energy: parseFloat(totalEnergy.toFixed(1)),
            protein: parseFloat(totalProtein.toFixed(0)),
            dryMatter: parseFloat(totalDM.toFixed(1)),
            calcium: parseFloat(totalCalcium.toFixed(1)),
            phosphorus: parseFloat(totalPhosphorus.toFixed(1))
          }
        }
      }
    } catch (error) {
      console.error("Error generating ration:", error)
    }
  }

  return {
    cow,
    daysUntilCalving,
    dryPeriodDays,
    stage,
    stageLabel,
    targetBCS,
    currentBCSStatus,
    energyNeeds: needs.energy,
    proteinNeeds: needs.protein,
    mineralNeeds,
    recommendations,
    alerts,
    ration,
    phaseIsManual
  }
}

// ==========================================
// Sub-Components
// ==========================================

function StatCard({ title, value, icon: Icon, color }: {
  title: string
  value: number
  icon: React.ComponentType<{ className?: string }>
  color: string
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ scale: 1.05 }}
    >
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col items-center text-center gap-2">
            <div className={`h-10 w-10 rounded-lg bg-gradient-to-br ${color} flex items-center justify-center`}>
              <Icon className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{value}</p>
              <p className="text-xs text-gray-600">{title}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

function DryCowCard({ analysis, index, onGenerateRation, generatingRation, onSetPhase }: {
  analysis: DryCowAnalysis
  index: number
  onGenerateRation: (cowId: string) => void
  generatingRation: boolean
  onSetPhase: (cowId: string, phase: "far-off" | "close-up" | null) => void
}) {
  const stageColors = {
    early: "from-blue-500 to-cyan-600",
    mid: "from-green-500 to-emerald-600",
    "close-up": "from-orange-500 to-amber-600",
    overdue: "from-red-500 to-rose-600"
  }

  const bcsColors = {
    low: "text-orange-600 bg-orange-100",
    optimal: "text-green-600 bg-green-100",
    high: "text-red-600 bg-red-100"
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
    >
      <Card className={`border-l-4 ${
        analysis.stage === "overdue" ? "border-red-500" :
        analysis.stage === "close-up" ? "border-orange-500" :
        analysis.stage === "mid" ? "border-green-500" :
        "border-blue-500"
      }`}>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <CardTitle className="flex items-center gap-3 mb-3">
                <Moon className="h-6 w-6 text-indigo-600" />
                {analysis.cow.name} ({analysis.cow.earTag})
              </CardTitle>
              <div className="flex flex-wrap gap-2">
                <Badge className={`bg-gradient-to-r ${stageColors[analysis.stage]} text-white`}>
                  {analysis.stageLabel}
                </Badge>
                <Badge variant="outline">
                  <Calendar className="h-3 w-3 mr-1" />
                  {analysis.daysUntilCalving > 0 
                    ? `${analysis.daysUntilCalving} يوم للولادة`
                    : `متأخرة ${Math.abs(analysis.daysUntilCalving)} يوم`}
                </Badge>
                <Badge className={bcsColors[analysis.currentBCSStatus]}>
                  <Scale className="h-3 w-3 mr-1" />
                  BCS: {analysis.cow.bodyConditionScore} / {analysis.targetBCS}
                </Badge>
                {analysis.phaseIsManual && (
                  <Badge variant="outline" className="border-indigo-400 text-indigo-700">
                    ✋ محدد يدوياً
                  </Badge>
                )}
              </div>

              {/* تحكم يدوي بالمرحلة - يؤثر مباشرة على هدف BACA+ / BACA- */}
              <div className="flex flex-wrap gap-2 mt-3">
                <span className="text-xs text-gray-500 self-center">تحديد المرحلة يدوياً:</span>
                <Button
                  size="sm"
                  variant={analysis.cow.dryPhaseOverride === "far-off" ? "default" : "outline"}
                  className={analysis.cow.dryPhaseOverride === "far-off" ? "bg-blue-600 hover:bg-blue-700" : ""}
                  onClick={() => onSetPhase(analysis.cow.id, "far-off")}
                >
                  بداية الجفاف (BACA+)
                </Button>
                <Button
                  size="sm"
                  variant={analysis.cow.dryPhaseOverride === "close-up" ? "default" : "outline"}
                  className={analysis.cow.dryPhaseOverride === "close-up" ? "bg-orange-600 hover:bg-orange-700" : ""}
                  onClick={() => onSetPhase(analysis.cow.id, "close-up")}
                >
                  Close-up (BACA-)
                </Button>
                {analysis.phaseIsManual && (
                  <Button size="sm" variant="ghost" onClick={() => onSetPhase(analysis.cow.id, null)}>
                    ↩️ تلقائي حسب التاريخ
                  </Button>
                )}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Alerts */}
          {analysis.alerts.length > 0 && (
            <div className="space-y-2">
              <AnimatePresence>
                {analysis.alerts.map((alert, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className={`flex items-start gap-2 p-3 rounded-lg ${
                      alert.type === "critical" ? "bg-red-50 border-l-4 border-red-500" :
                      alert.type === "warning" ? "bg-orange-50 border-l-4 border-orange-500" :
                      "bg-blue-50 border-l-4 border-blue-500"
                    }`}
                  >
                    {alert.type === "critical" ? (
                      <AlertTriangle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                    ) : alert.type === "warning" ? (
                      <AlertTriangle className="h-5 w-5 text-orange-600 flex-shrink-0 mt-0.5" />
                    ) : (
                      <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    )}
                    <p className={`text-sm font-medium ${
                      alert.type === "critical" ? "text-red-900" :
                      alert.type === "warning" ? "text-orange-900" :
                      "text-blue-900"
                    }`}>
                      {alert.message}
                    </p>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}

          {/* Nutritional Needs */}
          <div className="grid md:grid-cols-3 gap-4">
            <div className="bg-gradient-to-br from-blue-50 to-cyan-50 p-4 rounded-lg border border-blue-200">
              <div className="flex items-center gap-2 mb-2">
                <Zap className="h-4 w-4 text-blue-600" />
                <h4 className="font-bold text-blue-900">الطاقة / Énergie</h4>
              </div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">الذات:</span>
                  <span className="font-medium">{analysis.energyNeeds.maintenance.toFixed(1)} UFL</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">الحمل:</span>
                  <span className="font-medium">{analysis.energyNeeds.pregnancy.toFixed(1)} UFL</span>
                </div>
                <div className="flex justify-between border-t pt-1">
                  <span className="font-bold text-blue-900">المجموع:</span>
                  <span className="font-bold text-blue-900">{analysis.energyNeeds.total.toFixed(1)} UFL</span>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-pink-50 p-4 rounded-lg border border-purple-200">
              <div className="flex items-center gap-2 mb-2">
                <Beef className="h-4 w-4 text-purple-600" />
                <h4 className="font-bold text-purple-900">البروتين / Protéines</h4>
              </div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">الذات:</span>
                  <span className="font-medium">{analysis.proteinNeeds.maintenance.toFixed(0)} g</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">الحمل:</span>
                  <span className="font-medium">{analysis.proteinNeeds.pregnancy.toFixed(0)} g</span>
                </div>
                <div className="flex justify-between border-t pt-1">
                  <span className="font-bold text-purple-900">المجموع:</span>
                  <span className="font-bold text-purple-900">{analysis.proteinNeeds.total.toFixed(0)} g PDI</span>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-cyan-50 to-teal-50 p-4 rounded-lg border border-cyan-200">
              <div className="flex items-center gap-2 mb-2">
                <Droplet className="h-4 w-4 text-cyan-600" />
                <h4 className="font-bold text-cyan-900">المعادن / Minéraux</h4>
              </div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Ca:</span>
                  <span className="font-medium">{analysis.mineralNeeds.calcium.toFixed(1)} g</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">P:</span>
                  <span className="font-medium">{analysis.mineralNeeds.phosphorus.toFixed(1)} g</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Mg:</span>
                  <span className="font-medium">{analysis.mineralNeeds.magnesium.toFixed(1)} g</span>
                </div>
                <div className="flex justify-between border-t pt-1">
                  <span className="font-bold text-cyan-900">
                    {analysis.mineralNeeds.dcad.label} (DCAD):
                  </span>
                  <span
                    className={`font-bold ${
                      analysis.mineralNeeds.dcad.label === "BACA-" ? "text-orange-700" : "text-blue-700"
                    }`}
                  >
                    {analysis.mineralNeeds.dcad.target > 0 ? "+" : ""}
                    {analysis.mineralNeeds.dcad.target} mEq/kg
                  </span>
                </div>
                <p className="text-xs text-gray-500">
                  النطاق: {analysis.mineralNeeds.dcad.rangeMin > 0 ? "+" : ""}
                  {analysis.mineralNeeds.dcad.rangeMin} إلى {analysis.mineralNeeds.dcad.rangeMax > 0 ? "+" : ""}
                  {analysis.mineralNeeds.dcad.rangeMax} mEq/kg MS
                </p>
              </div>
            </div>
          </div>

          {/* Recommendations */}
          <div className="bg-gradient-to-r from-indigo-50 to-purple-50 p-4 rounded-lg border border-indigo-200">
            <h4 className="font-bold text-indigo-900 mb-3 flex items-center gap-2">
              <Target className="h-4 w-4" />
              التوصيات / Recommandations
            </h4>
            <ul className="space-y-2">
              {analysis.recommendations.map((rec, idx) => (
                <li key={idx} className="text-sm text-indigo-800 flex items-start gap-2">
                  <span className="text-indigo-600 flex-shrink-0">•</span>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Suggested Ration */}
          {analysis.ration && (
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-4 rounded-lg border border-green-200">
              <h4 className="font-bold text-green-900 mb-3 flex items-center gap-2">
                <Activity className="h-4 w-4" />
                الوجبة المقترحة / Ration suggérée
              </h4>
              <div className="space-y-3">
                <div className="space-y-2">
                  {analysis.ration.components.map((comp, idx) => (
                    <div key={idx} className="flex justify-between items-center p-2 bg-white rounded">
                      <span className="text-sm font-medium text-gray-800">{comp.name}</span>
                      <span className="text-sm font-bold text-green-700">
                        {comp.quantity} {comp.unit}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-green-200">
                  <div className="text-center">
                    <p className="text-xs text-gray-600">UFL</p>
                    <p className="font-bold text-green-900">{analysis.ration.totals.energy}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-gray-600">PDI (g)</p>
                    <p className="font-bold text-green-900">{analysis.ration.totals.protein}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-gray-600">MS (kg)</p>
                    <p className="font-bold text-green-900">{analysis.ration.totals.dryMatter}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}

function NutritionCard({ analysis, onGenerateRation, generatingRation }: {
  analysis: DryCowAnalysis
  onGenerateRation: (cowId: string) => void
  generatingRation: boolean
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>{analysis.cow.name} - {analysis.stageLabel}</span>
          <Button
            onClick={() => onGenerateRation(analysis.cow.id)}
            disabled={generatingRation}
            size="sm"
            className="bg-green-600"
          >
            {generatingRation ? "جاري الإنشاء..." : "إنشاء وجبة / Générer"}
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {analysis.ration ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-blue-50 p-3 rounded-lg text-center">
                <p className="text-xs text-gray-600">الطاقة / UFL</p>
                <p className="text-xl font-bold text-blue-900">{analysis.ration.totals.energy}</p>
                <p className="text-xs text-gray-500">/ {analysis.energyNeeds.total.toFixed(1)}</p>
              </div>
              <div className="bg-purple-50 p-3 rounded-lg text-center">
                <p className="text-xs text-gray-600">البروتين / PDI</p>
                <p className="text-xl font-bold text-purple-900">{analysis.ration.totals.protein}</p>
                <p className="text-xs text-gray-500">/ {analysis.proteinNeeds.total.toFixed(0)} g</p>
              </div>
              <div className="bg-green-50 p-3 rounded-lg text-center">
                <p className="text-xs text-gray-600">المادة الجافة / MS</p>
                <p className="text-xl font-bold text-green-900">{analysis.ration.totals.dryMatter}</p>
                <p className="text-xs text-gray-500">kg/jour</p>
              </div>
              <div className="bg-cyan-50 p-3 rounded-lg text-center">
                <p className="text-xs text-gray-600">الكالسيوم / Ca</p>
                <p className="text-xl font-bold text-cyan-900">{analysis.ration.totals.calcium}</p>
                <p className="text-xs text-gray-500">/ {analysis.mineralNeeds.calcium.toFixed(1)} g</p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-medium text-gray-900">المكونات / Composants:</h4>
              {analysis.ration.components.map((comp, idx) => (
                <div key={idx} className="flex justify-between p-2 bg-gray-50 rounded">
                  <span className="text-sm">{comp.name}</span>
                  <span className="font-medium">{comp.quantity} {comp.unit}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <p>لا توجد وجبة محسوبة بعد</p>
            <Button
              onClick={() => onGenerateRation(analysis.cow.id)}
              disabled={generatingRation}
              className="mt-4"
            >
              إنشاء وجبة / Générer ration
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function NutritionGuidelines() {
  return (
    <Card className="bg-gradient-to-r from-green-50 to-emerald-50 border-green-200">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Info className="h-5 w-5 text-green-600" />
          المبادئ التوجيهية للتغذية / Directives nutritionnelles
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-lg border border-green-200">
            <h4 className="font-bold text-green-900 mb-2">بداية الجفاف ({'>'}40j)</h4>
            <ul className="text-sm text-green-800 space-y-1">
              <li>• طاقة منخفضة: 80-85% من احتياجات الذات</li>
              <li>• أعلاف خشنة عالية الجودة</li>
              <li>• تجنب السمنة</li>
              <li>• BCS هدف: 3.5</li>
            </ul>
          </div>
          <div className="bg-white p-4 rounded-lg border border-green-200">
            <h4 className="font-bold text-green-900 mb-2">منتصف الجفاف (22-40j)</h4>
            <ul className="text-sm text-green-800 space-y-1">
              <li>• استمرار الوجبة منخفضة الطاقة</li>
              <li>• مراقبة BCS أسبوعياً</li>
              <li>• تحضير لمرحلة Close-up</li>
              <li>• فحص صحي</li>
            </ul>
          </div>
          <div className="bg-white p-4 rounded-lg border border-orange-200">
            <h4 className="font-bold text-orange-900 mb-2">Close-up (≤21j)</h4>
            <ul className="text-sm text-orange-800 space-y-1">
              <li>• ration de transition</li>
              <li>• أنيونات (DCAD سالب)</li>
              <li>• زيادة تدريجية للمركزات</li>
              <li>• مراقبة pH البول</li>
            </ul>
          </div>
        </div>

        <div className="bg-blue-50 border-l-4 border-blue-600 p-4 rounded">
          <p className="text-sm text-blue-900">
            <strong>ملاحظة مهمة:</strong> فترة الجفاف المثالية هي 60 يوم. فترات أقصر (&lt;45 يوم) أو أطول ({'>'}70 يوم) تزيد من مخاطر المشاكل الأيضية.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

function HealthMonitoring({ analyses }: { analyses: DryCowAnalysis[] }) {
  const criticalCows = analyses.filter(a => a.alerts.some(alert => alert.type === "critical"))
  const warningCows = analyses.filter(a => a.alerts.some(alert => alert.type === "warning"))

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-r from-red-50 to-rose-50 border-red-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-600" />
            حالات حرجة / Cas critiques ({criticalCows.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {criticalCows.length === 0 ? (
            <p className="text-center py-4 text-gray-500">لا توجد حالات حرجة ✓</p>
          ) : (
            <div className="space-y-3">
              {criticalCows.map(analysis => (
                <div key={analysis.cow.id} className="bg-white p-4 rounded-lg border-l-4 border-red-500">
                  <h4 className="font-bold text-red-900 mb-2">
                    {analysis.cow.name} ({analysis.cow.earTag})
                  </h4>
                  <div className="space-y-1">
                    {analysis.alerts
                      .filter(alert => alert.type === "critical")
                      .map((alert, idx) => (
                        <p key={idx} className="text-sm text-red-800">• {alert.message}</p>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-gradient-to-r from-orange-50 to-amber-50 border-orange-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-orange-600" />
            تحذيرات / Avertissements ({warningCows.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {warningCows.length === 0 ? (
            <p className="text-center py-4 text-gray-500">لا توجد تحذيرات ✓</p>
          ) : (
            <div className="space-y-3">
              {warningCows.map(analysis => (
                <div key={analysis.cow.id} className="bg-white p-4 rounded-lg border-l-4 border-orange-500">
                  <h4 className="font-bold text-orange-900 mb-2">
                    {analysis.cow.name} ({analysis.cow.earTag})
                  </h4>
                  <div className="space-y-1">
                    {analysis.alerts
                      .filter(alert => alert.type === "warning")
                      .map((alert, idx) => (
                        <p key={idx} className="text-sm text-orange-800">• {alert.message}</p>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-gradient-to-r from-blue-50 to-cyan-50 border-blue-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Heart className="h-5 w-5 text-blue-600" />
            مراقبة صحية يومية / Surveillance quotidienne
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h4 className="font-bold text-blue-900">المراقبة العامة:</h4>
              <ul className="text-sm text-blue-800 space-y-1">
                <li>✓ الشهية والاستهلاك</li>
                <li>✓ الحركة والنشاط</li>
                <li>✓ درجة الحرارة (طبيعي: 38-39°C)</li>
                <li>✓ التنفس (طبيعي: 15-30/min)</li>
                <li>✓ الاجترار (8-10 ساعات/يوم)</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-bold text-blue-900">Close-up (≤21j):</h4>
              <ul className="text-sm text-blue-800 space-y-1">
                <li>✓ pH البول (هدف: 6.0-6.5)</li>
                <li>✓ علامات الولادة</li>
                <li>✓ الوذمة (تورم الضرع)</li>
                <li>✓ الإفرازات المهبلية</li>
                <li>✓ استرخاء الأربطة</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function DryingOffProtocol() {
  return (
    <Card className="bg-gradient-to-r from-indigo-50 to-purple-50 border-indigo-200">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-indigo-600" />
          بروتوكول التجفيف / Protocole de tarissement
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-white p-4 rounded-lg border border-indigo-200">
          <h4 className="font-bold text-indigo-900 mb-3">متى نجفف البقرة؟</h4>
          <ul className="text-sm text-indigo-800 space-y-2">
            <li>• عند 220 يوم من الحمل (60 يوم قبل الولادة المتوقعة)</li>
            <li>• عندما يصل الإنتاج إلى أقل من 15 لتر/يوم</li>
            <li>• حالة جسم مثالية: 3.0-3.5</li>
          </ul>
        </div>

        <div className="bg-white p-4 rounded-lg border border-indigo-200">
          <h4 className="font-bold text-indigo-900 mb-3">طريقة التجفيف:</h4>
          <div className="space-y-3">
            <div>
              <p className="font-medium text-indigo-900 mb-1">1. التجفيف المفاجئ (Arrêt brutal):</p>
              <ul className="text-sm text-indigo-800 space-y-1 ml-4">
                <li>• إيقاف الحلب فوراً</li>
                <li>• حقن المضاد الحيوي داخل الضرع (كل ربع)</li>
                <li>• حقن مانع للتسرب (teat sealer)</li>
                <li>• تقليل الطاقة والماء لمدة 3-5 أيام</li>
              </ul>
            </div>
            <div>
              <p className="font-medium text-indigo-900 mb-1">2. التجفيف التدريجي (Arrêt progressif):</p>
              <ul className="text-sm text-indigo-800 space-y-1 ml-4">
                <li>• تقليل عدد الحلبات (2 → 1 → 0)</li>
                <li>• تقليل المركزات تدريجياً</li>
                <li>• مدة: 7-10 أيام</li>
                <li>• أقل شيوعاً</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="bg-orange-50 border-l-4 border-orange-600 p-4 rounded">
          <p className="text-sm text-orange-900">
            <strong>⚠️ مهم جداً:</strong> استخدام المضادات الحيوية عند التجفيف يقلل من التهابات الضرع بنسبة 70%. استشر البيطري لاختيار المنتج المناسب.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

function TransitionRationProtocol() {
  return (
    <Card className="bg-gradient-to-r from-orange-50 to-amber-50 border-orange-200">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-orange-600" />
          وجبة التحضير (Close-up) / Ration de transition
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-white p-4 rounded-lg border border-orange-200">
          <h4 className="font-bold text-orange-900 mb-3">الأهداف:</h4>
          <ul className="text-sm text-orange-800 space-y-2">
            <li>• تحضير الكرش للوجبة عالية الطاقة بعد الولادة</li>
            <li>• تحفيز الشهية والاستهلاك</li>
            <li>• الوقاية من حمى الحليب (بروتوكول DCAD)</li>
            <li>• تقوية المناعة</li>
          </ul>
        </div>

        <div className="bg-white p-4 rounded-lg border border-orange-200">
          <h4 className="font-bold text-orange-900 mb-3">التركيبة:</h4>
          <div className="space-y-2 text-sm text-orange-800">
            <p><strong>الأعلاف الخشنة (50-60%):</strong></p>
            <ul className="ml-4 space-y-1">
              <li>• سيلاج ذرة: 8-10 كغ MS</li>
              <li>• دريس برسيم: 2-3 كغ MS</li>
            </ul>
            <p className="mt-2"><strong>المركزات (40-50%):</strong></p>
            <ul className="ml-4 space-y-1">
              <li>• مركز طاقي (ذرة/شعير): 2-3 كغ</li>
              <li>• مركز بروتيني (صويا): 0.5-1 كغ</li>
            </ul>
            <p className="mt-2"><strong>المكملات:</strong></p>
            <ul className="ml-4 space-y-1">
              <li>• أملاح أنيونية: 150-200 غ/يوم</li>
              <li>• مكمل معدني CMV: 100-150 غ</li>
              <li>• فيتامين E: 1000 IU/يوم</li>
              <li>• سيلينيوم: 3 mg/يوم</li>
            </ul>
          </div>
        </div>

        <div className="bg-blue-50 border-l-4 border-blue-600 p-4 rounded">
          <p className="text-sm text-blue-900">
            <strong>💡 نصيحة:</strong> ابدأ وجبة التحضير قبل 21 يوم من الولادة المتوقعة. زيادة المركزات تدريجياً (0.5 كغ كل 3 أيام) لتجنب الحماض.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

function AnionicSaltsProtocol() {
  return (
    <Card className="bg-gradient-to-r from-cyan-50 to-teal-50 border-cyan-200">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Droplet className="h-5 w-5 text-cyan-600" />
          بروتوكول الأنيونات (DCAD) / Protocole des sels anioniques
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-white p-4 rounded-lg border border-cyan-200">
          <h4 className="font-bold text-cyan-900 mb-3">ما هو BACA (DCAD)؟</h4>
          <p className="text-sm text-cyan-800 mb-2">
            <strong>BACA / DCAD (Balance Alimentaire Cations-Anions)</strong> = (Na + K) - (Cl + S)
          </p>
          <p className="text-sm text-cyan-800">
            هو مقياس لتوازن الشوارد في الوجبة. يختلف الهدف جذرياً بين مرحلتي الجفاف:
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-blue-50 p-4 rounded-lg border border-blue-300">
            <h4 className="font-bold text-blue-900 mb-2">🔵 BACA+ (بداية/منتصف الجفاف)</h4>
            <p className="text-sm text-blue-800 mb-2">
              نطاق محايد إلى موجب، لا حاجة لأملاح أنيونية بهذي المرحلة - الوجبة عادية.
            </p>
            <div className="flex justify-between items-center p-2 bg-white rounded">
              <span className="text-sm">الهدف:</span>
              <span className="font-bold text-blue-900">
                +{DRY_COW_STANDARDS.DCAD.FAR_OFF_RANGE_MIN} إلى +{DRY_COW_STANDARDS.DCAD.FAR_OFF_RANGE_MAX} mEq/kg MS
              </span>
            </div>
          </div>
          <div className="bg-orange-50 p-4 rounded-lg border border-orange-300">
            <h4 className="font-bold text-orange-900 mb-2">🟠 BACA- (Close-up، آخر 21 يوم)</h4>
            <p className="text-sm text-orange-800 mb-2">
              سالب لتحميض الدم بشكل خفيف، يحفز تعبئة الكالسيوم من العظام ويقي من حمى الحليب.
            </p>
            <div className="flex justify-between items-center p-2 bg-white rounded">
              <span className="text-sm">الهدف:</span>
              <span className="font-bold text-orange-900">
                {DRY_COW_STANDARDS.DCAD.RANGE_MIN} إلى {DRY_COW_STANDARDS.DCAD.RANGE_MAX} mEq/kg MS
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-cyan-200">
          <h4 className="font-bold text-cyan-900 mb-3">أهداف إضافية (مرحلة Close-up):</h4>
          <div className="space-y-2 text-sm text-cyan-800">
            <div className="flex justify-between items-center p-2 bg-cyan-50 rounded">
              <span>pH البول المستهدف:</span>
              <span className="font-bold">6.0 - 6.5</span>
            </div>
            <div className="flex justify-between items-center p-2 bg-cyan-50 rounded">
              <span>مدة البروتوكول:</span>
              <span className="font-bold">14-21 يوم قبل الولادة</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-cyan-200">
          <h4 className="font-bold text-cyan-900 mb-3">المنتجات التجارية:</h4>
          <ul className="text-sm text-cyan-800 space-y-2">
            <li>• <strong>SoyChlor®:</strong> 150-200 g/jour</li>
            <li>• <strong>Animate®:</strong> 150-200 g/jour</li>
            <li>• <strong>BioChlo r®:</strong> 150-200 g/jour</li>
            <li>• <strong>أو خليط:</strong> كلوريد الأمونيوم (NH4Cl) + كبريتات الكالسيوم (CaSO4)</li>
          </ul>
        </div>

        <div className="bg-white p-4 rounded-lg border border-cyan-200">
          <h4 className="font-bold text-cyan-900 mb-3">المراقبة:</h4>
          <div className="space-y-2 text-sm text-cyan-800">
            <p><strong>1. قياس pH البول:</strong></p>
            <ul className="ml-4 space-y-1">
              <li>• استخدم شرائط pH</li>
              <li>• قس يومياً في نفس الوقت</li>
              <li>• الهدف: 6.0-6.5</li>
              <li>• إذا pH {'>'}  7.0 → زد الأنيونات</li>
              <li>• إذا pH &lt; 5.5 → قلل الأنيونات</li>
            </ul>
            <p className="mt-2"><strong>2. مراقبة الشهية:</strong></p>
            <ul className="ml-4 space-y-1">
              <li>• الأنيونات طعمها مر، قد تقلل الاستهلاك</li>
              <li>• أضف دبس (50-100 g) لتحسين الاستساغة</li>
            </ul>
          </div>
        </div>

        <div className="bg-green-50 border-l-4 border-green-600 p-4 rounded">
          <p className="text-sm text-green-900">
            <strong>✅ الفوائد المثبتة علمياً:</strong> بروتوكول DCAD يقلل من حمى الحليب بنسبة 60-70%، ويحسن صحة الأيض، ويزيد الإنتاج في بداية الحلابة بـ 2-4 لتر/يوم.
          </p>
        </div>

        <div className="bg-red-50 border-l-4 border-red-600 p-4 rounded">
          <p className="text-sm text-red-900">
            <strong>⚠️ تحذير:</strong> لا تستخدم الأنيونات إلا في آخر 21 يوم قبل الولادة. استخدامها لفترة أطول قد يسبب مشاكل صحية. استشر أخصائي تغذية أو بيطري.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
