"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Heart, Plus, Trash2, Edit } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { Cow, HealthRecord } from "@/types"
import { generateId } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"
import { useFarmSettings, currencySymbol } from "@/hooks/use-farm-settings"

export const HEALTH_EVENT_TYPES = [
  { id: "vaccination", ar: "تلقيح", fr: "Vaccination" },
  { id: "treatment", ar: "علاج", fr: "Traitement" },
  { id: "checkup", ar: "فحص", fr: "Contrôle" },
  { id: "calving", ar: "ولادة", fr: "Vêlage" },
  { id: "insemination", ar: "تلقيح اصطناعي", fr: "Insémination" },
  { id: "other", ar: "أخرى", fr: "Autre" },
] as const

export type HealthEventType = (typeof HEALTH_EVENT_TYPES)[number]["id"]

const TYPE_IDS = new Set<string>(HEALTH_EVENT_TYPES.map((item) => item.id))

export function healthTypeLabel(type: string): string {
  const found = HEALTH_EVENT_TYPES.find((item) => item.id === type)
  return found ? `${found.ar} / ${found.fr}` : type
}

export function localIsoDay(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${now.getFullYear()}-${month}-${day}`
}

function addUtcDays(isoDay: string, days: number): string {
  const [year, month, day] = isoDay.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export type FollowUpState = "none" | "due" | "soon" | "later"

/** متابعة بتاريخ YYYY-MM-DD: مستحقة اليوم أو قبله، أو خلال 7 أيام. */
export function followUpState(
  followUpDate: string | undefined,
  today: string
): FollowUpState {
  if (!followUpDate) return "none"
  if (followUpDate <= today) return "due"
  if (followUpDate <= addUtcDays(today, 7)) return "soon"
  return "later"
}

export interface HealthDraft {
  cowId: string
  date: string
  type: HealthEventType
  description: string
  veterinarian: string
  cost: string
  followUpDate: string
  notes: string
}

export function emptyHealthDraft(today = localIsoDay()): HealthDraft {
  return {
    cowId: "",
    date: today,
    type: "checkup",
    description: "",
    veterinarian: "",
    cost: "",
    followUpDate: "",
    notes: "",
  }
}

export function draftFromRecord(record: HealthRecord): HealthDraft {
  return {
    cowId: record.cowId,
    date: record.date,
    type: record.type,
    description: record.description,
    veterinarian: record.veterinarian ?? "",
    cost: record.cost === undefined ? "" : String(record.cost),
    followUpDate: record.followUpDate ?? "",
    notes: record.notes ?? "",
  }
}

/** خطأ عربي، أو null إذا المسودة صالحة للحفظ. لا تشخيص بيطري مخترع. */
export function healthDraftError(
  draft: HealthDraft,
  cowIds: ReadonlySet<string>
): string | null {
  if (!draft.cowId || !cowIds.has(draft.cowId)) return "اختر بقرة من القطيع"
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) return "تاريخ الحدث غير صالح"
  if (!TYPE_IDS.has(draft.type)) return "نوع الحدث غير معروف"
  if (!draft.description.trim()) return "الوصف مطلوب — سجّل ما حدث كما هو"
  if (draft.cost.trim() !== "") {
    const cost = Number(draft.cost)
    if (!Number.isFinite(cost) || cost < 0) return "التكلفة رقم ≥ 0 أو تُترك فارغة"
  }
  if (draft.followUpDate && !/^\d{4}-\d{2}-\d{2}$/.test(draft.followUpDate)) {
    return "تاريخ المتابعة غير صالح"
  }
  return null
}

export function recordFromDraft(draft: HealthDraft, id: string): HealthRecord {
  const cost = draft.cost.trim() === "" ? undefined : Number(draft.cost)
  return {
    id,
    cowId: draft.cowId,
    date: draft.date,
    type: draft.type,
    description: draft.description.trim(),
    veterinarian: draft.veterinarian.trim() || undefined,
    cost,
    followUpDate: draft.followUpDate || undefined,
    notes: draft.notes.trim() || undefined,
  }
}

export function sortedHealthRecords(records: HealthRecord[]): HealthRecord[] {
  return [...records].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
}

interface HealthTrackingProps {
  healthRecords: HealthRecord[]
  setHealthRecords: (records: HealthRecord[]) => void
  cows: Cow[]
}

export function HealthTracking({
  healthRecords,
  setHealthRecords,
  cows,
}: HealthTrackingProps) {
  const [farmSettings] = useFarmSettings()
  const cur = currencySymbol(farmSettings)
  const today = localIsoDay()
  const [query, setQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<HealthDraft>(emptyHealthDraft(today))

  const cowIds = new Set(cows.map((cow) => cow.id))
  const cowName = (id: string) => {
    const cow = cows.find((item) => item.id === id)
    if (!cow) return "بقرة محذوفة"
    return cow.earTag ? `${cow.name} · ${cow.earTag}` : cow.name
  }

  const visible = sortedHealthRecords(healthRecords).filter((record) => {
    if (typeFilter !== "all" && record.type !== typeFilter) return false
    if (!query.trim()) return true
    const haystack = `${cowName(record.cowId)} ${record.description} ${record.notes ?? ""} ${record.veterinarian ?? ""}`
    return haystack.toLowerCase().includes(query.trim().toLowerCase())
  })

  const due = sortedHealthRecords(healthRecords).filter(
    (record) => followUpState(record.followUpDate, today) === "due"
  )

  const openAdd = () => {
    setEditingId(null)
    setDraft(emptyHealthDraft(today))
    setOpen(true)
  }

  const openEdit = (record: HealthRecord) => {
    setEditingId(record.id)
    setDraft(draftFromRecord(record))
    setOpen(true)
  }

  const save = () => {
    const error = healthDraftError(draft, cowIds)
    if (error) {
      toast({ title: "خطأ", description: error, type: "error" })
      return
    }
    const id = editingId ?? generateId()
    const next = recordFromDraft(draft, id)
    setHealthRecords(
      editingId
        ? healthRecords.map((record) => (record.id === editingId ? next : record))
        : [...healthRecords, next]
    )
    toast({
      title: editingId ? "تم التعديل" : "تم التسجيل",
      description: `${healthTypeLabel(next.type)} — ${cowName(next.cowId)}`,
    })
    setOpen(false)
  }

  const remove = (record: HealthRecord) => {
    setHealthRecords(healthRecords.filter((item) => item.id !== record.id))
    toast({ title: "تم الحذف", description: record.description })
  }

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-wrap items-end justify-between gap-3"
      >
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl">
            المتابعة الصحية / Suivi sanitaire
          </h1>
          <p className="text-sm text-gray-600">
            سجل ما حدث: تلقيح، علاج، فحص، ولادة، تلقيح اصطناعي. بدون تشخيص مخترع.
          </p>
        </div>
        <Button onClick={openAdd} disabled={cows.length === 0} className="bg-emerald-700">
          <Plus className="h-4 w-4 mr-1" />
          حدث جديد
        </Button>
      </motion.div>

      {cows.length === 0 && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-4 text-sm text-amber-900">
            أضف بقرة في إدارة القطيع أولًا، ثم سجّل أحداثها هنا.
          </CardContent>
        </Card>
      )}

      {due.length > 0 && (
        <Card className="border-red-200 bg-red-50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-red-900">
              متابعات مستحقة ({due.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {due.map((record) => (
              <button
                key={record.id}
                type="button"
                className="w-full rounded-md bg-white px-3 py-2 text-right text-sm ring-1 ring-red-100"
                onClick={() => openEdit(record)}
              >
                <span className="font-medium">{cowName(record.cowId)}</span>
                <span className="text-gray-600"> — {record.description}</span>
                <span className="block text-xs text-red-700">متابعة {record.followUpDate}</span>
              </button>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="بحث بالبقرة أو الوصف"
          className="max-w-xs"
        />
        <select
          value={typeFilter}
          onChange={(event) => setTypeFilter(event.target.value)}
          className="h-10 rounded-md border border-gray-300 px-3 text-sm"
        >
          <option value="all">كل الأنواع</option>
          {HEALTH_EVENT_TYPES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.ar}
            </option>
          ))}
        </select>
      </div>

      {visible.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <Heart className="h-8 w-8 text-emerald-700" />
            <p className="text-sm text-gray-600">
              {healthRecords.length === 0
                ? "لا أحداث بعد. السجل يملأه المستخدم، لا البرنامج."
                : "لا نتائج لهذا البحث."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {visible.map((record) => {
            const follow = followUpState(record.followUpDate, today)
            return (
              <Card key={record.id}>
                <CardContent className="flex flex-wrap items-start justify-between gap-3 p-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-emerald-950">{cowName(record.cowId)}</p>
                      <Badge variant="secondary">{healthTypeLabel(record.type)}</Badge>
                      {follow === "due" && (
                        <Badge className="bg-red-600">متابعة مستحقة</Badge>
                      )}
                      {follow === "soon" && (
                        <Badge className="bg-amber-500">متابعة خلال أسبوع</Badge>
                      )}
                    </div>
                    <p className="text-sm text-gray-800">{record.description}</p>
                    <p className="text-xs text-gray-500">
                      {record.date}
                      {record.veterinarian ? ` · ${record.veterinarian}` : ""}
                      {record.cost !== undefined ? ` · ${record.cost} ${cur}` : ""}
                      {record.followUpDate ? ` · متابعة ${record.followUpDate}` : ""}
                    </p>
                    {record.notes && <p className="text-xs text-gray-600">{record.notes}</p>}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => openEdit(record)}>
                      <Edit className="h-3 w-3 mr-1" />
                      تعديل
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => remove(record)}>
                      <Trash2 className="h-3 w-3 mr-1" />
                      حذف
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "تعديل حدث" : "حدث صحي جديد"}</DialogTitle>
            <DialogDescription>
              اكتب ما تم فعلًا. البرنامج لا يقترح علاجًا ولا يحسب فترة سحب دواء.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <label className="text-sm font-medium">
              البقرة
              <select
                value={draft.cowId}
                onChange={(event) => setDraft({ ...draft, cowId: event.target.value })}
                className="mt-1 h-10 w-full rounded-md border border-gray-300 px-3"
              >
                <option value="">اختر</option>
                {cows.map((cow) => (
                  <option key={cow.id} value={cow.id}>
                    {cow.earTag ? `${cow.name} · ${cow.earTag}` : cow.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              التاريخ
              <Input
                type="date"
                className="mt-1"
                value={draft.date}
                onChange={(event) => setDraft({ ...draft, date: event.target.value })}
              />
            </label>
            <label className="text-sm font-medium">
              النوع
              <select
                value={draft.type}
                onChange={(event) =>
                  setDraft({ ...draft, type: event.target.value as HealthEventType })
                }
                className="mt-1 h-10 w-full rounded-md border border-gray-300 px-3"
              >
                {HEALTH_EVENT_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.ar} / {item.fr}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              الوصف
              <Input
                className="mt-1"
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                placeholder="مثال: تلقيح ضد الحمى القلاعية، الجرعة كما على العلبة"
              />
            </label>
            <label className="text-sm font-medium">
              الطبيب أو المنفّذ (اختياري)
              <Input
                className="mt-1"
                value={draft.veterinarian}
                onChange={(event) => setDraft({ ...draft, veterinarian: event.target.value })}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-medium">
                التكلفة ({cur}، اختياري)
                <Input
                  className="mt-1"
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.cost}
                  onChange={(event) => setDraft({ ...draft, cost: event.target.value })}
                />
              </label>
              <label className="text-sm font-medium">
                تاريخ متابعة (اختياري)
                <Input
                  className="mt-1"
                  type="date"
                  value={draft.followUpDate}
                  onChange={(event) => setDraft({ ...draft, followUpDate: event.target.value })}
                />
              </label>
            </div>
            <label className="text-sm font-medium">
              ملاحظات (اختياري)
              <Input
                className="mt-1"
                value={draft.notes}
                onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              إلغاء
            </Button>
            <Button className="bg-emerald-700" onClick={save}>
              حفظ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
