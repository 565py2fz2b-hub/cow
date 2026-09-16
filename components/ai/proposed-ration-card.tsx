"use client"

import { useState, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
  ShieldAlert,
  Sparkles,
  Utensils,
  Save,
  Check,
  Edit3,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"

import type {
  Cow,
  FeedIngredient,
  ProductionGroup,
  ProposedRation,
  ProposedRationComponent,
  Ration,
  RationComponent,
} from "@/types"

import { validateRation } from "@/lib/nutrition"

interface ProposedRationCardProps {
  proposal: ProposedRation
  feedLibrary: FeedIngredient[]
  cows?: Cow[]
  groups?: ProductionGroup[]
  onSaveRation: (ration: Ration) => void
  isSaved?: boolean
  onNavigateToRations?: () => void
}

export function ProposedRationCard({
  proposal,
  feedLibrary,
  cows = [],
  groups = [],
  onSaveRation,
  isSaved = false,
  onNavigateToRations,
}: ProposedRationCardProps) {
  const [isExpanded, setIsExpanded] = useState(true)
  const [isEditing, setIsEditing] = useState(false)
  const [rationName, setRationName] = useState(proposal.name || "عليقة مقترحة")
  const [editableComponents, setEditableComponents] = useState<ProposedRationComponent[]>(
    proposal.components || []
  )
  const [savedSuccess, setSavedSuccess] = useState(isSaved)

  // Find target animal or group
  const targetInfo = useMemo(() => {
    const cow = cows.find(
      (c) => c.id === proposal.targetGroup || c.earTag === proposal.targetGroup
    )
    if (cow) {
      return {
        type: "cow" as const,
        label: `البقرة: ${cow.name || cow.earTag} (${cow.earTag})`,
        subtext: `الوزن: ${cow.weight} كغ | الإنتاج: ${cow.dailyMilkProduction} لتر/يوم | DIM: ${cow.daysInMilk} يوم`,
        cow,
      }
    }

    const group = groups.find(
      (g) => g.id === proposal.targetGroup || g.name === proposal.targetGroup
    )
    if (group) {
      const groupCows = cows.filter((c) => c.groupId === group.id)
      return {
        type: "group" as const,
        label: `مجموعة إنتاج: ${group.name}`,
        subtext: `${groupCows.length || proposal.headCount || 1} رأس | إنتاج الحليب: ${group.minMilkProduction}-${group.maxMilkProduction < 900 ? group.maxMilkProduction : "∞"} لتر`,
        group,
        headCount: groupCows.length || proposal.headCount || 1,
      }
    }

    return {
      type: "general" as const,
      label: proposal.targetGroup || "القطيع العام",
      subtext: proposal.headCount ? `${proposal.headCount} رأس` : "عليقة موحدة",
      headCount: proposal.headCount || 1,
    }
  }, [proposal.targetGroup, proposal.headCount, cows, groups])

  // Map components with feedLibrary details
  const detailedComponents = useMemo(() => {
    return editableComponents.map((comp) => {
      const feed = feedLibrary.find((f) => f.id === comp.ingredientId)
      const dryMatter = feed?.dryMatter || 88
      const freshWeight = dryMatter > 0 ? comp.quantity / (dryMatter / 100) : comp.quantity
      const pricePerKgDM = feed?.price || 0
      const cost = comp.quantity * pricePerKgDM

      return {
        ...comp,
        feed,
        nameDisplay: feed?.nameAr || feed?.name || comp.ingredientName || comp.ingredientId,
        type: feed?.type || "concentrate",
        dryMatter,
        freshWeight,
        pricePerKgDM,
        cost,
        ufl: (feed?.ufl || 0) * comp.quantity,
        pdi: (feed?.digestibleProtein || 0) * 10 * comp.quantity, // % to g/kg * kg
        ndf: (feed?.ndf || 0) * (comp.quantity / 100),
      }
    })
  }, [editableComponents, feedLibrary])

  // Calculate live totals
  const totals = useMemo(() => {
    let totalDM = 0
    let totalFresh = 0
    let totalUFL = 0
    let totalPDI = 0
    let totalCost = 0
    let forageDM = 0
    let concentrateDM = 0
    let totalCa = 0
    let totalP = 0
    let totalNDFKg = 0

    detailedComponents.forEach((item) => {
      totalDM += item.quantity
      totalFresh += item.freshWeight
      totalCost += item.cost
      if (item.feed) {
        totalUFL += (item.feed.ufl || 0) * item.quantity
        totalPDI += (item.feed.digestibleProtein || 0) * 10 * item.quantity
        totalNDFKg += ((item.feed.ndf || 0) / 100) * item.quantity
        totalCa += (item.feed.calcium || 0) * item.quantity
        totalP += (item.feed.phosphorus || 0) * item.quantity

        if (item.feed.type === "forage") {
          forageDM += item.quantity
        } else {
          concentrateDM += item.quantity
        }
      }
    })

    const ndfPercent = totalDM > 0 ? (totalNDFKg / totalDM) * 100 : 0
    const forageRatio = totalDM > 0 ? (forageDM / totalDM) * 100 : 0

    return {
      totalDM: Math.round(totalDM * 100) / 100,
      totalFresh: Math.round(totalFresh * 100) / 100,
      totalUFL: Math.round(totalUFL * 100) / 100,
      totalPDI: Math.round(totalPDI * 10) / 10,
      totalNDF: Math.round(ndfPercent * 10) / 10,
      totalCa: Math.round(totalCa * 10) / 10,
      totalP: Math.round(totalP * 10) / 10,
      totalCost: Math.round(totalCost * 100) / 100,
      forageRatio: Math.round(forageRatio),
      concentrateRatio: Math.round(100 - forageRatio),
    }
  }, [detailedComponents])

  // Run nutritional validation
  const validationResult = useMemo(() => {
    const targetCows = targetInfo.type === "cow" && targetInfo.cow ? [targetInfo.cow] : []
    const comps: RationComponent[] = editableComponents.map((c) => ({
      ingredientId: c.ingredientId,
      quantity: c.quantity,
    }))
    return validateRation(targetCows, comps, feedLibrary)
  }, [editableComponents, feedLibrary, targetInfo])

  const handleQuantityChange = (ingredientId: string, delta: number) => {
    setEditableComponents((prev) =>
      prev.map((c) => {
        if (c.ingredientId === ingredientId) {
          const newQty = Math.max(0.1, Math.round((c.quantity + delta) * 10) / 10)
          return { ...c, quantity: newQty }
        }
        return c
      })
    )
  }

  const handleSave = () => {
    const validComponents = editableComponents
      .filter((c) => c.quantity > 0)
      .map((c) => ({
        ingredientId: c.ingredientId,
        quantity: c.quantity,
      }))

    if (validComponents.length === 0) {
      alert("لا يمكن حفظ عليقة بدون مكونات.")
      return
    }

    const headCount =
      targetInfo.type === "group"
        ? targetInfo.headCount
        : proposal.headCount || 1

    const finalRation: Ration = {
      id:
        proposal.action === "update_ration" && proposal.rationId
          ? proposal.rationId
          : `ration-${Date.now()}`,
      name: rationName.trim() || proposal.name || `عليقة ${targetInfo.label}`,
      targetGroup: proposal.targetGroup,
      headCount,
      components: validComponents,

      totalDryMatter: totals.totalDM,
      totalUFL: totals.totalUFL,
      totalPDI: totals.totalPDI,
      totalNDF: totals.totalNDF,
      totalCalcium: totals.totalCa,
      totalPhosphorus: totals.totalP,

      energyNeeds: validationResult.energyNeeds || {
        maintenance: 0,
        production: 0,
        pregnancy: 0,
        growth: 0,
        total: totals.totalUFL,
      },
      proteinNeeds: validationResult.proteinNeeds || {
        maintenance: 0,
        production: 0,
        pregnancy: 0,
        growth: 0,
        total: totals.totalPDI,
      },

      isBalanced: validationResult.isBalanced,
      warnings: Array.from(new Set([...(proposal.warnings || []), ...validationResult.warnings])),
      recommendations: Array.from(
        new Set([...(proposal.recommendations || []), ...validationResult.recommendations])
      ),

      costPerDay: totals.totalCost,
      costPerLiter:
        targetInfo.type === "cow" && targetInfo.cow?.dailyMilkProduction
          ? totals.totalCost / targetInfo.cow.dailyMilkProduction
          : undefined,

      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    // Explicit user confirmation action saving to localStorage & state
    onSaveRation(finalRation)
    setSavedSuccess(true)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="my-4 overflow-hidden rounded-2xl border-2 border-purple-300 bg-white shadow-lg transition-all"
    >
      {/* Top Banner: Critical Directive / Herd Protection */}
      <div className="flex items-center gap-2.5 bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 px-4 py-2.5 text-white">
        <ShieldAlert className="h-5 w-5 shrink-0 animate-pulse text-amber-200" />
        <div className="flex-1 text-xs font-semibold">
          <span>توجيه حماية القطيع (Herd Protection Directive): </span>
          <span className="font-normal opacity-95">
            هذه العليقة مقترحة من الذكاء الاصطناعي ولم تُحفظ في النظام تلقائيًا لحماية صحة القطيع.
            يجب مراجعتها واعتمادها يدويًا أدناه.
          </span>
        </div>
        <Badge className="bg-amber-800 text-amber-100 border-none">
          {proposal.action === "update_ration" ? "تعديل مقترح" : "مقترح جديد"}
        </Badge>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-purple-50/70 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-600 text-white shadow-sm">
            <Utensils className="h-5 w-5" />
          </div>
          <div>
            {isEditing ? (
              <Input
                value={rationName}
                onChange={(e) => setRationName(e.target.value)}
                className="h-8 text-base font-bold text-gray-900"
              />
            ) : (
              <h3 className="text-lg font-bold text-gray-900">{rationName}</h3>
            )}
            <p className="text-xs font-medium text-purple-700">{targetInfo.label}</p>
            <p className="text-[11px] text-gray-500">{targetInfo.subtext}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {savedSuccess ? (
            <Badge className="gap-1 bg-green-600 text-white hover:bg-green-700">
              <Check className="h-3.5 w-3.5" />
              تم الحفظ في العلائق
            </Badge>
          ) : (
            <Badge variant="outline" className="border-purple-300 bg-purple-100/50 text-purple-800">
              بانتظار المراجعة والاعتماد
            </Badge>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsEditing(!isEditing)}
            className="h-8 px-2 text-gray-600 hover:text-purple-700"
            title="تعديل المكونات"
          >
            <Edit3 className="h-4 w-4" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="h-8 px-2 text-gray-600"
          >
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="space-y-4 p-4"
          >
            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-2.5 text-center">
                <p className="text-[11px] text-gray-500">المادة الجافة (DM)</p>
                <p className="text-lg font-bold text-gray-900">{totals.totalDM} <span className="text-xs font-normal">كغ</span></p>
                <p className="text-[10px] text-gray-400">{totals.totalFresh} كغ خام</p>
              </div>

              <div className="rounded-xl border border-purple-100 bg-purple-50 p-2.5 text-center">
                <p className="text-[11px] text-purple-700">طاقة الحليب (UFL)</p>
                <p className="text-lg font-bold text-purple-900">{totals.totalUFL} <span className="text-xs font-normal">UFL</span></p>
                <p className="text-[10px] text-purple-500">
                  {totals.totalDM > 0 ? (totals.totalUFL / totals.totalDM).toFixed(2) : 0} UFL/كغ MS
                </p>
              </div>

              <div className="rounded-xl border border-blue-100 bg-blue-50 p-2.5 text-center">
                <p className="text-[11px] text-blue-700">بروتين هضمي (PDI)</p>
                <p className="text-lg font-bold text-blue-900">{totals.totalPDI} <span className="text-xs font-normal">غ</span></p>
                <p className="text-[10px] text-blue-500">
                  {totals.totalDM > 0 ? Math.round(totals.totalPDI / totals.totalDM) : 0} غ/كغ MS
                </p>
              </div>

              <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-2.5 text-center">
                <p className="text-[11px] text-emerald-700">الألياف (NDF)</p>
                <p className="text-lg font-bold text-emerald-900">{totals.totalNDF}%</p>
                <p className="text-[10px] text-emerald-600">
                  {totals.totalNDF >= 28 ? "✓ كافية للهضم" : "⚠️ خطر حموضة"}
                </p>
              </div>

              <div className="rounded-xl border border-amber-100 bg-amber-50 p-2.5 text-center">
                <p className="text-[11px] text-amber-700">مالئ : مركز</p>
                <p className="text-lg font-bold text-amber-900">{totals.forageRatio}% : {totals.concentrateRatio}%</p>
                <p className="text-[10px] text-amber-600">
                  {totals.forageRatio >= 45 ? "نسبة آمنة" : "⚠️ مركزات عالية"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-center">
                <p className="text-[11px] text-slate-700">التكلفة اليومية</p>
                <p className="text-lg font-bold text-slate-900">{totals.totalCost} <span className="text-xs font-normal">دج</span></p>
                <p className="text-[10px] text-slate-500">للرأس / يوم</p>
              </div>
            </div>

            {/* Ingredients Table */}
            <div className="overflow-x-auto rounded-xl border border-gray-200">
              <table className="w-full text-right text-xs">
                <thead className="bg-gray-100/80 text-gray-700">
                  <tr>
                    <th className="p-2.5">العلف / Fourrage</th>
                    <th className="p-2.5">النوع</th>
                    <th className="p-2.5">كمية المادة الجافة (كغ MS)</th>
                    <th className="p-2.5">الوزن الخام التقديري (كغ طازج)</th>
                    <th className="p-2.5">الطاقة (UFL)</th>
                    <th className="p-2.5">البروتين (PDI غ)</th>
                    <th className="p-2.5">التكلفة (دج)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {detailedComponents.map((item) => (
                    <tr key={item.ingredientId} className="hover:bg-gray-50/80">
                      <td className="p-2.5 font-semibold text-gray-900">
                        {item.nameDisplay}
                      </td>
                      <td className="p-2.5">
                        <Badge
                          variant="secondary"
                          className={
                            item.type === "forage"
                              ? "bg-emerald-100 text-emerald-800"
                              : item.type === "concentrate"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-blue-100 text-blue-800"
                          }
                        >
                          {item.type === "forage"
                            ? "مالئ خشن"
                            : item.type === "concentrate"
                            ? "مركز"
                            : item.type === "mineral"
                            ? "معدني"
                            : "مكمل"}
                        </Badge>
                      </td>
                      <td className="p-2.5">
                        {isEditing ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleQuantityChange(item.ingredientId, -0.5)}
                              className="h-6 w-6 rounded bg-gray-200 text-sm font-bold hover:bg-gray-300"
                            >
                              -
                            </button>
                            <span className="w-12 text-center font-bold">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => handleQuantityChange(item.ingredientId, 0.5)}
                              className="h-6 w-6 rounded bg-gray-200 text-sm font-bold hover:bg-gray-300"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <span className="font-bold text-purple-700">{item.quantity} كغ</span>
                        )}
                      </td>
                      <td className="p-2.5 text-gray-600">
                        {item.freshWeight.toFixed(1)} كغ ({item.dryMatter}% MS)
                      </td>
                      <td className="p-2.5 text-purple-700">{item.ufl.toFixed(2)}</td>
                      <td className="p-2.5 text-blue-700">{Math.round(item.pdi)}</td>
                      <td className="p-2.5 font-medium text-slate-700">{Math.round(item.cost)} دج</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Reasoning / AI Context */}
            {proposal.reasoning && (
              <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-3 text-xs text-purple-900">
                <p className="font-semibold flex items-center gap-1.5 mb-1">
                  <Sparkles className="h-4 w-4 text-purple-600" />
                  أساس صياغة العليقة (INRA 2018):
                </p>
                <p className="leading-relaxed text-gray-700">{proposal.reasoning}</p>
              </div>
            )}

            {/* Warnings and Alerts */}
            {((proposal.warnings && proposal.warnings.length > 0) ||
              validationResult.warnings.length > 0) && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="font-semibold flex items-center gap-1.5 text-amber-800 mb-1.5">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  تنبيهات السلامة والوقاية الغذائية:
                </p>
                <ul className="list-inside list-disc space-y-1">
                  {Array.from(new Set([...(proposal.warnings || []), ...validationResult.warnings])).map(
                    (warn, idx) => (
                      <li key={idx} className="text-amber-800">
                        {warn}
                      </li>
                    )
                  )}
                </ul>
              </div>
            )}

            {/* Recommendations */}
            {((proposal.recommendations && proposal.recommendations.length > 0) ||
              validationResult.recommendations.length > 0) && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
                <p className="font-semibold flex items-center gap-1.5 text-blue-800 mb-1.5">
                  <Info className="h-4 w-4 text-blue-600" />
                  توصيات الإدارة والتطبيق العملي:
                </p>
                <ul className="list-inside list-disc space-y-1">
                  {Array.from(
                    new Set([...(proposal.recommendations || []), ...validationResult.recommendations])
                  ).map((rec, idx) => (
                    <li key={idx} className="text-blue-800">
                      {rec}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Action Buttons: Explicit Review and Save Ration */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3">
              <div className="text-xs text-gray-500">
                {savedSuccess ? (
                  <span className="flex items-center gap-1.5 text-green-700 font-medium">
                    <CheckCircle2 className="h-4 w-4" />
                    تم اعتماد العليقة وحفظها في قاعدة البيانات المحلية (localStorage).
                  </span>
                ) : (
                  <span>
                    انقر فوق الزر أدناه لاعتماد هذه العليقة وتخزينها رسميًا في سجل العلائق.
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {savedSuccess ? (
                  <>
                    <Button
                      type="button"
                      disabled
                      className="bg-green-600 text-white cursor-default"
                    >
                      <Check className="mr-2 h-4 w-4" />
                      تم الحفظ بنجاح
                    </Button>

                    {onNavigateToRations && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={onNavigateToRations}
                        className="border-purple-300 text-purple-700 hover:bg-purple-50"
                      >
                        <ExternalLink className="mr-1.5 h-4 w-4" />
                        عرض في قسم تكوين العليقة
                      </Button>
                    )}
                  </>
                ) : (
                  <Button
                    type="button"
                    onClick={handleSave}
                    className="bg-gradient-to-r from-purple-600 to-indigo-600 font-bold text-white shadow-md hover:from-purple-700 hover:to-indigo-700 px-6 py-2.5 text-sm"
                  >
                    <Save className="mr-2 h-4 w-4" />
                    Review and Save Ration / مراجعة وحفظ العليقة
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
