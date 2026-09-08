"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { 
  Brain, Sparkles, TrendingUp, AlertTriangle, Lightbulb, 
  Target, Activity 
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { Cow, Ration, FeedIngredient, AIRecommendation } from "@/types"
import { calculatePreciseNeeds, getLactationStage, analyzeNutritionalGaps } from "@/lib/advanced-calculations"
import { toast } from "@/hooks/use-toast"
import { INRA_STANDARDS } from "@/lib/constants"

interface AIAssistantProps {
  cows: Cow[]
  rations: Ration[]
  feedLibrary: FeedIngredient[]
}

interface HerdAnalysis {
  totalCows: number
  avgMilk: number
  avgBCS: number
  earlyLactation: number
  midLactation: number
  lateLactation: number
  dry: number
  highProducers: number
  lowProducers: number
  criticalBCS: number
}

export function AIAssistant({ cows, rations, feedLibrary }: AIAssistantProps) {
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([])
  const [analyzing, setAnalyzing] = useState(false)
  const [herdAnalysis, setHerdAnalysis] = useState<HerdAnalysis | null>(null)

  const generateAdvancedRecommendations = () => {
    if (cows.length === 0) {
      toast({
        title: "⚠️ لا توجد أبقار / Aucune vache",
        description: "أضف أبقار أولاً لتحليل القطيع",
        type: "error",
      })
      return
    }

    setAnalyzing(true)
    
    setTimeout(() => {
      try {
        const newRecommendations: AIRecommendation[] = []
        const herdStats: HerdAnalysis = {
          totalCows: cows.length,
          avgMilk: 0,
          avgBCS: 0,
          earlyLactation: 0,
          midLactation: 0,
          lateLactation: 0,
          dry: 0,
          highProducers: 0,
          lowProducers: 0,
          criticalBCS: 0,
        }

        // تحليل القطيع
        cows.forEach((cow) => {
          herdStats.avgMilk += cow.dailyMilkProduction
          herdStats.avgBCS += cow.bodyConditionScore

          const stage = getLactationStage(cow)
          if (stage === "EARLY") herdStats.earlyLactation++
          else if (stage === "MID") herdStats.midLactation++
          else if (stage === "LATE") herdStats.lateLactation++
          else if (stage === "DRY") herdStats.dry++

          if (cow.dailyMilkProduction > 35) herdStats.highProducers++
          if (cow.dailyMilkProduction < 20 && cow.daysInMilk < 200) herdStats.lowProducers++
          
          if (cow.bodyConditionScore < INRA_STANDARDS.BODY_CONDITION.CRITICAL_LOW ||
              cow.bodyConditionScore > INRA_STANDARDS.BODY_CONDITION.CRITICAL_HIGH) {
            herdStats.criticalBCS++
          }

          // تحليل فردي لكل بقرة
          const needs = calculatePreciseNeeds(cow)
          
          // 1. تحليل حالة الجسم
          if (cow.bodyConditionScore < INRA_STANDARDS.BODY_CONDITION.MIN_ACCEPTABLE) {
            newRecommendations.push({
              type: "nutrition",
              priority: "high",
              title: `⚠️ حالة جسم حرجة - ${cow.name}`,
              description: `البقرة ${cow.name} (${cow.earTag}) لديها حالة جسم منخفضة جداً (${cow.bodyConditionScore}). هذا يؤثر على الخصوبة والإنتاج.`,
              action: `زيادة الطاقة فوراً: أضف ${(needs.energy.total * 0.15).toFixed(1)} UFL إضافية (حوالي 1.5 كغ ذرة أو 0.5 كغ دهون محمية).`,
              expectedImpact: "تحسين حالة الجسم بـ 0.5 نقطة خلال 3-4 أسابيع، تحسين معدل الحمل بنسبة 20-30%.",
              confidence: 0.92,
            })
          } else if (cow.bodyConditionScore > INRA_STANDARDS.BODY_CONDITION.MAX_ACCEPTABLE) {
            newRecommendations.push({
              type: "nutrition",
              priority: "medium",
              title: `⚠️ حالة جسم عالية - ${cow.name}`,
              description: `البقرة ${cow.name} لديها حالة جسم عالية (${cow.bodyConditionScore}). خطر مشاكل أيضية عند الولادة.`,
              action: `تقليل الطاقة: قلل المركزات بـ 1-2 كغ، زد نسبة الأعلاف الخشنة منخفضة الطاقة.`,
              expectedImpact: "تقليل خطر حمى الحليب والكيتوز بنسبة 40%.",
              confidence: 0.85,
            })
          }

          // 2. تحليل مرحلة الحلابة
          const stage2 = getLactationStage(cow)
          
          if (stage2 === "EARLY" && cow.dailyMilkProduction > 30) {
            // بداية حلابة مع إنتاج عالي - خطر كيتوز
            const energyDeficit = needs.energy.total - needs.intakeCapacity * 0.9 * 0.9 // تقدير
            if (energyDeficit > 2) {
              newRecommendations.push({
                type: "health",
                priority: "high",
                title: `🔴 خطر كيتوز - ${cow.name}`,
                description: `البقرة ${cow.name} في بداية الحلابة مع إنتاج عالي (${cow.dailyMilkProduction} L/j). عجز طاقي متوقع: ${energyDeficit.toFixed(1)} UFL.`,
                action: `• فحص الكيتونات في البول أو الحليب أسبوعياً\n• إضافة دهون محمية (300-500g/يوم)\n• إعطاء بروبيلين غليكول (250-300 ml/يوم) إذا لزم\n• مراقبة الشهية يومياً`,
                expectedImpact: "تقليل خطر الكيتوز من 40% إلى 10%، الحفاظ على الإنتاج والخصوبة.",
                confidence: 0.88,
              })
            }
          }

          if (stage2 === "EARLY" && cow.daysInMilk < 30) {
            newRecommendations.push({
              type: "management",
              priority: "high",
              title: `📊 مراقبة مكثفة - ${cow.name}`,
              description: `البقرة ${cow.name} في أول ${cow.daysInMilk} يوم من الحلابة.`,
              action: `• زيادة المركزات تدريجياً (0.5 كغ كل 3 أيام)\n• الهدف: ${needs.energy.total.toFixed(1)} UFL و ${needs.protein.total.toFixed(0)}g PDI\n• مراقبة درجة الحرارة والشهية يومياً\n• فحص الرحم (metritis) في اليوم 7-10`,
              expectedImpact: "تقليل مشاكل ما بعد الولادة، تحسين الإنتاج بنسبة 15%.",
              confidence: 0.90,
            })
          }

          // 3. تحليل الحمل
          if (cow.pregnancyStatus === "pregnant" && cow.daysPregnant && cow.daysPregnant > 250) {
            newRecommendations.push({
              type: "management",
              priority: "high",
              title: `🤰 تحضير للولادة - ${cow.name}`,
              description: `البقرة ${cow.name} حامل بـ ${cow.daysPregnant} يوم.`,
              action: `• ابدأ ration de transition (3 أسابيع قبل الولادة)\n• أضف ${needs.energy.pregnancy.toFixed(1)} UFL للحمل\n• أضف أنيونات في آخر أسبوعين (وقاية من حمى الحليب)\n• هدف BCS عند الولادة: 3.5\n• مراقبة علامات الولادة`,
              expectedImpact: "تقليل حمى الحليب بنسبة 60%، تحسين بداية الحلابة.",
              confidence: 0.95,
            })
          }

          // 4. تحليل الإنتاج مقابل الإمكانيات
          if (cow.dailyMilkProduction < 25 && cow.daysInMilk > 30 && cow.daysInMilk < 150 && !cow.isHeifer) {
            newRecommendations.push({
              type: "health",
              priority: "medium",
              title: `📉 إنتاج منخفض - ${cow.name}`,
              description: `البقرة ${cow.name} تنتج ${cow.dailyMilkProduction} L/j في اليوم ${cow.daysInMilk} من الحلابة. أقل من المتوقع.`,
              action: `• فحص صحي شامل (حمى، عرج، mastitis)\n• تحليل حليب (خلايا جسدية، بروتين، دهن)\n• مراجعة العليقة: التأكد من توازن الطاقة والبروتين\n• فحص الرحم (metritis مزمن)`,
              expectedImpact: "تحديد المشكلة وزيادة الإنتاج بـ 3-7 L/j إذا كانت تغذوية أو صحية.",
              confidence: 0.75,
            })
          }

          // 5. تحليل الوجبة إذا كانت موجودة
          const cowRation = rations.find(r => r.targetGroup.includes(cow.earTag))
          if (cowRation && feedLibrary.length > 0) {
            const gaps = analyzeNutritionalGaps(cow, cowRation.components, feedLibrary)
            
            if (Math.abs(gaps.gaps.energy.percentGap) > 10) {
              newRecommendations.push({
                type: "nutrition",
                priority: gaps.gaps.energy.percentGap < 0 ? "medium" : "high",
                title: `${gaps.gaps.energy.percentGap < 0 ? "⚠️ فائض" : "🔴 نقص"} طاقة - ${cow.name}`,
                description: `الوجبة "${cowRation.name}" بها ${gaps.gaps.energy.percentGap < 0 ? "فائض" : "نقص"} طاقي ${Math.abs(gaps.gaps.energy.percentGap).toFixed(1)}%.`,
                action: gaps.recommendations.join("\n"),
                expectedImpact: gaps.gaps.energy.percentGap < 0 
                  ? "تقليل التكلفة وخطر السمنة" 
                  : "زيادة الإنتاج بـ 2-4 L/j، تحسين حالة الجسم",
                confidence: 0.87,
              })
            }
          }
        })

        // حساب متوسطات القطيع
        if (cows.length > 0) {
          herdStats.avgMilk /= cows.length
          herdStats.avgBCS /= cows.length

          // توصيات على مستوى القطيع
          if (herdStats.avgMilk < 25) {
            newRecommendations.push({
              type: "nutrition",
              priority: "medium",
              title: "📊 إنتاج القطيع منخفض",
              description: `متوسط إنتاج القطيع ${herdStats.avgMilk.toFixed(1)} L/vache/jour. يمكن تحسينه.`,
              action: `• تحليل جودة الأعلاف الخشنة (MS, UFL, PDI)\n• التأكد من توازن الطاقة/البروتين في كل الوجبات\n• مراجعة نظام التلقيح والخصوبة\n• تحسين راحة الأبقار (فرشة، تهوية)`,
              expectedImpact: "زيادة محتملة 3-5 L/vache/jour، تحسين الربحية بـ 15-20%.",
              confidence: 0.70,
            })
          }

          if (herdStats.criticalBCS > 0) {
            newRecommendations.push({
              type: "management",
              priority: "high",
              title: `⚠️ ${herdStats.criticalBCS} أبقار بحالة جسم حرجة`,
              description: `يوجد ${herdStats.criticalBCS} بقرة بحالة جسم خارج النطاق الآمن (< 2.0 أو > 4.0).`,
              action: `• تقييم فردي لكل بقرة\n• تعديل الوجبات حسب المرحلة الإنتاجية\n• مراقبة أسبوعية لحالة الجسم`,
              expectedImpact: "تحسين الخصوبة بـ 20-30%، تقليل مشاكل أيضية.",
              confidence: 0.85,
            })
          }

          if (herdStats.highProducers > 0) {
            newRecommendations.push({
              type: "nutrition",
              priority: "high",
              title: `⭐ ${herdStats.highProducers} أبقار عالية الإنتاج`,
              description: `لديك ${herdStats.highProducers} بقرة تنتج أكثر من 35 L/jour. تحتاج رعاية خاصة.`,
              action: `• وجبة خاصة عالية الطاقة والبروتين\n• إضافة دهون محمية (300-500g)\n• مكملات معدنية مضاعفة\n• مراقبة يومية للصحة`,
              expectedImpact: "الحفاظ على الإنتاج العالي، تحسين الخصوبة.",
              confidence: 0.88,
            })
          }
        }

        // ترتيب حسب الأولوية
        const priorityOrder: Record<"high" | "medium" | "low", number> = { high: 0, medium: 1, low: 2 }
        newRecommendations.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority])

        setRecommendations(newRecommendations)
        setHerdAnalysis(herdStats)
        setAnalyzing(false)
        
        toast({
          title: "✅ اكتمل التحليل / Analyse terminée",
          description: `تم إنشاء ${newRecommendations.length} توصية ذكية`,
          type: "success",
        })
      } catch (error) {
        console.error("Error generating recommendations:", error)
        toast({
          title: "❌ خطأ في التحليل / Erreur",
          description: "حدث خطأ أثناء تحليل القطيع",
          type: "error",
        })
        setAnalyzing(false)
      }
    }, 2500)
  }

  const priorityColors: Record<"high" | "medium" | "low", string> = {
    high: "bg-red-100 text-red-800 border-red-300",
    medium: "bg-yellow-100 text-yellow-800 border-yellow-300",
    low: "bg-blue-100 text-blue-800 border-blue-300",
  }

  const priorityLabels: Record<"high" | "medium" | "low", string> = {
    high: "أولوية عالية / Haute",
    medium: "أولوية متوسطة / Moyenne",
    low: "أولوية منخفضة / Basse",
  }

  const typeIcons: Record<"nutrition" | "health" | "breeding" | "management", React.ComponentType<{ className?: string }>> = {
    nutrition: Sparkles,
    health: AlertTriangle,
    breeding: TrendingUp,
    management: Lightbulb,
  }

  const typeLabels: Record<"nutrition" | "health" | "breeding" | "management", string> = {
    nutrition: "تغذية / Nutrition",
    health: "صحة / Santé",
    breeding: "تربية / Reproduction",
    management: "إدارة / Gestion",
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <Brain className="h-8 w-8 text-purple-600" />
            مساعد الذكاء الاصطناعي / Assistant IA
          </h1>
          <p className="text-gray-600">
            تحليل متقدم وتوصيات ذكية حسب معايير INRA 2018
          </p>
        </div>
        <Button
          onClick={generateAdvancedRecommendations}
          disabled={analyzing || cows.length === 0}
          className="bg-gradient-to-r from-purple-500 to-indigo-600 min-w-[200px]"
        >
          {analyzing ? (
            <>
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                className="mr-2"
              >
                <Brain className="h-4 w-4" />
              </motion.div>
              جاري التحليل...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 mr-2" />
              تحليل القطيع / Analyser
            </>
          )}
        </Button>
      </motion.div>

      {/* Herd Stats */}
      {herdAnalysis && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-blue-600" />
                إحصائيات القطيع / Statistiques du troupeau
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                <div className="text-center p-3 bg-white rounded-lg">
                  <p className="text-sm text-gray-600">العدد / Total</p>
                  <p className="text-2xl font-bold text-blue-900">{herdAnalysis.totalCows}</p>
                </div>
                <div className="text-center p-3 bg-white rounded-lg">
                  <p className="text-sm text-gray-600">متوسط الإنتاج</p>
                  <p className="text-2xl font-bold text-green-900">{herdAnalysis.avgMilk.toFixed(1)} L</p>
                </div>
                <div className="text-center p-3 bg-white rounded-lg">
                  <p className="text-sm text-gray-600">متوسط BCS</p>
                  <p className="text-2xl font-bold text-purple-900">{herdAnalysis.avgBCS.toFixed(2)}</p>
                </div>
                <div className="text-center p-3 bg-white rounded-lg">
                  <p className="text-sm text-gray-600">بداية حلابة</p>
                  <p className="text-2xl font-bold text-red-900">{herdAnalysis.earlyLactation}</p>
                </div>
                <div className="text-center p-3 bg-white rounded-lg">
                  <p className="text-sm text-gray-600">إنتاج عالي</p>
                  <p className="text-2xl font-bold text-yellow-900">{herdAnalysis.highProducers}</p>
                </div>
                <div className="text-center p-3 bg-white rounded-lg">
                  <p className="text-sm text-gray-600">BCS حرج</p>
                  <p className="text-2xl font-bold text-orange-900">{herdAnalysis.criticalBCS}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Info Card */}
      {cows.length === 0 && (
        <Card className="bg-gradient-to-r from-purple-50 to-indigo-50 border-purple-200">
          <CardContent className="p-6 text-center">
            <Brain className="h-12 w-12 text-purple-600 mx-auto mb-4" />
            <p className="text-purple-900 font-medium mb-2">
              ابدأ بإضافة أبقار لقطيعك
            </p>
            <p className="text-purple-700 text-sm">
              سيقوم الذكاء الاصطناعي بتحليل البيانات وإعطاء توصيات مخصصة لكل بقرة
            </p>
          </CardContent>
        </Card>
      )}

      {/* Recommendations */}
      {recommendations.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-gray-900">
              {recommendations.length} توصية ذكية / Recommandations
            </h2>
            <div className="flex gap-2">
              <Badge variant="destructive">
                {recommendations.filter(r => r.priority === "high").length} عالية
              </Badge>
              <Badge className="bg-yellow-500">
                {recommendations.filter(r => r.priority === "medium").length} متوسطة
              </Badge>
              <Badge variant="secondary">
                {recommendations.filter(r => r.priority === "low").length} منخفضة
              </Badge>
            </div>
          </div>

          {recommendations.map((rec, index) => {
            const Icon = typeIcons[rec.type]
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card className={`border-l-4 ${priorityColors[rec.priority]}`}>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3 flex-1">
                        <div className="mt-1">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="flex-1">
                          <CardTitle className="text-lg mb-2">{rec.title}</CardTitle>
                          <div className="flex gap-2 flex-wrap">
                            <Badge className={priorityColors[rec.priority]}>
                              {priorityLabels[rec.priority]}
                            </Badge>
                            <Badge variant="outline">{typeLabels[rec.type]}</Badge>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-600">الثقة / Confiance</p>
                        <p className="text-lg font-bold text-gray-900">
                          {(rec.confidence * 100).toFixed(0)}%
                        </p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <p className="text-sm font-medium text-gray-700 mb-1">الوصف / Description</p>
                      <p className="text-gray-600 whitespace-pre-line">{rec.description}</p>
                    </div>
                    <div className="bg-blue-50 p-4 rounded-lg">
                      <p className="text-sm font-medium text-blue-900 mb-2 flex items-center gap-2">
                        <Target className="h-4 w-4" />
                        الإجراء الموصى به / Action recommandée
                      </p>
                      <p className="text-blue-800 whitespace-pre-line">{rec.action}</p>
                    </div>
                    <div className="bg-green-50 p-4 rounded-lg">
                      <p className="text-sm font-medium text-green-900 mb-2 flex items-center gap-2">
                        <TrendingUp className="h-4 w-4" />
                        الأثر المتوقع / Impact attendu
                      </p>
                      <p className="text-green-800">{rec.expectedImpact}</p>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* How it works */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <Card className="bg-gradient-to-r from-gray-50 to-slate-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-yellow-500" />
              كيف يعمل الذكاء الاصطناعي؟ / Comment ça marche?
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-gray-700">
            <p>
              <strong>1. تحليل شامل:</strong> يفحص الذكاء الاصطناعي كل بقرة على حدة (الإنتاج، حالة الجسم، مرحلة الحلابة، الحمل)
            </p>
            <p>
              <strong>2. حساب الاحتياجات الدقيقة:</strong> يستخدم معايير INRA 2018 لحساب احتياجات الطاقة والبروتين والمعادن
            </p>
            <p>
              <strong>3. تحليل الفجوات:</strong> يقارن الاحتياجات مع الوجبات الحالية ويحدد النواقص والفوائض
            </p>
            <p>
              <strong>4. توصيات ذكية:</strong> يولد توصيات مخصصة مع نسبة ثقة وأثر متوقع
            </p>
            <p>
              <strong>5. أولويات واضحة:</strong> يرتب التوصيات حسب الأهمية (عالية، متوسطة، منخفضة)
            </p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
