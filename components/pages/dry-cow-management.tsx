"use client"

import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import {
  Activity,
  AlertTriangle,
  Beef,
  Bell,
  Calendar,
  CheckCircle,
  Droplet,
  Info,
  Moon,
  Scale,
  Target,
  Users,
  Zap,
} from "lucide-react"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"

import type {
  Cow,
  FeedIngredient,
} from "@/types"

import {
  calculateDaysUntilCalving,
  calculateEnergyNeeds,
  calculateMineralNeeds,
  calculateProteinNeeds,
  isCloseUpAnimal,
  isDryCowAnimal,
  isHeiferAnimal,
} from "@/lib/calculations"
import { optimizeRationAI } from "@/lib/advanced-calculations"
import { DRY_COW_STANDARDS } from "@/lib/constants"
import { toast } from "@/hooks/use-toast"
import { DEFAULT_GESTATION_DAYS as UNIFIED_GESTATION_DAYS } from "@/lib/nutrition/dates"

interface DryCowManagementProps {
  cows: Cow[]
  feedLibrary: FeedIngredient[]
  setCows: (cows: Cow[]) => void
}

type TransitionStage =
  | "far-off"
  | "mid"
  | "close-up"
  | "overdue"
  | "unknown"

type AlertType =
  | "critical"
  | "warning"
  | "info"

interface SuggestedRation {
  components: Array<{
    name: string
    quantity: number
    unit: "kg MS" | "g MS"
  }>
  totals: {
    energy: number
    protein: number
    dryMatter: number
    calcium: number
    phosphorus: number
  }
}

interface TransitionAnalysis {
  cow: Cow
  isHeifer: boolean
  isDryCow: boolean
  isCloseUp: boolean
  daysUntilCalving?: number
  stage: TransitionStage
  stageLabel: string
  phaseIsManual: boolean
  targetBCS: number
  bcsStatus: "low" | "optimal" | "high"
  energyNeeds: ReturnType<typeof calculateEnergyNeeds>
  proteinNeeds: ReturnType<typeof calculateProteinNeeds>
  mineralNeeds: {
    calcium: number
    phosphorus: number
    magnesium: number
    dcad: {
      target: number
      rangeMin: number
      rangeMax: number
      label: "BACA+" | "BACA-"
    }
  }
  alerts: Array<{
    type: AlertType
    message: string
  }>
  recommendations: string[]
}

const DEFAULT_GESTATION_DAYS = UNIFIED_GESTATION_DAYS
const CLOSE_UP_DAYS = 30
const MID_STAGE_DAYS = 45

function getFallbackDaysUntilCalving(
  cow: Cow
): number | undefined {
  if (
    typeof cow.daysPregnant !== "number" ||
    !Number.isFinite(cow.daysPregnant)
  ) {
    return undefined
  }

  return DEFAULT_GESTATION_DAYS -
    cow.daysPregnant
}

function getDaysUntilCalving(
  cow: Cow
): number | undefined {
  return (
    calculateDaysUntilCalving(
      cow.calvingDate
    ) ??
    getFallbackDaysUntilCalving(
      cow
    )
  )
}

function isEligibleAnimal(
  cow: Cow
): boolean {
  return (
    isDryCowAnimal(cow) ||
    (
      isHeiferAnimal(cow) &&
      cow.pregnancyStatus ===
        "pregnant" &&
      isCloseUpAnimal(cow)
    )
  )
}

function analyzeTransitionAnimal(
  cow: Cow
): TransitionAnalysis {
  const isHeifer =
    isHeiferAnimal(cow)
  const isDryCow =
    isDryCowAnimal(cow)
  const daysUntilCalving =
    getDaysUntilCalving(cow)

  const phaseIsManual =
    isDryCow &&
    Boolean(cow.dryPhaseOverride)

  let stage: TransitionStage =
    "unknown"

  if (
    isDryCow &&
    cow.dryPhaseOverride ===
      "close-up"
  ) {
    stage = "close-up"
  } else if (
    isDryCow &&
    cow.dryPhaseOverride ===
      "far-off"
  ) {
    stage = "far-off"
  } else if (
    daysUntilCalving === undefined
  ) {
    stage = "unknown"
  } else if (
    daysUntilCalving < 0
  ) {
    stage = "overdue"
  } else if (
    daysUntilCalving <=
    CLOSE_UP_DAYS
  ) {
    stage = "close-up"
  } else if (
    daysUntilCalving <=
    MID_STAGE_DAYS
  ) {
    stage = "mid"
  } else {
    stage = "far-off"
  }

  const isCloseUp =
    stage === "close-up"

  const stageLabel =
    stage === "close-up"
      ? "تحضير للولادة / Préparation au vêlage"
      : stage === "far-off"
        ? "بداية الجفاف / Far-off"
        : stage === "mid"
          ? "منتصف الجفاف / Milieu"
          : stage === "overdue"
            ? "موعد الولادة متجاوز / Date dépassée"
            : "موعد الولادة غير مكتمل"

  const targetBCS =
    isCloseUp
      ? DRY_COW_STANDARDS
          .TARGET_BCS.CLOSE_UP
      : DRY_COW_STANDARDS
          .TARGET_BCS.FAR_OFF

  const bcsStatus =
    cow.bodyConditionScore <
    targetBCS - 0.5
      ? "low"
      : cow.bodyConditionScore >
          targetBCS + 0.5
        ? "high"
        : "optimal"

  // مصدر واحد لاحتياج المعادن: calculateMineralNeeds (cow-needs).
  // DRY_COW_STANDARDS يبقى لأهداف BCS وDCAD فقط — قيم معادنه القديمة
  // تعارضت مع cow-needs فحُذفت (انظر dry-cow-standards.ts).
  const cowMinerals = calculateMineralNeeds(cow)

  const mineralNeeds = {
    calcium: cowMinerals.calcium,
    phosphorus: cowMinerals.phosphorus,
    magnesium: cowMinerals.magnesium,
    dcad: isCloseUp
      ? {
          target:
            DRY_COW_STANDARDS
              .DCAD.CLOSE_UP_TARGET,
          rangeMin:
            DRY_COW_STANDARDS
              .DCAD.RANGE_MIN,
          rangeMax:
            DRY_COW_STANDARDS
              .DCAD.RANGE_MAX,
          label: "BACA-" as const,
        }
      : {
          target:
            DRY_COW_STANDARDS
              .DCAD.FAR_OFF_TARGET,
          rangeMin:
            DRY_COW_STANDARDS
              .DCAD.FAR_OFF_RANGE_MIN,
          rangeMax:
            DRY_COW_STANDARDS
              .DCAD.FAR_OFF_RANGE_MAX,
          label: "BACA+" as const,
        },
  }

  const alerts: TransitionAnalysis[
    "alerts"
  ] = []

  const recommendations: string[] = []

  if (
    daysUntilCalving === undefined
  ) {
    alerts.push({
      type: "warning",
      message:
        "أدخل تاريخ الولادة المتوقع أو أيام الحمل لتحسين التصنيف.",
    })
  }

  if (stage === "overdue") {
    alerts.push({
      type: "critical",
      message:
        "تجاوز الحيوان تاريخ الولادة المتوقع. راجع البيانات واطلب تقييمًا بيطريًا عند الحاجة.",
    })
  }

  if (bcsStatus !== "optimal") {
    alerts.push({
      type: "warning",
      message:
        bcsStatus === "low"
          ? `حالة الجسم أقل من المجال المستهدف (${cow.bodyConditionScore} مقابل ${targetBCS}).`
          : `حالة الجسم أعلى من المجال المستهدف (${cow.bodyConditionScore} مقابل ${targetBCS}).`,
    })
  }

  if (isHeifer && isCloseUp) {
    recommendations.push(
      "صنّف الحيوان كعجلة عشار قريبة من الولادة، وليس كبقرة جافة."
    )
  }

  if (isCloseUp) {
    recommendations.push(
      "استخدم عليقة انتقالية مخصصة للتحضير للولادة."
    )
    recommendations.push(
      "راجع توازن المعادن وDCAD مع مختص تغذية أو طبيب بيطري قبل أي مكملات."
    )
  } else {
    recommendations.push(
      "حافظ على عليقة مناسبة لمرحلة الجفاف ومراقبة حالة الجسم والاستهلاك."
    )
  }

  return {
    cow,
    isHeifer,
    isDryCow,
    isCloseUp,
    daysUntilCalving,
    stage,
    stageLabel,
    phaseIsManual,
    targetBCS,
    bcsStatus,
    energyNeeds:
      calculateEnergyNeeds(cow),
    proteinNeeds:
      calculateProteinNeeds(cow),
    mineralNeeds,
    alerts,
    recommendations,
  }
}

function buildSuggestedRation(
  cow: Cow,
  feedLibrary: FeedIngredient[]
): SuggestedRation | null {
  const components =
    optimizeRationAI(
      cow,
      feedLibrary,
      Infinity,
      {
        preferForage: true,
        maxConcentratePercent: 20,
      }
    )

  if (components.length === 0) {
    return null
  }

  let energy = 0
  let protein = 0
  let dryMatter = 0
  let calcium = 0
  let phosphorus = 0

  const rows = components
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

      energy +=
        ingredient.ufl *
        component.quantity
      protein +=
        ingredient.digestibleProtein *
        component.quantity
      dryMatter += component.quantity
      calcium +=
        ingredient.calcium *
        component.quantity
      phosphorus +=
        ingredient.phosphorus *
        component.quantity

      const useGrams =
        component.quantity < 1

      return {
        name: ingredient.name,
        quantity: useGrams
          ? Math.round(
              component.quantity *
                1000
            )
          : Number(
              component.quantity.toFixed(
                2
              )
            ),
        unit: useGrams
          ? "g MS" as const
          : "kg MS" as const,
      }
    })
    .filter(
      (
        row
      ): row is NonNullable<
        typeof row
      > => row !== null
    )

  return {
    components: rows,
    totals: {
      energy:
        Number(energy.toFixed(1)),
      protein:
        Number(protein.toFixed(0)),
      dryMatter:
        Number(dryMatter.toFixed(1)),
      calcium:
        Number(calcium.toFixed(1)),
      phosphorus:
        Number(
          phosphorus.toFixed(1)
        ),
    },
  }
}

export function DryCowManagement({
  cows,
  feedLibrary,
  setCows,
}: DryCowManagementProps) {
  const [
    generatedRations,
    setGeneratedRations,
  ] = useState<
    Record<string, SuggestedRation>
  >({})

  const [
    generatingCowId,
    setGeneratingCowId,
  ] = useState<string | null>(null)

  const managedAnimals = useMemo(
    () =>
      cows.filter(
        isEligibleAnimal
      ),
    [cows]
  )

  const analyses = useMemo(
    () =>
      managedAnimals.map(
        analyzeTransitionAnimal
      ),
    [managedAnimals]
  )

  const dryCowAnalyses =
    analyses.filter(
      (analysis) =>
        analysis.isDryCow
    )

  const closeUpAnalyses =
    analyses.filter(
      (analysis) =>
        analysis.isCloseUp
    )

  const closeUpHeifers =
    closeUpAnalyses.filter(
      (analysis) =>
        analysis.isHeifer
    )

  const criticalAlertCount =
    analyses.reduce(
      (total, analysis) =>
        total +
        analysis.alerts.filter(
          (alert) =>
            alert.type ===
            "critical"
        ).length,
      0
    )

  const handleSetPhase = (
    cowId: string,
    phase:
      | "far-off"
      | "close-up"
      | null
  ) => {
    const cow = cows.find(
      (item) => item.id === cowId
    )

    if (
      !cow ||
      isHeiferAnimal(cow)
    ) {
      toast({
        title:
          "التحديد اليدوي مخصص للأبقار الجافة فقط",
        type: "error",
      })
      return
    }

    setCows(
      cows.map((item) =>
        item.id === cowId
          ? {
              ...item,
              dryPhaseOverride:
                phase ?? undefined,
            }
          : item
      )
    )

    toast({
      title:
        phase === null
          ? "تمت العودة إلى الحساب التلقائي"
          : "تم تحديث مرحلة الجفاف",
      type: "success",
    })
  }

  const handleGenerateRation = (
    cowId: string
  ) => {
    const cow = cows.find(
      (item) => item.id === cowId
    )

    if (!cow) {
      return
    }

    if (feedLibrary.length === 0) {
      toast({
        title:
          "لا توجد أعلاف متاحة",
        type: "error",
      })
      return
    }

    setGeneratingCowId(cowId)

    try {
      const ration =
        buildSuggestedRation(
          cow,
          feedLibrary
        )

      if (!ration) {
        toast({
          title:
            "تعذر إنشاء اقتراح من الأعلاف المتاحة",
          type: "error",
        })
        return
      }

      setGeneratedRations(
        (current) => ({
          ...current,
          [cowId]: ration,
        })
      )

      toast({
        title:
          "تم إنشاء اقتراح العليقة",
        description:
          "راجع الاقتراح قبل التطبيق الميداني.",
        type: "success",
      })
    } catch (error) {
      console.error(
        "Error generating ration:",
        error
      )

      toast({
        title:
          "فشل إنشاء العليقة",
        type: "error",
      })
    } finally {
      setGeneratingCowId(null)
    }
  }

  return (
    <div className="space-y-6 pb-20">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-2"
      >
        <h1 className="flex items-center gap-3 text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl">
          <Moon className="h-8 w-8 text-indigo-600" />
          إدارة الجفاف والتحضير للولادة
        </h1>

        <p className="text-gray-600">
          Gestion du tarissement et préparation au vêlage
        </p>
      </motion.div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        <StatCard
          title="الأبقار الجافة"
          value={dryCowAnalyses.length}
          icon={Moon}
          color="from-indigo-500 to-purple-600"
        />
        <StatCard
          title="التحضير للولادة"
          value={closeUpAnalyses.length}
          icon={Target}
          color="from-orange-500 to-amber-600"
        />
        <StatCard
          title="عجلات عشار مقربة"
          value={closeUpHeifers.length}
          icon={Beef}
          color="from-rose-500 to-pink-600"
        />
        <StatCard
          title="بيانات موعد ناقصة"
          value={
            analyses.filter(
              (analysis) =>
                analysis.daysUntilCalving ===
                undefined
            ).length
          }
          icon={Calendar}
          color="from-blue-500 to-cyan-600"
        />
        <StatCard
          title="تنبيهات حرجة"
          value={criticalAlertCount}
          icon={Bell}
          color="from-red-500 to-rose-600"
        />
      </div>

      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="flex gap-3 p-4 text-sm text-blue-900">
          <Info className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            قسم التحضير للولادة يضم الأبقار الجافة المتأخرة والعجلات العشار في آخر 30 يومًا، مع بقاء العجلة مصنفة Génisse gestante وليس Tarie.
          </p>
        </CardContent>
      </Card>

      {managedAnimals.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="mx-auto mb-4 h-14 w-14 text-gray-400" />
            <p className="text-gray-600">
              لا توجد أبقار جافة أو حيوانات قريبة من الولادة حسب البيانات المتاحة.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Tabs
          defaultValue="close-up"
          className="space-y-6"
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="close-up">
              التحضير للولادة
            </TabsTrigger>
            <TabsTrigger value="dry">
              الأبقار الجافة
            </TabsTrigger>
            <TabsTrigger value="alerts">
              المتابعة
            </TabsTrigger>
          </TabsList>

          <TabsContent
            value="close-up"
            className="space-y-4"
          >
            {closeUpAnalyses.length === 0 ? (
              <EmptySection text="لا توجد حيوانات ضمن مرحلة التحضير للولادة." />
            ) : (
              closeUpAnalyses.map(
                (analysis, index) => (
                  <AnimalCard
                    key={analysis.cow.id}
                    analysis={analysis}
                    index={index}
                    ration={
                      generatedRations[
                        analysis.cow.id
                      ]
                    }
                    isGenerating={
                      generatingCowId ===
                      analysis.cow.id
                    }
                    onGenerateRation={
                      handleGenerateRation
                    }
                    onSetPhase={
                      handleSetPhase
                    }
                  />
                )
              )
            )}
          </TabsContent>

          <TabsContent
            value="dry"
            className="space-y-4"
          >
            {dryCowAnalyses.length === 0 ? (
              <EmptySection text="لا توجد أبقار جافة مسجلة." />
            ) : (
              dryCowAnalyses.map(
                (analysis, index) => (
                  <AnimalCard
                    key={analysis.cow.id}
                    analysis={analysis}
                    index={index}
                    ration={
                      generatedRations[
                        analysis.cow.id
                      ]
                    }
                    isGenerating={
                      generatingCowId ===
                      analysis.cow.id
                    }
                    onGenerateRation={
                      handleGenerateRation
                    }
                    onSetPhase={
                      handleSetPhase
                    }
                  />
                )
              )
            )}
          </TabsContent>

          <TabsContent
            value="alerts"
            className="space-y-4"
          >
            <MonitoringPanel
              analyses={analyses}
            />
          </TabsContent>
        </Tabs>
      )}

      <Card className="border-amber-200 bg-amber-50">
        <CardContent className="p-4 text-sm text-amber-900">
          الاقتراحات الغذائية المعروضة للمساعدة في التخطيط فقط. يجب مراجعة العليقة والمكملات المعدنية مع مختص تغذية أو طبيب بيطري قبل التطبيق.
        </CardContent>
      </Card>
    </div>
  )
}

function StatCard({
  title,
  value,
  icon: Icon,
  color,
}: {
  title: string
  value: number
  icon: React.ComponentType<{
    className?: string
  }>
  color: string
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${color}`}
          >
            <Icon className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-2xl font-bold">
              {value}
            </p>
            <p className="text-xs text-gray-600">
              {title}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function EmptySection({
  text,
}: {
  text: string
}) {
  return (
    <Card>
      <CardContent className="py-10 text-center text-gray-500">
        {text}
      </CardContent>
    </Card>
  )
}

function AnimalCard({
  analysis,
  index,
  ration,
  isGenerating,
  onGenerateRation,
  onSetPhase,
}: {
  analysis: TransitionAnalysis
  index: number
  ration?: SuggestedRation
  isGenerating: boolean
  onGenerateRation: (
    cowId: string
  ) => void
  onSetPhase: (
    cowId: string,
    phase:
      | "far-off"
      | "close-up"
      | null
  ) => void
}) {
  const borderColor =
    analysis.stage === "overdue"
      ? "border-l-red-500"
      : analysis.isCloseUp
        ? "border-l-orange-500"
        : "border-l-indigo-500"

  const bcsColor =
    analysis.bcsStatus === "optimal"
      ? "bg-green-100 text-green-800"
      : "bg-amber-100 text-amber-800"

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        delay: index * 0.04,
      }}
    >
      <Card
        className={`border-l-4 ${borderColor}`}
      >
        <CardHeader>
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <CardTitle className="flex flex-wrap items-center gap-2">
                {analysis.isHeifer ? (
                  <Beef className="h-5 w-5 text-rose-600" />
                ) : (
                  <Moon className="h-5 w-5 text-indigo-600" />
                )}
                {analysis.cow.name}
                <span className="text-sm font-normal text-gray-500">
                  ({analysis.cow.earTag})
                </span>
              </CardTitle>

              <div className="mt-3 flex flex-wrap gap-2">
                <Badge>
                  {analysis.stageLabel}
                </Badge>
                <Badge variant="outline">
                  {analysis.isHeifer
                    ? "عجلة عشار / Génisse gestante"
                    : "بقرة جافة / Vache tarie"}
                </Badge>
                <Badge
                  className={bcsColor}
                >
                  <Scale className="mr-1 h-3 w-3" />
                  BCS {analysis.cow.bodyConditionScore}
                </Badge>
                <Badge variant="outline">
                  <Calendar className="mr-1 h-3 w-3" />
                  {analysis.daysUntilCalving ===
                  undefined
                    ? "موعد غير متاح"
                    : analysis.daysUntilCalving < 0
                      ? `${Math.abs(analysis.daysUntilCalving)} يوم بعد الموعد`
                      : `${analysis.daysUntilCalving} يوم للولادة`}
                </Badge>
              </div>
            </div>

            <Button
              size="sm"
              disabled={isGenerating}
              onClick={() =>
                onGenerateRation(
                  analysis.cow.id
                )
              }
            >
              <Activity className="mr-2 h-4 w-4" />
              {isGenerating
                ? "جاري الحساب..."
                : "اقتراح عليقة"}
            </Button>
          </div>

          {analysis.isDryCow && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={
                  analysis.cow
                    .dryPhaseOverride ===
                  "far-off"
                    ? "default"
                    : "outline"
                }
                onClick={() =>
                  onSetPhase(
                    analysis.cow.id,
                    "far-off"
                  )
                }
              >
                Far-off
              </Button>
              <Button
                size="sm"
                variant={
                  analysis.cow
                    .dryPhaseOverride ===
                  "close-up"
                    ? "default"
                    : "outline"
                }
                onClick={() =>
                  onSetPhase(
                    analysis.cow.id,
                    "close-up"
                  )
                }
              >
                Close-up
              </Button>
              {analysis.phaseIsManual && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    onSetPhase(
                      analysis.cow.id,
                      null
                    )
                  }
                >
                  حساب تلقائي
                </Button>
              )}
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          {analysis.alerts.length > 0 && (
            <div className="space-y-2">
              {analysis.alerts.map(
                (alert, alertIndex) => (
                  <div
                    key={alertIndex}
                    className={
                      alert.type ===
                      "critical"
                        ? "rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900"
                        : "rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
                    }
                  >
                    <AlertTriangle className="mr-2 inline h-4 w-4" />
                    {alert.message}
                  </div>
                )
              )}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <NeedCard
              title="الطاقة"
              icon={Zap}
              value={`${analysis.energyNeeds.total.toFixed(1)} UFL`}
              details={`حمل: ${analysis.energyNeeds.pregnancy.toFixed(1)} UFL`}
            />
            <NeedCard
              title="البروتين"
              icon={Beef}
              value={`${analysis.proteinNeeds.total.toFixed(0)} g PDI`}
              details={`حمل: ${analysis.proteinNeeds.pregnancy.toFixed(0)} g`}
            />
            <NeedCard
              title="المعادن وDCAD"
              icon={Droplet}
              value={`${analysis.mineralNeeds.dcad.label}: ${analysis.mineralNeeds.dcad.target} mEq/kg MS`}
              details={`Ca ${analysis.mineralNeeds.calcium.toFixed(0)} g | P ${analysis.mineralNeeds.phosphorus.toFixed(0)} g | Mg ${analysis.mineralNeeds.magnesium.toFixed(0)} g`}
            />
          </div>

          <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-4">
            <h4 className="mb-2 flex items-center gap-2 font-semibold text-indigo-900">
              <Target className="h-4 w-4" />
              توصيات الإدارة
            </h4>
            <ul className="space-y-1 text-sm text-indigo-800">
              {analysis.recommendations.map(
                (
                  recommendation,
                  recommendationIndex
                ) => (
                  <li
                    key={
                      recommendationIndex
                    }
                  >
                    • {recommendation}
                  </li>
                )
              )}
            </ul>
          </div>

          {ration && (
            <RationCard
              ration={ration}
            />
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}

function NeedCard({
  title,
  icon: Icon,
  value,
  details,
}: {
  title: string
  icon: React.ComponentType<{
    className?: string
  }>
  value: string
  details: string
}) {
  return (
    <div className="rounded-lg border bg-gray-50 p-4">
      <div className="mb-2 flex items-center gap-2">
        <Icon className="h-4 w-4 text-indigo-600" />
        <h4 className="font-semibold">
          {title}
        </h4>
      </div>
      <p className="text-lg font-bold">
        {value}
      </p>
      <p className="mt-1 text-xs text-gray-500">
        {details}
      </p>
    </div>
  )
}

function RationCard({
  ration,
}: {
  ration: SuggestedRation
}) {
  return (
    <div className="rounded-lg border border-green-200 bg-green-50 p-4">
      <h4 className="mb-3 flex items-center gap-2 font-semibold text-green-900">
        <Activity className="h-4 w-4" />
        اقتراح العليقة
      </h4>

      <div className="space-y-2">
        {ration.components.map(
          (component, index) => (
            <div
              key={`${component.name}-${index}`}
              className="flex items-center justify-between rounded bg-white p-2 text-sm"
            >
              <span>
                {component.name}
              </span>
              <strong>
                {component.quantity}{" "}
                {component.unit}
              </strong>
            </div>
          )
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-green-200 pt-3 text-center text-sm md:grid-cols-5">
        <Metric
          label="UFL"
          value={ration.totals.energy}
        />
        <Metric
          label="PDI g"
          value={ration.totals.protein}
        />
        <Metric
          label="MS kg"
          value={ration.totals.dryMatter}
        />
        <Metric
          label="Ca g"
          value={ration.totals.calcium}
        />
        <Metric
          label="P g"
          value={ration.totals.phosphorus}
        />
      </div>
    </div>
  )
}

function Metric({
  label,
  value,
}: {
  label: string
  value: number
}) {
  return (
    <div>
      <p className="text-xs text-gray-500">
        {label}
      </p>
      <p className="font-bold text-green-900">
        {value}
      </p>
    </div>
  )
}

function MonitoringPanel({
  analyses,
}: {
  analyses: TransitionAnalysis[]
}) {
  const animalsWithAlerts =
    analyses.filter(
      (analysis) =>
        analysis.alerts.length > 0
    )

  if (
    animalsWithAlerts.length === 0
  ) {
    return (
      <Card className="border-green-200 bg-green-50">
        <CardContent className="flex items-center gap-2 p-6 text-green-900">
          <CheckCircle className="h-5 w-5" />
          لا توجد تنبيهات حسب البيانات الحالية.
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      {animalsWithAlerts.map(
        (analysis) => (
          <Card
            key={analysis.cow.id}
          >
            <CardHeader>
              <CardTitle className="text-lg">
                {analysis.cow.name}{" "}
                <span className="text-sm font-normal text-gray-500">
                  ({analysis.cow.earTag})
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {analysis.alerts.map(
                (alert, index) => (
                  <p
                    key={index}
                    className="rounded bg-amber-50 p-3 text-sm text-amber-900"
                  >
                    {alert.message}
                  </p>
                )
              )}
            </CardContent>
          </Card>
        )
      )}
    </div>
  )
}
