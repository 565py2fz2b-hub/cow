"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Plus, Search, Trash2, Edit, Wheat, FlaskConical, BookOpen, Download, TrendingUp, AlertCircle, CheckCircle2, Calendar } from "lucide-react"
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
import { DEFAULT_FEED_LIBRARY } from "@/lib/constants"
import type { FeedIngredient, Ration } from "@/types"
import { generateId, formatDate } from "@/lib/utils"
import { normalizeFeedName } from "@/lib/formula-templates"
import { getDefaultSubstitutionRate } from "@/lib/nutrition/three-feed-ration-calculator"
import { pricePerKgBrut, validateMsPct } from "@/lib/commercial/as-fed"
import { feedDcad } from "@/lib/commercial/dcad"
import { useToast } from "@/hooks/use-toast"
import { useFarmSettings, currencySymbol } from "@/hooks/use-farm-settings"

interface FeedLibraryProps {
  feedLibrary: FeedIngredient[]
  setFeedLibrary: (
    value:
      | FeedIngredient[]
      | ((previous: FeedIngredient[]) => FeedIngredient[])
  ) => unknown
  // العلائق المحفوظة لحماية حذف علف مستخدم فيها
  rations?: Ration[]
}

/** العلائق المحفوظة التي تستخدم هذا العلف مكوّنًا. */
export function rationsUsingFeed(feedId: string, rations: Ration[]): Ration[] {
  return rations.filter((ration) =>
    ration.components.some((component) => component.ingredientId === feedId)
  )
}

export interface LabLotDetails {
  name: string
  analysisDate: string
  labName: string
  lotCode: string
}

/**
 * دفعة تحليل مخبر خاصة: نسخة مستقلة من العلف الأصلي بمعرّف جديد،
 * لا تعدّل الأصل أبدًا. القيم منسوخة مبدئيًا وقابلة للتعديل في النموذج.
 */
export function createLabLot(
  base: FeedIngredient,
  details: LabLotDetails,
  newId: string
): FeedIngredient {
  return {
    ...base,
    id: newId,
    name: details.name,
    baseFeedId: base.id,
    isCustomLabLot: true,
    labAnalysis: true,
    analysisDate: details.analysisDate,
    labName: details.labName,
    lotCode: details.lotCode,
    source: details.labName,
  }
}

/**
 * وسوم البيانات الناقصة: غياب الحقل = غير معروف لا صفر.
 * DCAD مكتمل فقط بتوفر K وNa وCl وS كلها أرقامًا صالحة.
 */
export function missingDataBadges(feed: FeedIngredient): string[] {
  const valid = (value: number | undefined): value is number =>
    typeof value === "number" && Number.isFinite(value) && value >= 0
  const badges: string[] = []
  if (!valid(feed.pdin)) badges.push("PDIN ناقص")
  if (!valid(feed.calciumAbsorbable)) badges.push("Ca_abs ناقص")
  if (!valid(feed.phosphorusAbsorbable)) badges.push("P_abs ناقص")
  if (
    !valid(feed.potassium) ||
    !valid(feed.sodium) ||
    !valid(feed.chloride) ||
    !valid(feed.sulfur)
  ) {
    badges.push("DCAD ناقص")
  }
  return badges
}

/**
 * تحليل الخشن غيّر MS أو البروتين الخام، بينما UFL وPDIE وPDIN
 * ما زالت نسخة الجدول. العليقة تستهلك هذه الثلاثة لا البروتين الخام.
 */
export function forageTableStillDriving(
  lot: Partial<FeedIngredient>,
  base: Pick<
    FeedIngredient,
    "dryMatter" | "crudeProtein" | "ufl" | "digestibleProtein" | "pdin"
  > | undefined
): boolean {
  if (!base) return false
  const compositionChanged =
    lot.dryMatter !== base.dryMatter || lot.crudeProtein !== base.crudeProtein
  const tableEnergyUnchanged =
    lot.ufl === base.ufl &&
    lot.digestibleProtein === base.digestibleProtein &&
    lot.pdin === base.pdin
  return compositionChanged && tableEnergyUnchanged
}

function ForageLabStatus({
  formData,
  parent,
}: {
  formData: Partial<FeedIngredient>
  parent: FeedIngredient | undefined
}) {
  const dcad = feedDcad({
    id: formData.id ?? "draft",
    name: formData.name ?? "",
    sodium: formData.sodium,
    potassium: formData.potassium,
    chloride: formData.chloride,
    sulfur: formData.sulfur,
  } as FeedIngredient)
  const tableStillDriving = forageTableStillDriving(formData, parent)
  return (
    <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm space-y-2">
      <p className="font-medium text-amber-950">
        تحليل الخشن يفتح DCAD فقط إذا اكتملت Na وK وCl وS بوحدة g/kg MS
      </p>
      {dcad.dcadMeqPerKgMs === null ? (
        <p className="text-amber-800">
          DCAD غير محسوب. الناقص:{" "}
          {dcad.missing
            .map((element) =>
              element === "sodium"
                ? "Na"
                : element === "potassium"
                  ? "K"
                  : element === "chloride"
                    ? "Cl"
                    : "S"
            )
            .join("، ")}
          . لا يُفترض صفر لعنصر فارغ. 0.35% MS = 3.5 g/kg MS.
        </p>
      ) : (
        <p className="text-emerald-800 font-medium">
          DCAD هذه الدفعة: {Math.round(dcad.dcadMeqPerKgMs)} mEq/kg MS
        </p>
      )}
      {tableStillDriving && (
        <p className="text-amber-900">
          المادة الجافة أو البروتين الخام تغيّرا عن الجدول، لكن UFL وPDIE وPDIN
          ما زالت نسخة الأصل. العليقة تحسب الطاقة والبروتين من هذه الثلاثة، لا من
          البروتين الخام، إلى أن تعدّلها من التحليل أو تتركها وتصرّح بذلك.
        </p>
      )}
    </div>
  )
}

/**
 * السعر الخام €/kg brut من سعر MS، أو null لبيانات قديمة خارج
 * مدى MS المقبول (10–99) حتى لا تنكسر البطاقة عند العرض.
 */
export function safePricePerKgBrut(feed: FeedIngredient): number | null {
  if (!validateMsPct(feed.dryMatter).valid) return null
  if (!Number.isFinite(feed.price) || feed.price < 0) return null
  return pricePerKgBrut(feed.price, feed.dryMatter)
}

export function FeedLibrary({ feedLibrary, setFeedLibrary, rations = [] }: FeedLibraryProps) {
  const [farmSettings] = useFarmSettings()
  const cur = currencySymbol(farmSettings)
  const { toast } = useToast()
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedType, setSelectedType] = useState<string>("all")
  const [selectedView, setSelectedView] = useState<"grid" | "table">("grid")
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [editingFeed, setEditingFeed] = useState<FeedIngredient | null>(null)
  const [creatingLabLot, setCreatingLabLot] = useState(false)
  const [showLabOnly, setShowLabOnly] = useState(false)

  // Form data for add/edit dialog
  const [formData, setFormData] = useState<Partial<FeedIngredient>>({
    name: "",
    nameAr: "",
    nameFr: "",
    type: "forage",
    dryMatter: 0,
    crudeProtein: 0,
    digestibleProtein: 0,
    ufl: 0,
    ufv: 0,
    ndf: 0,
    adf: 0,
    calcium: 0,
    phosphorus: 0,
    magnesium: 0,
    potassium: 0,
    sodium: 0,
    fillValue: 1.0,
    price: 0,
    availability: 0,
    description: "",
    source: "",
    labAnalysis: false,
    analysisDate: "",
    notes: "",
  })

  // تحميل المكتبة الافتراضية عند أول استخدام
  useEffect(() => {
    if (feedLibrary.length === 0) {
      setFeedLibrary(DEFAULT_FEED_LIBRARY)
      const labAnalysisCount = DEFAULT_FEED_LIBRARY.filter(f => f.labAnalysis).length
      toast({
        title: "✅ تم تحميل مكتبة الأعلاف / Bibliothèque chargée",
        description: `${DEFAULT_FEED_LIBRARY.length} علف متوفر (${labAnalysisCount} محلل مخبرياً) - قيم INRA المرجعية`,
      })
    }
  }, [feedLibrary.length, setFeedLibrary, toast])

  const filteredFeeds = feedLibrary.filter((feed) => {
    const matchesSearch =
      feed.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      feed.nameAr?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      feed.nameFr?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      feed.description?.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesType = selectedType === "all" || feed.type === selectedType
    const matchesLab = !showLabOnly || feed.labAnalysis
    return matchesSearch && matchesType && matchesLab
  })

  const openAddDialog = () => {
    setEditingFeed(null)
    setCreatingLabLot(false)
    setFormData({
      name: "",
      nameAr: "",
      nameFr: "",
      type: "forage",
      dryMatter: 0,
      crudeProtein: 0,
      digestibleProtein: 0,
      ufl: 0,
      ufv: 0,
      ndf: 0,
      adf: 0,
      calcium: 0,
      phosphorus: 0,
      magnesium: 0,
      potassium: 0,
      sodium: 0,
      fillValue: 1.0,
      price: 0,
      availability: 0,
      description: "",
      source: "",
      labAnalysis: false,
      analysisDate: "",
      notes: "",
    })
    setShowAddDialog(true)
  }

  const openEditDialog = (feed: FeedIngredient) => {
    setEditingFeed(feed)
    setCreatingLabLot(false)
    setFormData(feed)
    setShowAddDialog(true)
  }

  // دفعة مخبر خاصة: نسخ العلف دون تعديل الأصل، والحفظ يضيف عنصرًا جديدًا
  const openLabLotDialog = (feed: FeedIngredient) => {
    setEditingFeed(null)
    setCreatingLabLot(true)
    const { id: _baseId, ...copy } = createLabLot(
      feed,
      {
        name: `${feed.name} - دفعة مخبر`,
        analysisDate: new Date().toISOString().slice(0, 10),
        labName: "",
        lotCode: "",
      },
      ""
    )
    setFormData(copy)
    setShowAddDialog(true)
  }

  const handleSave = () => {
    if (!formData.name || !formData.type) {
      toast({
        title: "خطأ / Erreur",
        description: "يرجى ملء الحقول المطلوبة / Veuillez remplir les champs requis",
        type: "error",
      })
      return
    }

    // MS محصورة 10–99 عند الحفظ (بيانات قديمة خارج المدى تبقى عند
    // القراءة، لكن أي حفظ جديد يجب أن يصحّحها — انظر storage-schema)
    const msCheck = validateMsPct(formData.dryMatter ?? NaN)
    if (!msCheck.valid) {
      toast({
        title: "خطأ / Erreur",
        description: `${msCheck.error} / Matière sèche entre 10 et 99 %`,
        type: "error",
      })
      return
    }

    const nonNegativeFields = [
      "pdin",
      "calciumAbsorbable",
      "phosphorusAbsorbable",
      "chloride",
      "sulfur",
    ] as const
    const invalidField = nonNegativeFields.find((field) => {
      const value = formData[field]
      return value !== undefined && (!Number.isFinite(value) || value < 0)
    })
    if (invalidField) {
      toast({
        title: "خطأ / Erreur",
        description: `${invalidField} يجب أن يكون رقمًا ≥ 0 أو يُترك فارغًا (غير معروف)`,
        type: "error",
      })
      return
    }

    if (
      formData.isCustomLabLot &&
      (!formData.labName?.trim() ||
        !formData.lotCode?.trim() ||
        !formData.analysisDate)
    ) {
      toast({
        title: "خطأ / Erreur",
        description:
          "دفعة المخبر تحتاج اسم المخبر وكود الدفعة وتاريخ التحليل / Laboratoire, code du lot et date requis",
        type: "error",
      })
      return
    }

    if (editingFeed) {
      setFeedLibrary((previous) =>
        previous.map((f) =>
          f.id === editingFeed.id ? { ...formData, id: editingFeed.id } as FeedIngredient : f
        )
      )
      toast({
        title: "✅ تم التعديل / Modifié",
        description: `${formData.name} تم تحديثه بنجاح`,
      })
    } else {
      const newFeed: FeedIngredient = {
        ...formData,
        id: generateId(),
      } as FeedIngredient
      setFeedLibrary((previous) => [...previous, newFeed])
      toast({
        title: "✅ تمت الإضافة / Ajouté",
        description: `${formData.name} تمت إضافته للمكتبة`,
      })
    }

    setShowAddDialog(false)
  }

  const handleDelete = (id: string) => {
    const feed = feedLibrary.find(f => f.id === id)
    // منع حذف علف مستخدم في عليقة محفوظة حتى لا تنكسر العليقة
    const usedIn = rationsUsingFeed(id, rations)
    if (usedIn.length > 0) {
      toast({
        title: "⛔ لا يمكن الحذف / Suppression impossible",
        description: `${feed?.name} مستخدم في ${usedIn.length} عليقة محفوظة (${usedIn
          .map((ration) => ration.name)
          .join("، ")}) — أزله منها أولًا`,
        type: "error",
      })
      return
    }
    setFeedLibrary((previous) => previous.filter((f) => f.id !== id))
    toast({
      title: "🗑️ تم الحذف / Supprimé",
      description: `${feed?.name} تم حذفه من المكتبة`,
    })
  }

  const handleResetLibrary = () => {
    // دمج آمن: يضيف بس الأعلاف الناقصة من قاعدة INRA، ما يلمس أعلافك المخصصة أو المعدّلة يدوياً
    const existingNames = new Set(feedLibrary.map((f) => normalizeFeedName(f.name)))
    const missingFeeds = DEFAULT_FEED_LIBRARY.filter((f) => !existingNames.has(normalizeFeedName(f.name)))

    if (missingFeeds.length === 0) {
      toast({
        title: "المكتبة محدّثة أصلاً / Bibliothèque à jour",
        description: "كل أعلاف قاعدة INRA القياسية موجودة عندك أصلاً",
      })
      return
    }

    setFeedLibrary((previous) => [...previous, ...missingFeeds])
    const labAnalysisCount = missingFeeds.filter((f) => f.labAnalysis).length
    toast({
      title: "✅ تم تحميل أعلاف INRA / Aliments INRA ajoutés",
      description: `${missingFeeds.length} علف جديد أُضيف (${labAnalysisCount} محلل مخبرياً) - أعلافك الحالية ما اتلمست`,
    })
  }

  const typeColors = {
    forage: "bg-green-100 text-green-800 border-green-300",
    concentrate: "bg-yellow-100 text-yellow-800 border-yellow-300",
    mineral: "bg-blue-100 text-blue-800 border-blue-300",
    supplement: "bg-purple-100 text-purple-800 border-purple-300",
  }

  const typeLabels = {
    forage: "علف خشن / Fourrage",
    concentrate: "مركز / Concentré",
    mineral: "معدني / Minéral",
    supplement: "مكمل / Supplément",
  }

  const typeStats = {
    all: feedLibrary.length,
    forage: feedLibrary.filter((f) => f.type === "forage").length,
    concentrate: feedLibrary.filter((f) => f.type === "concentrate").length,
    mineral: feedLibrary.filter((f) => f.type === "mineral").length,
    supplement: feedLibrary.filter((f) => f.type === "supplement").length,
  }

  const labAnalysisCount = feedLibrary.filter(f => f.labAnalysis).length
  const labAnalysisPercent = feedLibrary.length > 0 ? (labAnalysisCount / feedLibrary.length) * 100 : 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-2"
      >
        <h1 className="text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl flex items-center gap-3">
          <Wheat className="h-8 w-8 text-green-600" />
          مكتبة الأعلاف / Bibliothèque d&apos;aliments
        </h1>
        <p className="text-gray-600">
          {feedLibrary.length} علف متوفر • {labAnalysisCount} محلل مخبرياً ({labAnalysisPercent.toFixed(0)}%)
        </p>
      </motion.div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-green-700 font-medium">أعلاف خشنة</p>
                <p className="text-2xl font-bold text-green-900">{typeStats.forage}</p>
              </div>
              <Wheat className="h-10 w-10 text-green-600 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-yellow-700 font-medium">مركزات</p>
                <p className="text-2xl font-bold text-yellow-900">{typeStats.concentrate}</p>
              </div>
              <TrendingUp className="h-10 w-10 text-yellow-600 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-blue-700 font-medium">معادن</p>
                <p className="text-2xl font-bold text-blue-900">{typeStats.mineral}</p>
              </div>
              <FlaskConical className="h-10 w-10 text-blue-600 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-purple-700 font-medium">تحاليل مخبرية</p>
                <p className="text-2xl font-bold text-purple-900">{labAnalysisCount}</p>
              </div>
              <CheckCircle2 className="h-10 w-10 text-purple-600 opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث في الأعلاف... / Rechercher..."
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          <Button
            variant={showLabOnly ? "default" : "outline"}
            onClick={() => setShowLabOnly(!showLabOnly)}
            className={showLabOnly ? "bg-purple-600" : ""}
          >
            <FlaskConical className="h-4 w-4 mr-2" />
            تحاليل مخبرية فقط
          </Button>
          <Button onClick={handleResetLibrary} variant="outline">
            <Download className="h-4 w-4 mr-2" />
            تحميل أعلاف INRA / Charger base INRA
          </Button>
          <Button onClick={openAddDialog} className="bg-green-600">
            <Plus className="h-4 w-4 mr-2" />
            إضافة علف
          </Button>
        </div>
      </div>

      {/* Type Filters */}
      <div className="flex gap-2 flex-wrap">
        <Button
          variant={selectedType === "all" ? "default" : "outline"}
          onClick={() => setSelectedType("all")}
          size="sm"
        >
          الكل / Tous ({typeStats.all})
        </Button>
        <Button
          variant={selectedType === "forage" ? "default" : "outline"}
          onClick={() => setSelectedType("forage")}
          size="sm"
          className={selectedType === "forage" ? "bg-green-600" : ""}
        >
          أعلاف خشنة / Fourrages ({typeStats.forage})
        </Button>
        <Button
          variant={selectedType === "concentrate" ? "default" : "outline"}
          onClick={() => setSelectedType("concentrate")}
          size="sm"
          className={selectedType === "concentrate" ? "bg-yellow-600" : ""}
        >
          مركزات / Concentrés ({typeStats.concentrate})
        </Button>
        <Button
          variant={selectedType === "mineral" ? "default" : "outline"}
          onClick={() => setSelectedType("mineral")}
          size="sm"
          className={selectedType === "mineral" ? "bg-blue-600" : ""}
        >
          معادن / Minéraux ({typeStats.mineral})
        </Button>
        <Button
          variant={selectedType === "supplement" ? "default" : "outline"}
          onClick={() => setSelectedType("supplement")}
          size="sm"
          className={selectedType === "supplement" ? "bg-purple-600" : ""}
        >
          مكملات / Suppléments ({typeStats.supplement})
        </Button>
      </div>

      {/* Feed Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <AnimatePresence mode="popLayout">
          {filteredFeeds.map((feed) => (
            <motion.div
              key={feed.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              whileHover={{ scale: 1.02 }}
              transition={{ duration: 0.2 }}
              layout
            >
              <Card className={`h-full hover:shadow-lg transition-shadow ${feed.labAnalysis ? 'border-2 border-purple-300' : ''}`}>
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-lg">{feed.nameAr || feed.name}</CardTitle>
                        {feed.labAnalysis && (
                          <FlaskConical className="h-4 w-4 text-purple-600" />
                        )}
                      </div>
                      {feed.nameFr && (
                        <p className="text-xs text-gray-500 mt-1">{feed.nameFr}</p>
                      )}
                      {feed.description && (
                        <p className="text-xs text-gray-600 mt-1">{feed.description}</p>
                      )}
                    </div>
                    <Badge className={typeColors[feed.type]}>
                      {feed.type === "forage" && "خشن"}
                      {feed.type === "concentrate" && "مركز"}
                      {feed.type === "mineral" && "معدني"}
                      {feed.type === "supplement" && "مكمل"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Nutritional Values */}
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="bg-blue-50 p-2 rounded">
                      <p className="text-xs text-gray-600">MS %</p>
                      <p className="font-bold text-blue-900">{feed.dryMatter}%</p>
                    </div>
                    <div className="bg-green-50 p-2 rounded">
                      <p className="text-xs text-gray-600">UFL/kg</p>
                      <p className="font-bold text-green-900">{feed.ufl.toFixed(2)}</p>
                    </div>
                    <div className="bg-purple-50 p-2 rounded">
                      <p className="text-xs text-gray-600">PDI g/kg</p>
                      <p className="font-bold text-purple-900">{feed.digestibleProtein}</p>
                    </div>
                    <div className="bg-yellow-50 p-2 rounded">
                      <p className="text-xs text-gray-600">NDF %</p>
                      <p className="font-bold text-yellow-900">{feed.ndf}%</p>
                    </div>
                  </div>

            {/* Minerals */}
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <p className="text-gray-600">Ca</p>
                      <p className="font-medium">{feed.calcium.toFixed(1)} g</p>
                    </div>
                    <div>
                      <p className="text-gray-600">P</p>
                      <p className="font-medium">{feed.phosphorus.toFixed(1)} g</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Mg</p>
                      <p className="font-medium">{feed.magnesium.toFixed(1)} g</p>
                    </div>
                  </div>

                  {(feed.pdin !== undefined ||
                    feed.calciumAbsorbable !== undefined ||
                    feed.phosphorusAbsorbable !== undefined) && (
                    <div className="grid grid-cols-3 gap-2 text-xs bg-emerald-50 rounded p-2">
                      <div>
                        <p className="text-gray-600">PDIN</p>
                        <p className="font-medium">{feed.pdin ?? "—"} g</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Ca_abs</p>
                        <p className="font-medium">{feed.calciumAbsorbable ?? "—"} g</p>
                      </div>
                      <div>
                        <p className="text-gray-600">P_abs</p>
                        <p className="font-medium">{feed.phosphorusAbsorbable ?? "—"} g</p>
                      </div>
                    </div>
                  )}

                  {/* وسوم نقص البيانات: الغائب غير معروف لا صفر */}
                  {missingDataBadges(feed).length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {missingDataBadges(feed).map((badge) => (
                        <Badge
                          key={badge}
                          variant="outline"
                          className="text-[10px] border-amber-400 text-amber-700 bg-amber-50"
                        >
                          ⚠️ {badge}
                        </Badge>
                      ))}
                    </div>
                  )}
                  {(() => {
                    const dcad = feedDcad(feed).dcadMeqPerKgMs
                    if (dcad === null) return null
                    return (
                      <div className="flex items-center justify-between text-xs bg-slate-50 rounded p-2">
                        <span className="text-slate-700">DCAD</span>
                        <span className="font-bold text-slate-900">
                          {Math.round(dcad)} mEq/kg MS
                        </span>
                      </div>
                    )
                  })()}
                  {feed.isCustomLabLot && (
                    <Badge
                      variant="outline"
                      className="text-[10px] border-purple-400 text-purple-700 bg-purple-50"
                    >
                      🧪 دفعة مخبر خاصة{feed.lotCode ? ` • ${feed.lotCode}` : ""}
                    </Badge>
                  )}

                  {(feed.starch !== undefined ||
                    feed.sugars !== undefined ||
                    feed.etherExtract !== undefined) && (
                    <div className="grid grid-cols-3 gap-2 text-xs bg-amber-50 rounded p-2">
                      <div>
                        <p className="text-gray-600">نشا %</p>
                        <p className="font-medium">{feed.starch ?? "—"}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">سكريات %</p>
                        <p className="font-medium">{feed.sugars ?? "—"}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">دهن خام %</p>
                        <p className="font-medium">{feed.etherExtract ?? "—"}</p>
                      </div>
                    </div>
                  )}

                  {/* قيمة الإشغال UEL */}
                  <div className="flex items-center justify-between text-xs bg-indigo-50 rounded p-2">
                    <span className="text-indigo-700">⚖️ قيمة الإشغال (UEL)</span>
                    <span className="font-bold text-indigo-900">{(feed.fillValue ?? 1.0).toFixed(2)}</span>
                  </div>

                  {feed.type === "forage" && (
                    <div className="flex items-center justify-between text-xs bg-teal-50 rounded p-2">
                      <span className="text-teal-700">🔁 معامل الاستبدال (Sg)</span>
                      <span className="font-bold text-teal-900">
                        {(
                          feed.substitutionRate ??
                          getDefaultSubstitutionRate(feed.nameFr || feed.name)
                        ).toFixed(2)}
                      </span>
                    </div>
                  )}

                  {feed.type === "forage" && feed.forageForm && (
                    <div className="flex items-center justify-between text-xs bg-lime-50 rounded p-2">
                      <span className="text-lime-700">🌿 شكل الخشن</span>
                      <span className="font-bold text-lime-900">
                        {feed.forageForm === "long"
                          ? "طويل / Long"
                          : feed.forageForm === "chopped"
                            ? "مقطع / Haché"
                            : "مطحون / Broyé"}
                      </span>
                    </div>
                  )}

                  {/* Price & Availability */}
                  <div className="flex justify-between items-center text-sm pt-2 border-t">
                    <div>
                      <p className="text-gray-600">السعر / Prix</p>
                      <p className="font-bold text-green-600">{feed.price.toFixed(2)} {cur}/kg MS</p>
                      <p className="text-xs text-gray-500">
                        {safePricePerKgBrut(feed) !== null
                          ? `${safePricePerKgBrut(feed)!.toFixed(3)} ${cur}/kg brut (MS ${feed.dryMatter}%)`
                          : `${cur}/kg brut غير متاح — MS ${feed.dryMatter}% خارج 10–99`}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-gray-600">المتوفر / Disponible</p>
                      <p className="font-medium">{feed.availability} kg MS/jour</p>
                    </div>
                  </div>

                  {/* Lab Analysis Info */}
                  {feed.labAnalysis && (
                    <div className="bg-purple-50 border border-purple-200 rounded p-2 text-xs">
                      <div className="flex items-center gap-2 text-purple-900 font-medium mb-1">
                        <FlaskConical className="h-3 w-3" />
                        تحليل مخبري / Analyse laboratoire
                      </div>
                      {feed.analysisDate && (
                        <div className="flex items-center gap-1 text-purple-700">
                          <Calendar className="h-3 w-3" />
                          {formatDate(feed.analysisDate)}
                        </div>
                      )}
                      {feed.labName && (
                        <p className="text-purple-600 mt-1">المخبر: {feed.labName}</p>
                      )}
                      {feed.lotCode && (
                        <p className="text-purple-600 mt-1">كود الدفعة: {feed.lotCode}</p>
                      )}
                      {feed.source && (
                        <p className="text-purple-600 mt-1">{feed.source}</p>
                      )}
                    </div>
                  )}

                  {/* Standard Source */}
                  {!feed.labAnalysis && feed.source && (
                    <p className="text-xs text-gray-500 italic">
                      <BookOpen className="h-3 w-3 inline mr-1" />
                      {feed.source}
                    </p>
                  )}

                  {/* Actions */}
                  <div className="flex gap-2 pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => openEditDialog(feed)}
                    >
                      <Edit className="h-3 w-3 mr-1" />
                      تعديل
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 text-purple-700 hover:bg-purple-50"
                      onClick={() => openLabLotDialog(feed)}
                      title="نسخ هذا العلف كدفعة تحليل مخبر خاصة دون تعديل الأصل"
                    >
                      <FlaskConical className="h-3 w-3 mr-1" />
                      دفعة مخبر
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDelete(feed.id)}
                      className="text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {filteredFeeds.length === 0 && (
        <Card className="text-center py-12">
          <CardContent>
            <AlertCircle className="h-16 w-16 mx-auto text-gray-300 mb-4" />
            <p className="text-gray-500 text-lg font-medium">
              لا توجد أعلاف / Aucun aliment trouvé
            </p>
            <p className="text-gray-400 text-sm mt-2">
              جرب تغيير البحث أو الفلتر
            </p>
          </CardContent>
        </Card>
      )}

      {/* Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-blue-600" />
              معايير INRA
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-blue-900">
            <p>
              <strong>• UFL:</strong> وحدة علف لبن (Unité Fourragère Lait) - طاقة
            </p>
            <p>
              <strong>• PDI:</strong> بروتين قابل للهضم في الأمعاء (Protéines Digestibles Intestinales)
            </p>
            <p>
              <strong>• NDF:</strong> ألياف محايدة المنظف - ضرورية للاجترار
            </p>
            <p>
              <strong>• MS:</strong> مادة جافة (Matière Sèche)
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-purple-50 to-pink-50 border-purple-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FlaskConical className="h-5 w-5 text-purple-600" />
              التحاليل المخبرية
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-purple-900">
            <p>
              <strong>• دقة أعلى:</strong> التحاليل المخبرية توفر قيم دقيقة للأعلاف المحلية
            </p>
            <p>
              <strong>• تحديث موسمي:</strong> يُنصح بإجراء تحاليل كل موسم حصاد
            </p>
            <p>
              <strong>• {labAnalysisCount} علف محلل:</strong> متوفر حالياً في المكتبة
            </p>
            <p>
              <strong>• مختبرات معتمدة:</strong> Aurea, Inovalys, LDA
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {creatingLabLot
                ? "دفعة تحليل مخبر خاصة / Lot d'analyse laboratoire"
                : editingFeed
                  ? "تعديل العلف / Modifier l'aliment"
                  : "إضافة علف / Ajouter un aliment"}
            </DialogTitle>
            <DialogDescription>
              {creatingLabLot
                ? "نسخة مستقلة من العلف الأصلي (لا يُعدَّل الأصل) — عدّل قيم التحليل واملأ المخبر والكود والتاريخ"
                : editingFeed
                  ? "قم بتعديل معلومات العلف / Modifiez les informations de l'aliment"
                  : "أضف علف جديد للمكتبة / Ajoutez un nouvel aliment à la bibliothèque"
              }
            </DialogDescription>
          </DialogHeader>

          {formData.type === "forage" &&
            (creatingLabLot || formData.labAnalysis || formData.isCustomLabLot) && (
              <ForageLabStatus
                formData={formData}
                parent={
                  formData.baseFeedId
                    ? feedLibrary.find((feed) => feed.id === formData.baseFeedId)
                    : undefined
                }
              />
            )}

          <div className="space-y-6 py-4">
            {/* Basic Information */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-700">معلومات أساسية / Informations de base</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium block mb-1">الاسم / Nom *</label>
                  <Input
                    value={formData.name}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder="اسم العلف"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">الاسم بالعربية / Nom arabe</label>
                  <Input
                    value={formData.nameAr}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, nameAr: e.target.value })
                    }
                    placeholder="الاسم بالعربية"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">الاسم بالفرنسية / Nom français</label>
                  <Input
                    value={formData.nameFr}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, nameFr: e.target.value })
                    }
                    placeholder="Nom en français"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">النوع / Type *</label>
                  <select
                    value={formData.type}
                    onChange={(e) =>
                      setFormData({ ...formData, type: e.target.value as FeedIngredient["type"] })
                    }
                    className="w-full h-10 px-3 border border-gray-300 rounded-md"
                  >
                    <option value="forage">علف خشن / Fourrage</option>
                    <option value="concentrate">مركز / Concentré</option>
                    <option value="mineral">معدني / Minéral</option>
                    <option value="supplement">مكمل / Supplément</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="text-sm font-medium block mb-1">الوصف / Description</label>
                  <Input
                    value={formData.description}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    placeholder="وصف مختصر للعلف"
                  />
                </div>
              </div>
            </div>

            {/* Nutritional Composition */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-700">التركيب الغذائي / Composition nutritionnelle</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium block mb-1">MS % * (10–99)</label>
                  <Input
                    type="number"
                    step="0.1"
                    min="10"
                    max="99"
                    value={formData.dryMatter}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, dryMatter: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">MAT % *</label>
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.crudeProtein}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, crudeProtein: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">PDI g/kg *</label>
                  <Input
                    type="number"
                    value={formData.digestibleProtein}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, digestibleProtein: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">PDIN g/kg (اختياري - لفحص Rmic)</label>
                  <Input
                    type="number"
                    value={formData.pdin ?? ""}
                    placeholder="غير مسجل"
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, pdin: e.target.value === "" ? undefined : parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">UFL /kg *</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.ufl}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, ufl: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">UFV /kg *</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.ufv}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, ufv: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">NDF %</label>
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.ndf}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, ndf: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">ADF %</label>
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.adf}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, adf: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
              </div>
            </div>

            {/* كربوهيدرات ودهن وشكل خشن (مقرر Nutrition animale) */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-700">نشا/سكريات/دهن وشكل العلف / Amidon et forme</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {(
                  [
                    ["starch", "نشا % MS (اختياري)"],
                    ["sugars", "سكريات % MS (اختياري)"],
                    ["etherExtract", "دهن خام EE % MS (اختياري)"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="text-sm font-medium block mb-1">{label}</label>
                    <Input
                      type="number"
                      step="0.1"
                      value={formData[field] ?? ""}
                      placeholder="غير مسجل"
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setFormData({
                          ...formData,
                          [field]:
                            e.target.value === ""
                              ? undefined
                              : parseFloat(e.target.value) || 0,
                        })
                      }
                    />
                  </div>
                ))}
                <div>
                  <label className="text-sm font-medium block mb-1">تحلل النشا كرشيًا 0–1 (اختياري)</label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={formData.starchRumenDegradability ?? ""}
                    placeholder="ذرة 0.78 / شعير 0.95"
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({
                        ...formData,
                        starchRumenDegradability:
                          e.target.value === ""
                            ? undefined
                            : parseFloat(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                {formData.type === "forage" && (
                  <div>
                    <label className="text-sm font-medium block mb-1">شكل الخشن / Forme du fourrage</label>
                    <select
                      value={formData.forageForm ?? ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          forageForm:
                            e.target.value === ""
                              ? undefined
                              : (e.target.value as FeedIngredient["forageForm"]),
                        })
                      }
                      className="w-full h-10 px-3 border border-gray-300 rounded-md"
                    >
                      <option value="">غير مسجل</option>
                      <option value="long">طويل / Long</option>
                      <option value="chopped">مقطع / Haché</option>
                      <option value="ground">مطحون / Broyé</option>
                    </select>
                    <p className="text-xs text-gray-400 mt-1">
                      المطحون يقلل الاجترار واللعاب المنظم — خطر حماض مع مركّز عالٍ
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Minerals */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-700">المعادن / Minéraux (g/kg MS)</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium block mb-1">Ca (كالسيوم)</label>
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.calcium}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, calcium: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">P (فوسفور)</label>
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.phosphorus}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, phosphorus: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">Mg (مغنيسيوم)</label>
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.magnesium}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, magnesium: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">K (بوتاسيوم)</label>
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.potassium}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, potassium: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">Na (صوديوم)</label>
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.sodium}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, sodium: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">Ca_abs (اختياري)</label>
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.calciumAbsorbable ?? ""}
                    placeholder="غير مسجل"
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, calciumAbsorbable: e.target.value === "" ? undefined : parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">P_abs (اختياري)</label>
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.phosphorusAbsorbable ?? ""}
                    placeholder="غير مسجل"
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, phosphorusAbsorbable: e.target.value === "" ? undefined : parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">Cl كلور g/kg MS (اختياري — DCAD، لا % MS)</label>
                  <Input
                    type="number"
                    step="0.1"
                    min="0"
                    value={formData.chloride ?? ""}
                    placeholder="غير مسجل"
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, chloride: e.target.value === "" ? undefined : parseFloat(e.target.value) || 0 })
                    }
                  />
                  {formData.chloride !== undefined && formData.chloride > 0 && formData.chloride < 1 && (
                    <p className="text-xs text-amber-600 mt-1">
                      قيمة منخفضة جدًا — تحقق من الوحدة: الإدخال بـg/kg MS لا % MS (0.35% MS = 3.5 g/kg MS).
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">S كبريت g/kg MS (اختياري — DCAD، لا % MS)</label>
                  <Input
                    type="number"
                    step="0.1"
                    min="0"
                    value={formData.sulfur ?? ""}
                    placeholder="غير مسجل"
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, sulfur: e.target.value === "" ? undefined : parseFloat(e.target.value) || 0 })
                    }
                  />
                  {formData.sulfur !== undefined && formData.sulfur > 0 && formData.sulfur < 0.5 && (
                    <p className="text-xs text-amber-600 mt-1">
                      قيمة منخفضة جدًا — تحقق من الوحدة: الإدخال بـg/kg MS لا % MS (0.20% MS = 2.0 g/kg MS).
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">
                    قيمة الإشغال UEL (Fill Value)
                  </label>
                  <Input
                    type="number"
                    step="0.05"
                    value={formData.fillValue ?? 1.0}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, fillValue: parseFloat(e.target.value) || 0 })
                    }
                  />
                  <p className="text-xs text-gray-400 mt-1">
                    1.0 = دريس متوسط. تبن ~1.4، سيلاج ~0.9، مركزات ~0.8، معادن ~0.02
                  </p>
                </div>
                {formData.type === "forage" && (
                  <div>
                    <label className="text-sm font-medium block mb-1">
                      معامل الاستبدال Sg (خشن/مركّز)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      value={
                        formData.substitutionRate ??
                        getDefaultSubstitutionRate(formData.nameFr || formData.name || "")
                      }
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setFormData({ ...formData, substitutionRate: parseFloat(e.target.value) || 0 })
                      }
                    />
                    <p className="text-xs text-gray-400 mt-1">
                      قيمة تقريبية قابلة للتعديل - تُستخدم بحاسبة &quot;خشن + مركّزين&quot;. دريس ≈0.44، سيلاج عشب ≈0.53، سيلاج ذرة ≈0.70
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Economics & Source */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-700">اقتصاديات ومصدر / Économie et source</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium block mb-1">السعر {cur}/kg MS</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.price}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">المتوفر (kg MS/jour — مادة جافة/يوم)</label>
                  <Input
                    type="number"
                    value={formData.availability}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, availability: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="labAnalysis"
                    checked={formData.labAnalysis}
                    onChange={(e) =>
                      setFormData({ ...formData, labAnalysis: e.target.checked })
                    }
                    className="h-4 w-4"
                  />
                  <label htmlFor="labAnalysis" className="text-sm font-medium">
                    تحليل مخبري / Analyse labo
                  </label>
                </div>
                <div className="md:col-span-2">
                  <label className="text-sm font-medium block mb-1">المصدر / Source</label>
                  <Input
                    value={formData.source}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, source: e.target.value })
                    }
                    placeholder="Tables INRA, Laboratoire..."
                  />
                </div>
                {formData.labAnalysis && (
                  <div>
                    <label className="text-sm font-medium block mb-1">تاريخ التحليل / Date analyse</label>
                    <Input
                      type="date"
                      value={formData.analysisDate}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setFormData({ ...formData, analysisDate: e.target.value })
                      }
                    />
                  </div>
                )}
                {(formData.labAnalysis || formData.isCustomLabLot) && (
                  <>
                    <div>
                      <label className="text-sm font-medium block mb-1">
                        اسم المخبر / Laboratoire{formData.isCustomLabLot ? " *" : ""}
                      </label>
                      <Input
                        value={formData.labName ?? ""}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setFormData({ ...formData, labName: e.target.value })
                        }
                        placeholder="Aurea, Inovalys..."
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium block mb-1">
                        كود الدفعة / Code du lot{formData.isCustomLabLot ? " *" : ""}
                      </label>
                      <Input
                        value={formData.lotCode ?? ""}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setFormData({ ...formData, lotCode: e.target.value })
                        }
                        placeholder="LOT-2026-001"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>
              إلغاء / Annuler
            </Button>
            <Button onClick={handleSave} className="bg-green-600">
              {editingFeed ? "حفظ التعديلات / Enregistrer" : "إضافة / Ajouter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
