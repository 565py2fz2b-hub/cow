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

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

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

import type {
  Cow,
  ProductionGroup,
} from "@/types"

import { generateId } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"

interface ProductionGroupsProps {
  cows: Cow[]
  setCows: (cows: Cow[]) => void
  groups: ProductionGroup[]
  setGroups: (groups: ProductionGroup[]) => void
}

const PRESET_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#6b7280",
]

// ==========================================
// تصنيف الحيوانات
// ==========================================

function isHeiferCow(
  cow: Cow
): boolean {
  if (cow.animalCategory) {
    return (
      cow.animalCategory === "heifer"
    )
  }

  return cow.isHeifer === true
}

function isDryCow(
  cow: Cow
): boolean {
  if (cow.animalCategory) {
    return (
      cow.animalCategory === "dryCow"
    )
  }

  return (
    cow.pregnancyStatus === "dry"
  )
}

function isLactatingCow(
  cow: Cow
): boolean {
  if (cow.animalCategory) {
    return (
      cow.animalCategory ===
      "lactatingCow"
    )
  }

  return (
    !isHeiferCow(cow) &&
    !isDryCow(cow)
  )
}

// ==========================================
// التعرف على مجموعة العجلات
// ==========================================

function isHeiferGroup(
  group: ProductionGroup
): boolean {
  const groupName =
    group.name
      .trim()
      .toLowerCase()

  return (
    groupName.includes("génisse") ||
    groupName.includes("genisse") ||
    groupName.includes("heifer") ||
    groupName.includes("عجلة") ||
    groupName.includes("عجلات")
  )
}

// ==========================================
// عرض نوع الحيوان
// ==========================================

function getAnimalLabel(
  cow: Cow
): string {
  if (isHeiferCow(cow)) {
    return "عجلة / Génisse"
  }

  if (isDryCow(cow)) {
    return "بقرة جافة / Tarie"
  }

  const milkProduction =
    Number.isFinite(
      cow.dailyMilkProduction
    )
      ? Math.max(
          0,
          cow.dailyMilkProduction
        )
      : 0

  return `${milkProduction} L/j`
}

// ==========================================
// التحقق من توافق الحيوان مع المجموعة
// ==========================================

function canAssignCowToGroup(
  cow: Cow,
  group: ProductionGroup
): boolean {
  if (isHeiferGroup(group)) {
    return isHeiferCow(cow)
  }

  if (group.isDryGroup) {
    return (
      isDryCow(cow) &&
      !isHeiferCow(cow)
    )
  }

  return isLactatingCow(cow)
}

export function ProductionGroups({
  cows,
  setCows,
  groups,
  setGroups,
}: ProductionGroupsProps) {
  const [
    dialogOpen,
    setDialogOpen,
  ] = useState(false)

  const [
    editingGroup,
    setEditingGroup,
  ] =
    useState<ProductionGroup | null>(
      null
    )

  const [
    expandedGroupId,
    setExpandedGroupId,
  ] =
    useState<string | null>(null)

  const [
    assignDialogGroupId,
    setAssignDialogGroupId,
  ] =
    useState<string | null>(null)

  const [
    assignSearch,
    setAssignSearch,
  ] = useState("")

  const [
    formData,
    setFormData,
  ] =
    useState<
      Partial<ProductionGroup>
    >({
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
      color:
        PRESET_COLORS[
          groups.length %
            PRESET_COLORS.length
        ],
    })

    setDialogOpen(true)
  }

  const openEditDialog = (
    group: ProductionGroup
  ) => {
    setEditingGroup(group)
    setFormData(group)
    setDialogOpen(true)
  }

  // ========================================
  // حفظ المجموعة
  // ========================================

  const handleSave = () => {
    const name =
      formData.name?.trim()

    if (!name) {
      toast({
        title:
          "أدخل اسم المجموعة / Nom requis",
        type: "error",
      })

      return
    }

    const isDryGroup =
      formData.isDryGroup ?? false

    const minMilkProduction =
      isDryGroup
        ? 0
        : Math.max(
            0,
            formData.minMilkProduction ??
              0
          )

    const maxMilkProduction =
      isDryGroup
        ? 0
        : Math.max(
            0,
            formData.maxMilkProduction ??
              999
          )

    if (
      !isDryGroup &&
      !isHeiferGroup({
        ...(editingGroup ?? {
          id: "",
          createdAt: "",
        }),
        ...formData,
        name,
        minMilkProduction,
        maxMilkProduction,
        isDryGroup,
        color:
          formData.color ??
          PRESET_COLORS[0],
      } as ProductionGroup) &&
      maxMilkProduction <=
        minMilkProduction
    ) {
      toast({
        title:
          "نطاق الإنتاج غير صحيح",
        description:
          "الحد الأقصى يجب أن يكون أكبر من الحد الأدنى",
        type: "error",
      })

      return
    }

    if (editingGroup) {
      const updatedGroup:
        ProductionGroup = {
        ...editingGroup,
        ...formData,
        name,
        minMilkProduction,
        maxMilkProduction,
        isDryGroup,
        color:
          formData.color ??
          editingGroup.color ??
          PRESET_COLORS[0],
      }

      setGroups(
        groups.map((group) =>
          group.id ===
          editingGroup.id
            ? updatedGroup
            : group
        )
      )

      toast({
        title:
          "✅ تم تعديل المجموعة / Groupe modifié",
        description: name,
        type: "success",
      })
    } else {
      const newGroup:
        ProductionGroup = {
        id: generateId(),
        name,
        description:
          formData.description,
        minMilkProduction,
        maxMilkProduction,
        isDryGroup,
        color:
          formData.color ??
          PRESET_COLORS[0],
        createdAt:
          new Date().toISOString(),
      }

      setGroups([
        ...groups,
        newGroup,
      ])

      toast({
        title:
          "✅ تم إنشاء المجموعة / Groupe créé",
        description: newGroup.name,
        type: "success",
      })
    }

    setDialogOpen(false)
  }

  // ========================================
  // حذف المجموعة
  // ========================================

  const handleDelete = (
    id: string
  ) => {
    const group =
      groups.find(
        (item) => item.id === id
      )

    setCows(
      cows.map((cow) =>
        cow.groupId === id
          ? {
              ...cow,
              groupId: undefined,
            }
          : cow
      )
    )

    setGroups(
      groups.filter(
        (item) => item.id !== id
      )
    )

    toast({
      title:
        "🗑️ تم حذف المجموعة / Groupe supprimé",
      description: group
        ? `${group.name}، تم إلغاء تعيين الحيوانات الموجودة فيها`
        : undefined,
      type: "success",
    })
  }

  // ========================================
  // إنشاء المجموعات القياسية
  // ========================================

  const handleCreateStandardGroups =
    () => {
      const standardGroups:
        Omit<
          ProductionGroup,
          "id" | "createdAt"
        >[] = [
        {
          name: "Génisses",
          description:
            "عجلات / Heifers",
          minMilkProduction: 0,
          maxMilkProduction: 0,
          isDryGroup: false,
          color: "#8b5cf6",
        },
        {
          name:
            "Groupe 1 - Haute production",
          description:
            "عالي الإنتاج / 35 لتر فأكثر",
          minMilkProduction: 35,
          maxMilkProduction: 999,
          isDryGroup: false,
          color: "#3b82f6",
        },
        {
          name:
            "Groupe 2 - Production moyenne",
          description:
            "إنتاج متوسط / من 25 إلى أقل من 35 لتر",
          minMilkProduction: 25,
          maxMilkProduction: 35,
          isDryGroup: false,
          color: "#10b981",
        },
        {
          name:
            "Groupe 3 - Production faible",
          description:
            "إنتاج منخفض / أقل من 25 لتر",
          minMilkProduction: 0,
          maxMilkProduction: 25,
          isDryGroup: false,
          color: "#f59e0b",
        },
        {
          name:
            "Groupe 4 - Taries",
          description:
            "أبقار جافة / Vaches taries",
          minMilkProduction: 0,
          maxMilkProduction: 0,
          isDryGroup: true,
          color: "#6b7280",
        },
      ]

      const existingNames =
        new Set(
          groups.map((group) =>
            group.name
              .trim()
              .toLowerCase()
          )
        )

      const groupsToCreate =
        standardGroups.filter(
          (group) =>
            !existingNames.has(
              group.name
                .trim()
                .toLowerCase()
            )
        )

      if (
        groupsToCreate.length === 0
      ) {
        toast({
          title:
            "المجموعات القياسية موجودة أصلاً / Déjà créés",
          type: "info",
        })

        return
      }

      const newGroups:
        ProductionGroup[] =
        groupsToCreate.map(
          (group) => ({
            ...group,
            id: generateId(),
            createdAt:
              new Date().toISOString(),
          })
        )

      setGroups([
        ...groups,
        ...newGroups,
      ])

      toast({
        title:
          "✅ تم إنشاء المجموعات القياسية / Groupes créés",
        description:
          `${newGroups.length} مجموعات جديدة، تشمل مجموعة العجلات Génisses`,
        type: "success",
      })
    }
// ========================================
  // التوزيع التلقائي
  // ========================================

  const handleAutoAssign = () => {
    if (groups.length === 0) {
      toast({
        title:
          "أنشئ مجموعات أولاً / Créez des groupes d'abord",
        type: "error",
      })

      return
    }

    const dryGroup =
      groups.find(
        (group) => group.isDryGroup
      )

    const heiferGroup =
      groups.find(
        (group) =>
          isHeiferGroup(group)
      )

    const lactatingGroups =
      groups
        .filter(
          (group) =>
            !group.isDryGroup &&
            !isHeiferGroup(group)
        )
        .sort(
          (a, b) =>
            b.minMilkProduction -
            a.minMilkProduction
        )

    let assignedCount = 0
    let unmatchedCount = 0

    const updatedCows =
      cows.map((cow) => {
        // عجلات
        if (
          isHeiferCow(cow)
        ) {
          if (heiferGroup) {
            assignedCount++

            return {
              ...cow,
              groupId:
                heiferGroup.id,
            }
          }

          unmatchedCount++
          return cow
        }

        // أبقار جافة
        if (
          isDryCow(cow)
        ) {
          if (dryGroup) {
            assignedCount++

            return {
              ...cow,
              groupId:
                dryGroup.id,
              dailyMilkProduction: 0,
              pregnancyStatus:
                "dry" as const,
            }
          }

          unmatchedCount++
          return cow
        }

        // أبقار حلوب
        const matchedGroup =
          lactatingGroups.find(
            (group) =>
              cow.dailyMilkProduction >=
                group.minMilkProduction &&
              cow.dailyMilkProduction <
                group.maxMilkProduction
          )

        if (
          matchedGroup
        ) {
          assignedCount++

          return {
            ...cow,
            groupId:
              matchedGroup.id,
          }
        }

        unmatchedCount++
        return cow
      })

    setCows(updatedCows)

    toast({
      title:
        "🔀 تم التوزيع التلقائي / Répartition automatique",

      description:
        unmatchedCount > 0
          ? `${assignedCount} بقرة تم توزيعها، ${unmatchedCount} لم يتم توزيعها`
          : `تم توزيع كل الأبقار (${assignedCount}) بنجاح`,

      type:
        unmatchedCount > 0
          ? "info"
          : "success",
    })
  }

  // ========================================
  // تعيين بقرة إلى مجموعة
  // ========================================

  const handleAssignCowToGroup = (
    cowId: string,
    groupId: string | null
  ) => {
    const targetGroup =
      groupId
        ? groups.find(
            (group) =>
              group.id ===
              groupId
          )
        : null

    setCows(
      cows.map((cow) => {
        if (
          cow.id !== cowId
        ) {
          return cow
        }

        // إزالة من المجموعة
        if (
          !targetGroup
        ) {
          return {
            ...cow,
            groupId:
              undefined,
          }
        }

        // منع وضع غير العجلات داخل Génisses
        if (
          isHeiferGroup(
            targetGroup
          )
        ) {
          if (
            !isHeiferCow(cow)
          ) {
            toast({
              title:
                "هذه المجموعة مخصصة للعجلات فقط",
              type: "error",
            })

            return cow
          }

          return {
            ...cow,
            groupId:
              targetGroup.id,
          }
        }

        // مجموعة الجافة
        if (
          targetGroup.isDryGroup
        ) {
          if (
            isHeiferCow(cow)
          ) {
            toast({
              title:
                "لا يمكن إضافة عجلة إلى مجموعة Taries",
              type: "error",
            })

            return cow
          }

          return {
            ...cow,
            groupId:
              targetGroup.id,
            dailyMilkProduction: 0,
            pregnancyStatus:
              "dry" as const,
          }
        }

        // مجموعات الحلوب
        if (
          !isLactatingCow(cow)
        ) {
          toast({
            title:
              "هذه المجموعة مخصصة للأبقار الحلوب فقط",
            type: "error",
          })

          return cow
        }

        return {
          ...cow,
          groupId:
            targetGroup.id,
        }
      })
    )
  }

  // ========================================
  // بيانات مساعدة
  // ========================================

  const unassignedCows =
    cows.filter(
      (cow) =>
        !cow.groupId ||
        !groups.find(
          (group) =>
            group.id ===
            cow.groupId
        )
    )

  const filteredUnassignedCows =
    unassignedCows.filter(
      (cow) =>
        cow.name
          .toLowerCase()
          .includes(
            assignSearch.toLowerCase()
          ) ||
        cow.earTag
          .toLowerCase()
          .includes(
            assignSearch.toLowerCase()
          )
    )

  const getGroupCows = (
    groupId: string
  ) =>
    cows.filter(
      (cow) =>
        cow.groupId ===
        groupId
    )

  const getGroupAvgProduction = (
    groupId: string
  ) => {
    const groupCows =
      getGroupCows(groupId)
        .filter(
          isLactatingCow
        )

    if (
      groupCows.length === 0
    ) {
      return 0
    }

    return (
      groupCows.reduce(
        (sum, cow) =>
          sum +
          cow.dailyMilkProduction,
        0
      ) /
      groupCows.length
    )
  }

  const totalCows =
    cows.length

  const totalGroups =
    groups.length

  const lactatingCows =
    cows.filter(
      (cow) =>
        isLactatingCow(
          cow
        ) &&
        cow.dailyMilkProduction >
          0
    )

  const overallAvgProduction =
    lactatingCows.length > 0
      ? lactatingCows.reduce(
          (sum, cow) =>
            sum +
            cow.dailyMilkProduction,
          0
        ) /
        lactatingCows.length
      : 0

  return (
    <div className="space-y-6 pb-20">
{/* Header */}
      <motion.div
        initial={{
          opacity: 0,
          y: 20,
        }}
        animate={{
          opacity: 1,
          y: 0,
        }}
        className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
      >
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold text-gray-900">
            <Layers className="h-8 w-8 text-blue-600" />

            مجموعات الإنتاج / Groupes de production
          </h1>

          <p className="text-gray-600">
            نظّم القطيع إلى مجموعات الحلوب والجافة والعجلات
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={
              handleCreateStandardGroups
            }
          >
            <Sparkles className="mr-2 h-4 w-4" />

            مجموعات قياسية / Groupes standards
          </Button>

          <Button
            onClick={openAddDialog}
            className="bg-blue-600 hover:bg-blue-700"
          >
            <Plus className="mr-2 h-4 w-4" />

            إنشاء مجموعة / Nouveau groupe
          </Button>
        </div>
      </motion.div>

      {/* ملخص القطيع */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">
                  إجمالي الحيوانات
                </p>

                <p className="text-2xl font-bold text-gray-900">
                  {totalCows}
                </p>
              </div>

              <Users className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">
                  عدد المجموعات
                </p>

                <p className="text-2xl font-bold text-gray-900">
                  {totalGroups}
                </p>
              </div>

              <Layers className="h-8 w-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">
                  متوسط الإنتاج للحلوب
                </p>

                <p className="text-2xl font-bold text-gray-900">
                  {overallAvgProduction.toFixed(
                    1
                  )}{" "}
                  L
                </p>
              </div>

              <Droplet className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card
          className={
            unassignedCows.length > 0
              ? "border-orange-300"
              : ""
          }
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">
                  بدون مجموعة
                </p>

                <p
                  className={`text-2xl font-bold ${
                    unassignedCows.length >
                    0
                      ? "text-orange-600"
                      : "text-gray-900"
                  }`}
                >
                  {
                    unassignedCows.length
                  }
                </p>
              </div>

              <AlertCircle
                className={`h-8 w-8 ${
                  unassignedCows.length >
                  0
                    ? "text-orange-500"
                    : "text-gray-300"
                }`}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* التوزيع التلقائي */}
      {groups.length > 0 &&
        cows.length > 0 && (
          <Card className="border-indigo-200 bg-gradient-to-r from-indigo-50 to-blue-50">
            <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="font-medium text-indigo-900">
                  توزيع تلقائي حسب نوع الحيوان والإنتاج
                </p>

                <p className="text-sm text-indigo-700">
                  العجلات إلى Génisses، والأبقار الجافة إلى Taries،
                  والأبقار الحلوب حسب إنتاج الحليب اليومي
                </p>
              </div>

              <Button
                onClick={
                  handleAutoAssign
                }
                className="whitespace-nowrap bg-indigo-600 hover:bg-indigo-700"
              >
                <Shuffle className="mr-2 h-4 w-4" />

                توزيع تلقائي / Répartir
              </Button>
            </CardContent>
          </Card>
        )}

      {/* قائمة المجموعات */}
      {groups.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Layers className="mx-auto mb-4 h-12 w-12 text-gray-400" />

            <p className="mb-4 text-gray-500">
              لا توجد مجموعات إنتاج بعد
            </p>

            <Button
              variant="outline"
              onClick={
                handleCreateStandardGroups
              }
            >
              <Sparkles className="mr-2 h-4 w-4" />

              إنشاء المجموعات القياسية تلقائيًا
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {groups.map((group) => {
            const groupCows =
              getGroupCows(group.id)

            const averageProduction =
              getGroupAvgProduction(
                group.id
              )

            const isExpanded =
              expandedGroupId ===
              group.id

            const groupIsHeifer =
              isHeiferGroup(group)

            return (
              <motion.div
                key={group.id}
                initial={{
                  opacity: 0,
                  y: 10,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                }}
              >
                <Card
                  style={{
                    borderTopWidth:
                      "4px",
                    borderTopColor:
                      group.color,
                  }}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CardTitle className="flex items-center gap-2 text-lg">
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{
                              backgroundColor:
                                group.color,
                            }}
                          />

                          {group.name}
                        </CardTitle>

                        {group.description && (
                          <p className="mt-1 text-sm text-gray-600">
                            {
                              group.description
                            }
                          </p>
                        )}

                        <div className="mt-2">
                          {groupIsHeifer ? (
                            <Badge className="bg-purple-100 text-purple-800 hover:bg-purple-100">
                              عجلات / Génisses
                            </Badge>
                          ) : group.isDryGroup ? (
                            <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100">
                              أبقار جافة / Taries
                            </Badge>
                          ) : (
                            <Badge variant="outline">
                              {
                                group.minMilkProduction
                              }{" "}
                              -{" "}
                              {group.maxMilkProduction >=
                              999
                                ? "∞"
                                : group.maxMilkProduction}{" "}
                              لتر/يوم
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            openEditDialog(
                              group
                            )
                          }
                          title="تعديل المجموعة"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>

                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            handleDelete(
                              group.id
                            )
                          }
                          title="حذف المجموعة"
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent>
                    <div className="mb-3 grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <span className="text-gray-600">
                          عدد الحيوانات:
                        </span>

                        <p className="text-lg font-bold">
                          {
                            groupCows.length
                          }
                        </p>
                      </div>

                      <div>
                        <span className="text-gray-600">
                          {groupIsHeifer ||
                          group.isDryGroup
                            ? "متوسط الإنتاج:"
                            : "متوسط إنتاج الحليب:"}
                        </span>

                        <p className="text-lg font-bold">
                          {averageProduction.toFixed(
                            1
                          )}{" "}
                          L
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 text-xs"
                        onClick={() =>
                          setExpandedGroupId(
                            isExpanded
                              ? null
                              : group.id
                          )
                        }
                      >
                        {isExpanded ? (
                          <ChevronUp className="mr-1 h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="mr-1 h-3.5 w-3.5" />
                        )}

                        الحيوانات (
                        {groupCows.length})
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 text-xs"
                        onClick={() => {
                          setAssignSearch(
                            ""
                          )

                          setAssignDialogGroupId(
                            group.id
                          )
                        }}
                      >
                        <Plus className="mr-1 h-3.5 w-3.5" />

                        إضافة حيوانات
                      </Button>
                    </div>

                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{
                            opacity: 0,
                            height: 0,
                          }}
                          animate={{
                            opacity: 1,
                            height: "auto",
                          }}
                          exit={{
                            opacity: 0,
                            height: 0,
                          }}
                          className="overflow-hidden"
                        >
                          <div className="mt-2 max-h-48 space-y-1 overflow-y-auto border-t pt-2">
                            {groupCows.length ===
                            0 ? (
                              <p className="py-2 text-center text-xs text-gray-400">
                                لا توجد حيوانات في هذه المجموعة
                              </p>
                            ) : (
                              groupCows.map(
                                (cow) => (
                                  <div
                                    key={
                                      cow.id
                                    }
                                    className="flex items-center justify-between rounded bg-gray-50 px-2 py-1.5 text-xs"
                                  >
                                    <span>
                                      {
                                        cow.name
                                      }{" "}
                                      <span className="text-gray-400">
                                        (
                                        {
                                          cow.earTag
                                        }
                                        )
                                      </span>
                                    </span>

                                    <div className="flex items-center gap-2">
                                      <span
                                        className={
                                          isHeiferCow(
                                            cow
                                          )
                                            ? "text-purple-700"
                                            : isDryCow(
                                                  cow
                                                )
                                              ? "text-gray-600"
                                              : "text-blue-700"
                                        }
                                      >
                                        {getAnimalLabel(
                                          cow
                                        )}
                                      </span>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleAssignCowToGroup(
                                            cow.id,
                                            null
                                          )
                                        }
                                        className="text-red-500 hover:text-red-700"
                                        title="إزالة من المجموعة"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                )
                              )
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
{/* الحيوانات غير المصنفة */}
      {unassignedCows.length > 0 && (
        <Card className="border-orange-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-orange-900">
              <AlertCircle className="h-5 w-5" />

              حيوانات بدون مجموعة ({unassignedCows.length})
            </CardTitle>
          </CardHeader>

          <CardContent>
            <div className="space-y-2">
              {unassignedCows.map((cow) => (
                <div
                  key={cow.id}
                  className="flex flex-col gap-3 rounded-lg bg-orange-50 p-3 text-sm md:flex-row md:items-center md:justify-between"
                >
                  <div>
                    <span className="font-medium">
                      {cow.name}
                    </span>{" "}

                    <span className="text-gray-500">
                      ({cow.earTag})
                    </span>{" "}

                    <span className="text-gray-600">
                      - {getAnimalLabel(cow)}
                    </span>
                  </div>

                  <select
                    defaultValue=""
                    onChange={(event) => {
                      const groupId =
                        event.target.value

                      if (groupId) {
                        handleAssignCowToGroup(
                          cow.id,
                          groupId
                        )
                      }
                    }}
                    className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-xs"
                  >
                    <option
                      value=""
                      disabled
                    >
                      اختر مجموعة...
                    </option>

                    {groups
                      .filter((group) =>
                        canAssignCowToGroup(
                          cow,
                          group
                        )
                      )
                      .map((group) => (
                        <option
                          key={group.id}
                          value={group.id}
                        >
                          {group.name}
                        </option>
                      ))}
                  </select>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* نافذة إنشاء أو تعديل المجموعة */}
      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingGroup
                ? "تعديل المجموعة / Modifier"
                : "إنشاء مجموعة / Nouveau groupe"}
            </DialogTitle>

            <DialogDescription>
              حدد اسم المجموعة ونطاق إنتاج الحليب الخاص بها
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium">
                اسم المجموعة *
              </label>

              <Input
                value={formData.name ?? ""}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    name: event.target.value,
                  })
                }
                placeholder="مثال: Groupe 1 - Haute production"
              />
            </div>

            <div>
              <label className="text-sm font-medium">
                الوصف
              </label>

              <Input
                value={formData.description ?? ""}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    description:
                      event.target.value,
                  })
                }
                placeholder="وصف اختياري للمجموعة"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isDryGroup"
                checked={
                  formData.isDryGroup ??
                  false
                }
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    isDryGroup:
                      event.target.checked,
                    minMilkProduction:
                      event.target.checked
                        ? 0
                        : formData.minMilkProduction,
                    maxMilkProduction:
                      event.target.checked
                        ? 0
                        : formData.maxMilkProduction,
                  })
                }
                className="h-4 w-4"
              />

              <label
                htmlFor="isDryGroup"
                className="text-sm font-medium"
              >
                مجموعة أبقار جافة (Taries)
              </label>
            </div>

            {!formData.isDryGroup && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">
                    الحد الأدنى للإنتاج
                  </label>

                  <Input
                    type="number"
                    min="0"
                    value={
                      formData.minMilkProduction ??
                      0
                    }
                    onChange={(event) =>
                      setFormData({
                        ...formData,
                        minMilkProduction:
                          Number.parseFloat(
                            event.target.value
                          ) || 0,
                      })
                    }
                  />
                </div>

                <div>
                  <label className="text-sm font-medium">
                    الحد الأقصى للإنتاج
                  </label>

                  <Input
                    type="number"
                    min="0"
                    value={
                      formData.maxMilkProduction ??
                      999
                    }
                    onChange={(event) =>
                      setFormData({
                        ...formData,
                        maxMilkProduction:
                          Number.parseFloat(
                            event.target.value
                          ) || 0,
                      })
                    }
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-medium">
                اللون المميز
              </label>

              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map(
                  (color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() =>
                        setFormData({
                          ...formData,
                          color,
                        })
                      }
                      className={`h-8 w-8 rounded-full border-2 ${
                        formData.color ===
                        color
                          ? "border-gray-900"
                          : "border-transparent"
                      }`}
                      style={{
                        backgroundColor:
                          color,
                      }}
                      title={color}
                    />
                  )
                )}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                setDialogOpen(false)
              }
            >
              إلغاء
            </Button>

            <Button onClick={handleSave}>
              {editingGroup
                ? "حفظ التعديلات"
                : "إنشاء المجموعة"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* نافذة إضافة الحيوانات إلى المجموعة */}
      <Dialog
        open={
          assignDialogGroupId !== null
        }
        onOpenChange={(open) => {
          if (!open) {
            setAssignDialogGroupId(
              null
            )

            setAssignSearch("")
          }
        }}
      >
        <DialogContent className="max-h-[80vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              إضافة حيوانات إلى{" "}
              {
                groups.find(
                  (group) =>
                    group.id ===
                    assignDialogGroupId
                )?.name
              }
            </DialogTitle>

            <DialogDescription>
              تظهر فقط الحيوانات المتوافقة مع نوع المجموعة
            </DialogDescription>
          </DialogHeader>

          <div className="relative mb-2">
            <Users className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

            <Input
              value={assignSearch}
              onChange={(event) =>
                setAssignSearch(
                  event.target.value
                )
              }
              placeholder="ابحث بالاسم أو رقم اللوحة..."
              className="pl-10"
            />
          </div>

          <div className="max-h-80 space-y-2 overflow-y-auto">
            {filteredUnassignedCows
              .filter((cow) => {
                const targetGroup =
                  groups.find(
                    (group) =>
                      group.id ===
                      assignDialogGroupId
                  )

                return targetGroup
                  ? canAssignCowToGroup(
                      cow,
                      targetGroup
                    )
                  : false
              })
              .map((cow) => (
                <div
                  key={cow.id}
                  className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm"
                >
                  <div>
                    <span className="font-medium">
                      {cow.name}
                    </span>{" "}

                    <span className="text-gray-500">
                      ({cow.earTag})
                    </span>

                    <p className="text-xs text-gray-500">
                      {getAnimalLabel(cow)}
                    </p>
                  </div>

                  <Button
                    size="sm"
                    onClick={() =>
                      handleAssignCowToGroup(
                        cow.id,
                        assignDialogGroupId
                      )
                    }
                  >
                    إضافة
                  </Button>
                </div>
              ))}

            {filteredUnassignedCows.filter(
              (cow) => {
                const targetGroup =
                  groups.find(
                    (group) =>
                      group.id ===
                      assignDialogGroupId
                  )

                return targetGroup
                  ? canAssignCowToGroup(
                      cow,
                      targetGroup
                    )
                  : false
              }
            ).length === 0 && (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-gray-500">
                لا توجد حيوانات متوافقة متاحة للإضافة
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              onClick={() => {
                setAssignDialogGroupId(
                  null
                )

                setAssignSearch("")
              }}
            >
              تم
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

