"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Layers,
  Plus,
  Edit,
  Trash2,
  Users,
  Droplet,
  Shuffle,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  CheckCircle,
  X,
  Sparkles,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import type { Cow, ProductionGroup } from "@/types"
import { generateId } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"

interface ProductionGroupsProps {
  cows: Cow[]
  setCows: (cows: Cow[]) => void
  groups: ProductionGroup[]
  setGroups: (groups: ProductionGroup[]) => void
}

const PRESET_COLORS = [
  "#3b82f6", // أزرق
  "#10b981", // أخضر
  "#f59e0b", // برتقالي
  "#ef4444", // أحمر
  "#8b5cf6", // بنفسجي
  "#06b6d4", // سماوي
  "#6b7280", // رمادي (للجافة عادة)
]

export function ProductionGroups({ cows, setCows, groups, setGroups }: ProductionGroupsProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingGroup, setEditingGroup] = useState<ProductionGroup | null>(null)
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null)
  const [assignDialogGroupId, setAssignDialogGroupId] = useState<string | null>(null)
  const [assignSearch, setAssignSearch] = useState("")

  const [formData, setFormData] = useState<Partial<ProductionGroup>>({
    name: "",
    description: "",
    minMilkProduction: 0,
    maxMilkProduction: 999,
    isDryGroup: false,
    color: PRESET_COLORS[0],
  })

  const openAddDialog = () => {
    setEditingGroup(null)
    setFormData({
      name: "",
      description: "",
      minMilkProduction: 0,
      maxMilkProduction: 999,
      isDryGroup: false,
      color: PRESET_COLORS[groups.length % PRESET_COLORS.length],
    })
    setDialogOpen(true)
  }

  const openEditDialog = (group: ProductionGroup) => {
    setEditingGroup(group)
    setFormData(group)
    setDialogOpen(true)
  }

  const handleSave = () => {
    if (!formData.name?.trim()) {
      toast({
        title: "أدخل اسم المجموعة / Nom requis",
        type: "error",
      })
      return
    }

    if (editingGroup) {
      setGroups(
        groups.map((g) =>
          g.id === editingGroup.id ? ({ ...editingGroup, ...formData } as ProductionGroup) : g
        )
      )
      toast({
        title: "✅ تم تعديل المجموعة / Groupe modifié",
        description: formData.name,
        type: "success",
      })
    } else {
      const newGroup: ProductionGroup = {
        id: generateId(),
        name: formData.name!,
        description: formData.description,
        minMilkProduction: formData.isDryGroup ? 0 : formData.minMilkProduction ?? 0,
        maxMilkProduction: formData.isDryGroup ? 0 : formData.maxMilkProduction ?? 999,
        isDryGroup: formData.isDryGroup ?? false,
        color: formData.color ?? PRESET_COLORS[0],
        createdAt: new Date().toISOString(),
      }
      setGroups([...groups, newGroup])
      toast({
        title: "✅ تم إنشاء المجموعة / Groupe créé",
        description: newGroup.name,
        type: "success",
      })
    }
    setDialogOpen(false)
  }

  const handleDelete = (id: string) => {
    const group = groups.find((g) => g.id === id)
    // إلغاء تعيين الأبقار من هذي المجموعة قبل حذفها
    setCows(cows.map((c) => (c.groupId === id ? { ...c, groupId: undefined } : c)))
    setGroups(groups.filter((g) => g.id !== id))
    toast({
      title: "🗑️ تم حذف المجموعة / Groupe supprimé",
      description: group ? `${group.name} - تم إلغاء تعيين أبقارها` : undefined,
      type: "success",
    })
  }

  // إنشاء المجموعات القياسية الشائعة بضغطة واحدة (Groupe 1, 2, 3, Taries)
  const handleCreateStandardGroups = () => {
    const standardGroups: Omit<ProductionGroup, "id" | "createdAt">[] = [
      { name: "Groupe 1 - Haute production", description: "عالي الإنتاج / ~40 لتر", minMilkProduction: 35, maxMilkProduction: 999, isDryGroup: false, color: "#3b82f6" },
      { name: "Groupe 2 - Production moyenne", description: "إنتاج متوسط / ~30 لتر", minMilkProduction: 25, maxMilkProduction: 35, isDryGroup: false, color: "#10b981" },
      { name: "Groupe 3 - Production faible", description: "إنتاج منخفض / ~20 لتر", minMilkProduction: 10, maxMilkProduction: 25, isDryGroup: false, color: "#f59e0b" },
      { name: "Groupe 4 - Taries", description: "أبقار جافة / Vaches taries", minMilkProduction: 0, maxMilkProduction: 0, isDryGroup: true, color: "#6b7280" },
    ]

    const existingNames = new Set(groups.map((g) => g.name))
    const toCreate = standardGroups.filter((g) => !existingNames.has(g.name))

    if (toCreate.length === 0) {
      toast({
        title: "المجموعات القياسية موجودة أصلاً / Déjà créés",
        type: "info",
      })
      return
    }

    const newGroups: ProductionGroup[] = toCreate.map((g) => ({
      ...g,
      id: generateId(),
      createdAt: new Date().toISOString(),
    }))

    setGroups([...groups, ...newGroups])
    toast({
      title: "✅ تم إنشاء المجموعات القياسية / Groupes créés",
      description: `${newGroups.length} مجموعات جديدة - Groupe 1 (35L+)، Groupe 2 (25-35L)، Groupe 3 (10-25L)، Taries`,
      type: "success",
    })
  }

  // توزيع كل الأبقار تلقائياً على المجموعات حسب إنتاجها الفعلي
  const handleAutoAssign = () => {
    if (groups.length === 0) {
      toast({
        title: "أنشئ مجموعات أولاً / Créez des groupes d'abord",
        type: "error",
      })
      return
    }

    const dryGroup = groups.find((g) => g.isDryGroup)
    // نرتب المجموعات (غير الجافة) تنازلياً حسب الحد الأدنى، عشان لو فيه تداخل بالنطاقات نعطي الأولوية للمجموعة الأعلى
    const lactatingGroups = groups
      .filter((g) => !g.isDryGroup)
      .sort((a, b) => b.minMilkProduction - a.minMilkProduction)

    let assignedCount = 0
    let unmatchedCount = 0

    const updatedCows = cows.map((cow) => {
      const isDry = cow.pregnancyStatus === "dry" || cow.dailyMilkProduction <= 0

      if (isDry) {
        if (dryGroup) {
          assignedCount++
          return { ...cow, groupId: dryGroup.id, dailyMilkProduction: 0, pregnancyStatus: "dry" as const }
        }
        unmatchedCount++
        return cow
      }

      const matchedGroup = lactatingGroups.find(
        (g) => cow.dailyMilkProduction >= g.minMilkProduction && cow.dailyMilkProduction < g.maxMilkProduction
      )

      if (matchedGroup) {
        assignedCount++
        return { ...cow, groupId: matchedGroup.id }
      }

      unmatchedCount++
      return cow
    })

    setCows(updatedCows)

    toast({
      title: "🔀 تم التوزيع التلقائي / Répartition automatique",
      description:
        unmatchedCount > 0
          ? `${assignedCount} بقرة تم توزيعها، ${unmatchedCount} بقرة ما لها مجموعة مناسبة (وسّع نطاقات المجموعات)`
          : `تم توزيع كل الأبقار (${assignedCount}) على المجموعات بنجاح`,
      type: unmatchedCount > 0 ? "info" : "success",
    })
  }

  const handleAssignCowToGroup = (cowId: string, groupId: string | null) => {
    const targetGroup = groupId ? groups.find((g) => g.id === groupId) : null
    setCows(
      cows.map((c) => {
        if (c.id !== cowId) return c
        // لو المجموعة الهدف "جافة" (Taries)، نصفّر الإنتاج تلقائياً ونحدّث حالة الحمل - بدون تدخل يدوي
        if (targetGroup?.isDryGroup) {
          return { ...c, groupId: groupId ?? undefined, dailyMilkProduction: 0, pregnancyStatus: "dry" as const }
        }
        return { ...c, groupId: groupId ?? undefined }
      })
    )
  }

  const unassignedCows = cows.filter((c) => !c.groupId || !groups.find((g) => g.id === c.groupId))
  const filteredUnassignedCows = unassignedCows.filter(
    (c) =>
      c.name.toLowerCase().includes(assignSearch.toLowerCase()) ||
      c.earTag.toLowerCase().includes(assignSearch.toLowerCase())
  )

  const getGroupCows = (groupId: string) => cows.filter((c) => c.groupId === groupId)
  const getGroupAvgProduction = (groupId: string) => {
    const groupCows = getGroupCows(groupId)
    if (groupCows.length === 0) return 0
    return groupCows.reduce((sum, c) => sum + c.dailyMilkProduction, 0) / groupCows.length
  }

  const totalCows = cows.length
  const totalGroups = groups.length
  
  // 👈 التعديل تم هنا: حساب المتوسط للأبقار الحلوب فقط
  const lactatingCows = cows.filter((c) => c.pregnancyStatus !== "dry" && c.dailyMilkProduction > 0)
  const overallAvgProduction =
    lactatingCows.length > 0 
      ? lactatingCows.reduce((sum, c) => sum + c.dailyMilkProduction, 0) / lactatingCows.length 
      : 0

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
            <Layers className="h-8 w-8 text-blue-600" />
            مجموعات الإنتاج / Groupes de production
          </h1>
          <p className="text-gray-600">
            نظّم قطيعك لمجموعات حسب مستوى الإنتاج وغذّي كل مجموعة بوجبة موحّدة
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleCreateStandardGroups}>
            <Sparkles className="h-4 w-4 mr-2" />
            مجموعات قياسية / Groupes standards
          </Button>
          <Button onClick={openAddDialog} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="h-4 w-4 mr-2" />
            إنشاء مجموعة / Nouveau groupe
          </Button>
        </div>
      </motion.div>

      {/* متابعة القطيع - ملخص عام */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">إجمالي الأبقار</p>
                <p className="text-2xl font-bold text-gray-900">{totalCows}</p>
              </div>
              <Users className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">عدد المجموعات</p>
                <p className="text-2xl font-bold text-gray-900">{totalGroups}</p>
              </div>
              <Layers className="h-8 w-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">متوسط الإنتاج (للحلوب)</p>
                <p className="text-2xl font-bold text-gray-900">{overallAvgProduction.toFixed(1)} L</p>
              </div>
              <Droplet className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card className={unassignedCows.length > 0 ? "border-orange-300" : ""}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">بدون مجموعة</p>
                <p className={`text-2xl font-bold ${unassignedCows.length > 0 ? "text-orange-600" : "text-gray-900"}`}>
                  {unassignedCows.length}
                </p>
              </div>
              <AlertCircle className={`h-8 w-8 ${unassignedCows.length > 0 ? "text-orange-500" : "text-gray-300"}`} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* زر التوزيع التلقائي */}
      {groups.length > 0 && cows.length > 0 && (
        <Card className="bg-gradient-to-r from-indigo-50 to-blue-50 border-indigo-200">
          <CardContent className="p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <p className="font-medium text-indigo-900">توزيع تلقائي حسب الإنتاج الفعلي</p>
              <p className="text-sm text-indigo-700">
                يوزّع كل الأبقار على المجموعات المناسبة حسب إنتاجها اليومي بضغطة واحدة
              </p>
            </div>
            <Button onClick={handleAutoAssign} className="bg-indigo-600 hover:bg-indigo-700 whitespace-nowrap">
              <Shuffle className="h-4 w-4 mr-2" />
              توزيع تلقائي / Répartir
            </Button>
          </CardContent>
        </Card>
      )}

      {/* قائمة المجموعات */}
      {groups.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Layers className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 mb-4">لا توجد مجموعات إنتاج بعد</p>
            <Button variant="outline" onClick={handleCreateStandardGroups}>
              <Sparkles className="h-4 w-4 mr-2" />
              إنشاء المجموعات القياسية تلقائياً
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groups.map((group) => {
            const groupCows = getGroupCows(group.id)
            const avgProd = getGroupAvgProduction(group.id)
            const isExpanded = expandedGroupId === group.id

            return (
              <motion.div key={group.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <Card style={{ borderTopWidth: "4px", borderTopColor: group.color }}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg flex items-center gap-2">
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: group.color }} />
                          {group.name}
                        </CardTitle>
                        {group.description && <p className="text-sm text-gray-600 mt-1">{group.description}</p>}
                        <div className="mt-2">
                          {group.isDryGroup ? (
                            <Badge className="bg-gray-100 text-gray-800">تجفيف / Taries</Badge>
                          ) : (
                            <Badge variant="outline">
                              {group.minMilkProduction} - {group.maxMilkProduction >= 999 ? "∞" : group.maxMilkProduction} لتر/يوم
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEditDialog(group)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(group.id)}>
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-3 mb-3 text-sm">
                      <div>
                        <span className="text-gray-600">عدد الأبقار:</span>
                        <p className="font-bold text-lg">{groupCows.length}</p>
                      </div>
                      <div>
                        <span className="text-gray-600">متوسط الإنتاج الفعلي:</span>
                        <p className="font-bold text-lg">{avgProd.toFixed(1)} L</p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 text-xs"
                        onClick={() => setExpandedGroupId(isExpanded ? null : group.id)}
                      >
                        {isExpanded ? <ChevronUp className="h-3.5 w-3.5 mr-1" /> : <ChevronDown className="h-3.5 w-3.5 mr-1" />}
                        الأبقار ({groupCows.length})
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 text-xs"
                        onClick={() => setAssignDialogGroupId(group.id)}
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" />
                        إضافة أبقار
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
                          <div className="border-t pt-2 mt-2 space-y-1 max-h-48 overflow-y-auto">
                            {groupCows.length === 0 ? (
                              <p className="text-xs text-gray-400 text-center py-2">لا توجد أبقار بهذي المجموعة</p>
                            ) : (
                              groupCows.map((cow) => (
                                <div
                                  key={cow.id}
                                  className="flex items-center justify-between text-xs bg-gray-50 rounded px-2 py-1.5"
                                >
                                  <span>
                                    {cow.name} <span className="text-gray-400">({cow.earTag})</span>
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <span className="text-gray-600">{cow.dailyMilkProduction} L</span>
                                    <button
                                      onClick={() => handleAssignCowToGroup(cow.id, null)}
                                      className="text-red-500 hover:text-red-700"
                                      title="إزالة من المجموعة"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))
                            )}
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
      )}

      {/* الأبقار غير المصنفة */}
      {unassignedCows.length > 0 && (
        <Card className="border-orange-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-orange-900">
              <AlertCircle className="h-5 w-5" />
              أبقار بدون مجموعة ({unassignedCows.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {unassignedCows.map((cow) => (
                <div
                  key={cow.id}
                  className="flex items-center justify-between p-3 bg-orange-50 rounded-lg text-sm"
                >
                  <div>
                    <span className="font-medium">{cow.name}</span>{" "}
                    <span className="text-gray-500">({cow.earTag})</span>{" "}
                    <span className="text-gray-600">- {cow.dailyMilkProduction} L/j</span>
                  </div>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) handleAssignCowToGroup(cow.id, e.target.value)
                    }}
                    className="text-xs border border-gray-300 rounded-md px-2 py-1.5 bg-white"
                  >
                    <option value="" disabled>
                      اختر مجموعة...
                    </option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add/Edit Group Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingGroup ? "تعديل المجموعة / Modifier" : "إنشاء مجموعة / Nouveau groupe"}</DialogTitle>
            <DialogDescription>حدد اسم المجموعة ونطاق الإنتاج اللي يصنّف الأبقار ضمنها</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium">اسم المجموعة *</label>
              <Input
                value={formData.name}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, name: e.target.value })}
                placeholder="مثال: Groupe 1 - Haute production"
              />
            </div>
            <div>
              <label className="text-sm font-medium">وصف (اختياري)</label>
              <Input
                value={formData.description}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFormData({ ...formData, description: e.target.value })
                }
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isDryGroup"
                checked={formData.isDryGroup ?? false}
                onChange={(e) => setFormData({ ...formData, isDryGroup: e.target.checked })}
                className="h-4 w-4"
              />
              <label htmlFor="isDryGroup" className="text-sm font-medium">
                مجموعة أبقار جافة (Taries) - بدون إنتاج حليب
              </label>
            </div>

            {!formData.isDryGroup && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">الحد الأدنى للإنتاج (لتر/يوم)</label>
                  <Input
                    type="number"
                    value={formData.minMilkProduction}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, minMilkProduction: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">الحد الأقصى (999 = بدون حد)</label>
                  <Input
                    type="number"
                    value={formData.maxMilkProduction}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, maxMilkProduction: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-sm font-medium mb-2 block">اللون المميز</label>
              <div className="flex gap-2 flex-wrap">
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setFormData({ ...formData, color })}
                    className={`h-8 w-8 rounded-full border-2 ${
                      formData.color === color ? "border-gray-900" : "border-transparent"
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              إلغاء
            </Button>
            <Button onClick={handleSave}>{editingGroup ? "حفظ التعديلات" : "إنشاء"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Cows Dialog */}
      <Dialog open={!!assignDialogGroupId} onOpenChange={(open) => !open && setAssignDialogGroupId(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              إضافة أبقار لـ{groups.find((g) => g.id === assignDialogGroupId)?.name}
            </DialogTitle>
            <DialogDescription>اختر أبقار من القائمة لإضافتها لهذي المجموعة</DialogDescription>
          </DialogHeader>
          <div className="relative mb-2">
            <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              value={assignSearch}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAssignSearch(e.target.value)}
              placeholder="ابحث بالاسم أو رقم اللوحة..."
              className="pl-10"
            />
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {cows
              .filter(
                (c) =>
                  c.name.toLowerCase().includes(assignSearch.toLowerCase()) ||
                  c.earTag.toLowerCase().includes(assignSearch.toLowerCase())
              )
              .map((cow) => {
                const isInThisGroup = cow.groupId === assignDialogGroupId
                const currentGroup = groups.find((g) => g.id === cow.groupId)
                return (
                  <div
                    key={cow.id}
                    className={`flex items-center justify-between p-3 rounded-lg border text-sm ${
                      isInThisGroup ? "bg-green-50 border-green-300" : "bg-gray-50 border-gray-200"
                    }`}
                  >
                    <div>
                      <span className="font-medium">{cow.name}</span>{" "}
                      <span className="text-gray-500">({cow.earTag})</span>
                      <p className="text-xs text-gray-500">
                        {cow.dailyMilkProduction} L/j
                        {currentGroup && !isInThisGroup ? ` — حالياً في ${currentGroup.name}` : ""}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={isInThisGroup ? "outline" : "default"}
                      onClick={() =>
                        handleAssignCowToGroup(cow.id, isInThisGroup ? null : assignDialogGroupId)
                      }
                    >
                      {isInThisGroup ? (
                        <>
                          <CheckCircle className="h-3.5 w-3.5 mr-1 text-green-600" />
                          مُضافة
                        </>
                      ) : (
                        "إضافة"
                      )}
                    </Button>
                  </div>
                )
              })}
          </div>
          <DialogFooter>
            <Button onClick={() => setAssignDialogGroupId(null)}>تم</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
