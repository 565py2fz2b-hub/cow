"use client"

import { useState } from "react"

import {
  motion,
  AnimatePresence,
} from "framer-motion"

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

import {
  isCloseUpAnimal,
  analyzeGroupAllotment,
} from "@/lib/calculations"

interface ProductionGroupsProps {
  cows: Cow[]
  setCows: (
    cows: Cow[]
  ) => void

  groups: ProductionGroup[]

  setGroups: (
    groups: ProductionGroup[]
  ) => void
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
  if (
    cow.animalCategory
  ) {
    return (
      cow.animalCategory ===
      "heifer"
    )
  }

  return (
    cow.isHeifer === true
  )
}

function isDryCow(
  cow: Cow
): boolean {
  if (
    isHeiferCow(
      cow
    )
  ) {
    return false
  }

  if (
    cow.animalCategory
  ) {
    return (
      cow.animalCategory ===
      "dryCow"
    )
  }

  return (
    cow.pregnancyStatus ===
    "dry"
  )
}

function isLactatingCow(
  cow: Cow
): boolean {
  return (
    !isHeiferCow(
      cow
    ) &&
    !isDryCow(
      cow
    )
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
    groupName.includes(
      "génisse"
    ) ||
    groupName.includes(
      "genisse"
    ) ||
    groupName.includes(
      "heifer"
    ) ||
    groupName.includes(
      "عجلة"
    ) ||
    groupName.includes(
      "عجلات"
    )
  )
}

// ==========================================
// مجموعة التحضير للولادة
// ==========================================

function isCloseUpGroup(
  group: ProductionGroup
): boolean {
  const groupName =
    group.name
      .trim()
      .toLowerCase()

  return (
    groupName.includes(
      "préparation"
    ) ||
    groupName.includes(
      "preparation"
    ) ||
    groupName.includes(
      "vêlage"
    ) ||
    groupName.includes(
      "velage"
    ) ||
    groupName.includes(
      "close-up"
    ) ||
    groupName.includes(
      "close up"
    )
  )
}

// ==========================================
// عرض نوع الحيوان
// ==========================================

function getAnimalLabel(
  cow: Cow
): string {
  if (
    isCloseUpAnimal(
      cow
    )
  ) {
    return (
      "تحضير للولادة / " +
      "Préparation au vêlage"
    )
  }

  if (
    isHeiferCow(
      cow
    )
  ) {
    if (
      cow.pregnancyStatus ===
      "pregnant"
    ) {
      return (
        "عجلة عشار / " +
        "Génisse gestante"
      )
    }

    return (
      "عجلة / Génisse"
    )
  }

  if (
    isDryCow(
      cow
    )
  ) {
    return (
      "بقرة جافة / Tarie"
    )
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
  if (
    isCloseUpGroup(
      group
    )
  ) {
    return isCloseUpAnimal(
      cow
    )
  }

  if (
    isHeiferGroup(
      group
    )
  ) {
    return (
      isHeiferCow(
        cow
      ) &&
      !isCloseUpAnimal(
        cow
      )
    )
  }

  if (
    group.isDryGroup
  ) {
    return (
      isDryCow(
        cow
      ) &&
      !isCloseUpAnimal(
        cow
      )
    )
  }

  return isLactatingCow(
    cow
  )
}

// ==========================================
// تحليل المجموعة
// ==========================================

function getGroupAllotmentInfo(
  cows: Cow[]
) {
  try {
    return analyzeGroupAllotment(
      cows
    )
  } catch {
    return null
  }
}

// ==========================================
// إحصائيات المجموعة
// ==========================================

function getGroupStatistics(
  cows: Cow[]
) {
  const heifers =
    cows.filter(
      isHeiferCow
    ).length

  const dryCows =
    cows.filter(
      isDryCow
    ).length

  const lactatingCows =
    cows.filter(
      isLactatingCow
    ).length

  const closeUpAnimals =
    cows.filter(
      isCloseUpAnimal
    ).length

  return {
    total:
      cows.length,

    heifers,

    dryCows,

    lactatingCows,

    closeUpAnimals,
  }
}

// ==========================================
// عرض شارة نوع المجموعة
// ==========================================

function getGroupBadge(
  group: ProductionGroup
) {
  if (
    isCloseUpGroup(
      group
    )
  ) {
    return {
      label:
        "Préparation au vêlage",

      className:
        "bg-rose-100 text-rose-800 hover:bg-rose-100",
    }
  }

  if (
    isHeiferGroup(
      group
    )
  ) {
    return {
      label:
        "عجلات / Génisses",

      className:
        "bg-purple-100 text-purple-800 hover:bg-purple-100",
    }
  }

  if (
    group.isDryGroup
  ) {
    return {
      label:
        "أبقار جافة / Taries",

      className:
        "bg-gray-100 text-gray-800 hover:bg-gray-100",
    }
  }

  return {
    label:
      "أبقار حلوب",

    className: "",
  }
}

// ==========================================
// بداية المكوّن الرئيسي
// ==========================================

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
      color:
        PRESET_COLORS[0],
    })

  const openAddDialog =
    () => {
      setEditingGroup(
        null
      )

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

      setDialogOpen(
        true
      )
    }

  const openEditDialog = (
    group: ProductionGroup
  ) => {
    setEditingGroup(
      group
    )

    setFormData(
      group
    )

    setDialogOpen(
      true
    )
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
      formData.isDryGroup ??
      false

    const isCloseUp =
      isCloseUpGroup({
        ...(editingGroup ?? {
          id: "",
          createdAt: "",
        }),

        ...formData,

        name,

        minMilkProduction:
          formData.minMilkProduction ??
          0,

        maxMilkProduction:
          formData.maxMilkProduction ??
          999,

        isDryGroup,

        color:
          formData.color ??
          PRESET_COLORS[0],
      } as ProductionGroup)

    const minMilkProduction =
      (
        isDryGroup ||
        isCloseUp
      )
        ? 0
        : Math.max(
            0,
            formData.minMilkProduction ??
              0
          )

    const maxMilkProduction =
      (
        isDryGroup ||
        isCloseUp
      )
        ? 0
        : Math.max(
            0,
            formData.maxMilkProduction ??
              999
          )

    const candidateGroup: ProductionGroup =
      {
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
      }

    if (
      !isDryGroup &&
      !isCloseUp &&
      !isHeiferGroup(
        candidateGroup
      ) &&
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

    if (
      editingGroup
    ) {
      const updatedGroup: ProductionGroup =
        {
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
        groups.map(
          (group) =>
            group.id ===
            editingGroup.id
              ? updatedGroup
              : group
        )
      )

      toast({
        title:
          "✅ تم تعديل المجموعة / Groupe modifié",

        description:
          name,

        type:
          "success",
      })
    } else {
      const newGroup: ProductionGroup =
        {
          id:
            generateId(),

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

        description:
          newGroup.name,

        type:
          "success",
      })
    }

    setDialogOpen(
      false
    )
  }
// ========================================
  // حذف المجموعة
  // ========================================

  const handleDelete = (
    id: string
  ) => {
    const group =
      groups.find(
        (item) =>
          item.id === id
      )

    setCows(
      cows.map((cow) =>
        cow.groupId === id
          ? {
              ...cow,
              groupId:
                undefined,
            }
          : cow
      )
    )

    setGroups(
      groups.filter(
        (item) =>
          item.id !== id
      )
    )

    toast({
      title:
        "🗑️ تم حذف المجموعة / Groupe supprimé",

      description:
        group
          ? `${group.name}، تم إلغاء تعيين الحيوانات الموجودة فيها`
          : undefined,

      type:
        "success",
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
          name:
            "Génisses",

          description:
            "عجلات النمو / Génisses croissance",

          minMilkProduction: 0,
          maxMilkProduction: 0,

          isDryGroup: false,

          color:
            "#8b5cf6",
        },

        {
          name:
            "Préparation au vêlage",

          description:
            "الأبقار الجافة المتأخرة والعجلات العشار في آخر شهر",

          minMilkProduction: 0,
          maxMilkProduction: 0,

          isDryGroup: false,

          color:
            "#e11d48",
        },

        {
          name:
            "Groupe 1 - Haute production",

          description:
            "عالي الإنتاج / 35 لتر فأكثر",

          minMilkProduction: 35,

          maxMilkProduction:
            999,

          isDryGroup: false,

          color:
            "#3b82f6",
        },

        {
          name:
            "Groupe 2 - Production moyenne",

          description:
            "إنتاج متوسط / من 25 إلى أقل من 35 لتر",

          minMilkProduction: 25,

          maxMilkProduction:
            35,

          isDryGroup: false,

          color:
            "#10b981",
        },

        {
          name:
            "Groupe 3 - Production faible",

          description:
            "إنتاج منخفض / أقل من 25 لتر",

          minMilkProduction: 0,

          maxMilkProduction:
            25,

          isDryGroup: false,

          color:
            "#f59e0b",
        },

        {
          name:
            "Groupe 4 - Taries",

          description:
            "الأبقار الجافة غير القريبة من الولادة",

          minMilkProduction: 0,

          maxMilkProduction:
            0,

          isDryGroup: true,

          color:
            "#6b7280",
        },
      ]

      const existingNames =
        new Set(
          groups.map(
            (group) =>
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
        groupsToCreate.length ===
        0
      ) {
        toast({
          title:
            "المجموعات القياسية موجودة أصلاً / Déjà créés",

          type:
            "info",
        })

        return
      }

      const newGroups:
        ProductionGroup[] =
        groupsToCreate.map(
          (group) => ({
            ...group,

            id:
              generateId(),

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
          "✅ تم إنشاء المجموعات القياسية",

        description:
          `${newGroups.length} مجموعات جديدة تم إنشاؤها`,

        type:
          "success",
      })
    }
// ========================================
  // التوزيع التلقائي
  // ========================================

  const handleAutoAssign = () => {
    if (
      groups.length === 0
    ) {
      toast({
        title:
          "أنشئ مجموعات أولاً / Créez des groupes d'abord",

        type: "error",
      })

      return
    }

    const dryGroup =
      groups.find(
        (group) =>
          group.isDryGroup
      )

    const heiferGroup =
      groups.find(
        (group) =>
          isHeiferGroup(
            group
          )
      )

    const closeUpGroup =
      groups.find(
        (group) =>
          isCloseUpGroup(
            group
          )
      )

    const lactatingGroups =
      groups
        .filter(
          (group) =>
            !group.isDryGroup &&
            !isHeiferGroup(
              group
            ) &&
            !isCloseUpGroup(
              group
            )
        )
        .sort(
          (a, b) =>
            b.minMilkProduction -
            a.minMilkProduction
        )

    let assignedCount = 0

    let unmatchedCount = 0

    const updatedCows =
      cows.map(
        (cow) => {
          // ====================
          // Préparation au vêlage
          // ====================

          if (
            isCloseUpAnimal(
              cow
            )
          ) {
            if (
              closeUpGroup
            ) {
              assignedCount++

              return {
                ...cow,

                groupId:
                  closeUpGroup.id,
              }
            }

            unmatchedCount++

            return cow
          }

          // ====================
          // Génisses
          // ====================

          if (
            isHeiferCow(
              cow
            )
          ) {
            if (
              heiferGroup
            ) {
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

          // ====================
          // Taries
          // ====================

          if (
            isDryCow(
              cow
            )
          ) {
            if (
              dryGroup
            ) {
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

          // ====================
          // Lactation
          // ====================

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
        }
      )

    setCows(
      updatedCows
    )

    toast({
      title:
        "🔀 تم التوزيع التلقائي / Répartition automatique",

      description:
        unmatchedCount > 0
          ? `${assignedCount} حيوان تم توزيعه و ${unmatchedCount} بدون مجموعة`
          : `تم توزيع جميع الحيوانات (${assignedCount})`,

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

        // ====================
        // إزالة من المجموعة
        // ====================

        if (
          !targetGroup
        ) {
          return {
            ...cow,
            groupId:
              undefined,
          }
        }

        // ====================
        // Préparation au vêlage
        // ====================

        if (
          isCloseUpGroup(
            targetGroup
          )
        ) {
          if (
            !isCloseUpAnimal(
              cow
            )
          ) {
            toast({
              title:
                "هذه المجموعة مخصصة للحيوانات القريبة من الولادة فقط",

              type:
                "error",
            })

            return cow
          }

          return {
            ...cow,
            groupId:
              targetGroup.id,
          }
        }

        // ====================
        // Génisses
        // ====================

        if (
          isHeiferGroup(
            targetGroup
          )
        ) {
          if (
            !isHeiferCow(
              cow
            )
          ) {
            toast({
              title:
                "هذه المجموعة مخصصة للعجلات فقط",

              type:
                "error",
            })

            return cow
          }

          if (
            isCloseUpAnimal(
              cow
            )
          ) {
            toast({
              title:
                "العجلات المقربة للولادة يجب أن توضع داخل Préparation au vêlage",

              type:
                "error",
            })

            return cow
          }

          return {
            ...cow,
            groupId:
              targetGroup.id,
          }
        }

        // ====================
        // Taries
        // ====================

        if (
          targetGroup.isDryGroup
        ) {
          if (
            !isDryCow(
              cow
            )
          ) {
            toast({
              title:
                "هذه المجموعة مخصصة للأبقار الجافة فقط",

              type:
                "error",
            })

            return cow
          }

          if (
            isCloseUpAnimal(
              cow
            )
          ) {
            toast({
              title:
                "الأبقار الجافة القريبة من الولادة يجب أن توضع داخل Préparation au vêlage",

              type:
                "error",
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

        // ====================
        // Lactation
        // ====================

        if (
          !isLactatingCow(
            cow
          )
        ) {
          toast({
            title:
              "هذه المجموعة مخصصة للأبقار الحلوب فقط",

            type:
              "error",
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

  const getGroupAvgProduction =
    (
      groupId: string
    ) => {
      const groupCows =
        getGroupCows(
          groupId
        ).filter(
          isLactatingCow
        )

      if (
        groupCows.length === 0
      ) {
        return 0
      }

      return (
        groupCows.reduce(
          (
            sum,
            cow
          ) =>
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
          (
            sum,
            cow
          ) =>
            sum +
            cow.dailyMilkProduction,
          0
        ) /
        lactatingCows.length
      : 0

  const farmAllotment =
    getGroupAllotmentInfo(
      cows
    )

  const closeUpAnimals =
    cows.filter(
      isCloseUpAnimal
    )

  const heiferCount =
    cows.filter(
      isHeiferCow
    ).length

  const dryCowCount =
    cows.filter(
      isDryCow
    ).length

  const closeUpCount =
    closeUpAnimals.length

  const lactatingCount =
    cows.filter(
      isLactatingCow
    ).length

  // ========================================
  // بداية الواجهة
  // ========================================

  return (
<div className="space-y-6 pb-20">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Layers className="h-7 w-7 text-blue-600" />
            Groupes de Production
          </h1>

          <p className="text-muted-foreground">
            Gestion des groupes et allotement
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
            Groupes standards
          </Button>

          <Button
            variant="outline"
            onClick={
              handleAutoAssign
            }
          >
            <Shuffle className="mr-2 h-4 w-4" />
            Répartition auto
          </Button>

          <Button
            onClick={
              openAddDialog
            }
          >
            <Plus className="mr-2 h-4 w-4" />
            Nouveau groupe
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">
              {totalGroups}
            </div>

            <p className="text-sm text-muted-foreground">
              Groupes
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">
              {totalCows}
            </div>

            <p className="text-sm text-muted-foreground">
              Animaux
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">
              {heiferCount}
            </div>

            <p className="text-sm text-muted-foreground">
              Génisses
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">
              {dryCowCount}
            </div>

            <p className="text-sm text-muted-foreground">
              Taries
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">
              {closeUpCount}
            </div>

            <p className="text-sm text-muted-foreground">
              Préparation vêlage
            </p>
          </CardContent>
        </Card>
      </div>

      {farmAllotment?.shouldWarn && (
        <Card className="border-amber-300">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-700">
              <AlertCircle className="h-5 w-5" />
              Analyse Allotement
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-2">
              {farmAllotment.warnings.map(
                (
                  warning,
                  index
                ) => (
                  <div
                    key={index}
                    className="rounded-md bg-amber-50 p-3 text-sm"
                  >
                    {warning}
                  </div>
                )
              )}
            </div>

            <div className="space-y-2">
              {farmAllotment.recommendations.map(
                (
                  recommendation,
                  index
                ) => (
                  <div
                    key={index}
                    className="rounded-md bg-blue-50 p-3 text-sm"
                  >
                    {recommendation}
                  </div>
                )
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            Résumé élevage
          </CardTitle>
        </CardHeader>

        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <div>
              <div className="text-lg font-bold">
                {lactatingCount}
              </div>

              <div className="text-sm text-muted-foreground">
                Lactation
              </div>
            </div>

            <div>
              <div className="text-lg font-bold">
                {overallAvgProduction.toFixed(
                  1
                )}
              </div>

              <div className="text-sm text-muted-foreground">
                Lait moyen
              </div>
            </div>

            <div>
              <div className="text-lg font-bold">
                {
                  unassignedCows.length
                }
              </div>

              <div className="text-sm text-muted-foreground">
                Non affectés
              </div>
            </div>

            <div>
              <div className="text-lg font-bold">
                {closeUpCount}
              </div>

              <div className="text-sm text-muted-foreground">
                Close-Up
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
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

              إنشاء المجموعات القياسية
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => {
            const groupCows =
              getGroupCows(group.id)

            const stats =
              getGroupStatistics(
                groupCows
              )

            const badge =
              getGroupBadge(group)

            const isExpanded =
              expandedGroupId ===
              group.id

            const averageProduction =
              getGroupAvgProduction(
                group.id
              )

            const groupAllotment =
              getGroupAllotmentInfo(
                groupCows
              )

            const groupIsHeifer =
              isHeiferGroup(group)

            const groupIsCloseUp =
              isCloseUpGroup(group)

            const hasMilkRange =
              !group.isDryGroup &&
              !groupIsHeifer &&
              !groupIsCloseUp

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
                  className="h-full overflow-hidden border-t-4 shadow-sm transition-shadow hover:shadow-md"
                  style={{
                    borderTopColor:
                      group.color,
                  }}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <CardTitle className="flex items-center gap-2 text-lg">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{
                              backgroundColor:
                                group.color,
                            }}
                          />

                          <span className="truncate">
                            {group.name}
                          </span>
                        </CardTitle>

                        {group.description && (
                          <p className="mt-1 text-sm text-gray-600">
                            {group.description}
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap gap-2">
                          <Badge
                            className={
                              badge.className
                            }
                          >
                            {badge.label}
                          </Badge>

                          {hasMilkRange && (
                            <Badge variant="outline">
                              {
                                group.minMilkProduction
                              }{" "}
                              -{" "}
                              {group.maxMilkProduction >=
                              999
                                ? "∞"
                                : group.maxMilkProduction}{" "}
                              L/j
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 gap-1">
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
                    <div className="mb-4 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-sm">
                      <div>
                        <span className="text-gray-600">
                          الحيوانات
                        </span>

                        <p className="text-lg font-bold">
                          {stats.total}
                        </p>
                      </div>

                      {hasMilkRange ? (
                        <div>
                          <span className="text-gray-600">
                            متوسط الحليب
                          </span>

                          <p className="text-lg font-bold">
                            {averageProduction.toFixed(
                              1
                            )}{" "}
                            L
                          </p>
                        </div>
                      ) : (
                        <div>
                          <span className="text-gray-600">
                            المرحلة
                          </span>

                          <p className="text-sm font-bold">
                            {groupIsCloseUp
                              ? "Close-Up"
                              : groupIsHeifer
                                ? "Croissance"
                                : "Far-Off"}
                          </p>
                        </div>
                      )}
                    </div>

                    {groupIsCloseUp &&
                      stats.total > 0 && (
                        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                          <p className="font-semibold">
                            تحضير للولادة
                          </p>

                          <p className="mt-1">
                            يمكن أن تضم هذه المجموعة
                            الأبقار الجافة المتأخرة
                            والعجلات العشار في آخر
                            30 يومًا قبل الولادة.
                          </p>
                        </div>
                      )}

                    {groupAllotment?.shouldWarn &&
                      groupCows.length > 1 && (
                        <div className="mb-4 space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                          <p className="flex items-center gap-1 text-xs font-semibold text-amber-900">
                            <AlertCircle className="h-3.5 w-3.5" />

                            تنبيه Allotement
                          </p>

                          {groupAllotment.warnings.map(
                            (
                              warning,
                              index
                            ) => (
                              <p
                                key={`${group.id}-warning-${index}`}
                                className="text-xs text-amber-800"
                              >
                                {warning}
                              </p>
                            )
                          )}

                          {groupAllotment.recommendations.map(
                            (
                              recommendation,
                              index
                            ) => (
                              <p
                                key={`${group.id}-recommendation-${index}`}
                                className="text-xs text-blue-800"
                              >
                                {
                                  recommendation
                                }
                              </p>
                            )
                          )}
                        </div>
                      )}

                    {!groupAllotment?.shouldWarn &&
                      groupCows.length > 1 && (
                        <div className="mb-4 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-xs text-green-800">
                          <CheckCircle className="h-4 w-4 shrink-0" />

                          المجموعة متجانسة حسب
                          البيانات المتاحة.
                        </div>
                      )}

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
                          setAssignSearch("")

                          setAssignDialogGroupId(
                            group.id
                          )
                        }}
                      >
                        <Plus className="mr-1 h-3.5 w-3.5" />

                        إضافة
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
                          <div className="mt-3 max-h-60 space-y-2 overflow-y-auto border-t pt-3">
                            {groupCows.length ===
                            0 ? (
                              <p className="py-4 text-center text-xs text-gray-400">
                                المجموعة فارغة
                              </p>
                            ) : (
                              groupCows.map(
                                (cow) => (
                                  <div
                                    key={
                                      cow.id
                                    }
                                    className="flex items-center justify-between gap-3 rounded bg-gray-50 px-3 py-2 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <p className="truncate font-medium">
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
                                      </p>

                                      <p className="mt-1 text-gray-600">
                                        {getAnimalLabel(
                                          cow
                                        )}
                                      </p>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleAssignCowToGroup(
                                          cow.id,
                                          null
                                        )
                                      }
                                      className="shrink-0 text-red-500 hover:text-red-700"
                                      title="إزالة من المجموعة"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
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

      {/* الحيوانات دون مجموعة */}
      {unassignedCows.length > 0 && (
        <Card className="border-orange-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-orange-900">
              <AlertCircle className="h-5 w-5" />

              حيوانات دون مجموعة (
              {unassignedCows.length})
            </CardTitle>
          </CardHeader>

          <CardContent>
            <div className="space-y-2">
              {unassignedCows.map(
                (cow) => (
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
                      </span>

                      <p className="mt-1 text-xs text-gray-600">
                        {getAnimalLabel(
                          cow
                        )}
                      </p>
                    </div>

                    <select
                      defaultValue=""
                      onChange={(event) => {
                        const groupId =
                          event.target
                            .value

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
                        .filter(
                          (group) =>
                            canAssignCowToGroup(
                              cow,
                              group
                            )
                        )
                        .map(
                          (group) => (
                            <option
                              key={
                                group.id
                              }
                              value={
                                group.id
                              }
                            >
                              {
                                group.name
                              }
                            </option>
                          )
                        )}
                    </select>
                  </div>
                )
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* نافذة إنشاء أو تعديل المجموعة */}
      <Dialog
        open={dialogOpen}
        onOpenChange={
          setDialogOpen
        }
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingGroup
                ? "تعديل المجموعة / Modifier"
                : "إنشاء مجموعة / Nouveau groupe"}
            </DialogTitle>

            <DialogDescription>
              حدد اسم المجموعة ونوعها أو
              نطاق إنتاج الحليب.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium">
                اسم المجموعة *
              </label>

              <Input
                value={
                  formData.name ??
                  ""
                }
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    name:
                      event.target
                        .value,
                  })
                }
                placeholder="مثال: Préparation au vêlage"
              />
            </div>

            <div>
              <label className="text-sm font-medium">
                الوصف
              </label>

              <Input
                value={
                  formData.description ??
                  ""
                }
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    description:
                      event.target
                        .value,
                  })
                }
                placeholder="وصف اختياري للمجموعة"
              />
            </div>

            <div className="flex items-center gap-2 rounded-md border p-3">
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
                      event.target
                        .checked,

                    minMilkProduction:
                      event.target
                        .checked
                        ? 0
                        : formData.minMilkProduction,

                    maxMilkProduction:
                      event.target
                        .checked
                        ? 0
                        : formData.maxMilkProduction,
                  })
                }
                className="h-4 w-4"
              />

              <label
                htmlFor="isDryGroup"
                className="cursor-pointer text-sm font-medium"
              >
                مجموعة أبقار جافة فقط /
                Groupe de vaches taries
              </label>
            </div>

            {!formData.isDryGroup &&
              !isHeiferGroup({
                ...formData,
                name:
                  formData.name ??
                  "",
              } as ProductionGroup) &&
              !isCloseUpGroup({
                ...formData,
                name:
                  formData.name ??
                  "",
              } as ProductionGroup) && (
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
                      onChange={(
                        event
                      ) =>
                        setFormData({
                          ...formData,

                          minMilkProduction:
                            Number.parseFloat(
                              event
                                .target
                                .value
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
                      onChange={(
                        event
                      ) =>
                        setFormData({
                          ...formData,

                          maxMilkProduction:
                            Number.parseFloat(
                              event
                                .target
                                .value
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
                setDialogOpen(
                  false
                )
              }
            >
              إلغاء
            </Button>

            <Button
              onClick={
                handleSave
              }
            >
              {editingGroup
                ? "حفظ التعديلات"
                : "إنشاء المجموعة"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* نافذة إضافة الحيوانات */}
      <Dialog
        open={
          assignDialogGroupId !==
          null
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
              تظهر الحيوانات غير الموزعة
              والمتوافقة فقط مع نوع المجموعة.
            </DialogDescription>
          </DialogHeader>

          <div className="relative mb-2">
            <Users className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

            <Input
              value={
                assignSearch
              }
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
                  className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {cow.name}{" "}

                      <span className="text-gray-500">
                        ({cow.earTag})
                      </span>
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      {getAnimalLabel(
                        cow
                      )}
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
                    <Plus className="mr-1 h-4 w-4" />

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
                لا توجد حيوانات متوافقة
                متاحة للإضافة.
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
