"use client"

import {
  validateStoredCalves,
  validateStoredCows,
  validateStoredFeedLibrary,
  validateStoredHealthRecords,
  validateStoredProductionGroups,
  validateStoredRations,
} from "@/lib/storage-schema"
import { validateFarmSettings } from "@/hooks/use-farm-settings"
import {
  createBackup,
  importBackup,
  serializeBackup,
} from "@/lib/commercial/backup"
import type {
  Calf,
  Cow,
  FarmSettings,
  FeedIngredient,
  HealthRecord,
  ProductionGroup,
  Ration,
} from "@/types"

/**
 * نسخ احتياطي/استعادة محلي.
 *
 * التصدير/الاستيراد مفوّض إلى lib/commercial/backup
 * (createBackup/serializeBackup/importBackup: حزمة schema_version
 * + checksum)؛ هذا الخطاف يضيف تنزيل الملف، وفلترة السجلات
 * بمدققات storage-schema فوق تحقق الحزمة، والنسخ التلقائية
 * الدوّارة backup-auto-1..5 (1 = الأحدث، حزمة مسلسلة في كل مفتاح).
 * ملف مسطح قديم بلا checksum يُقبل كمسار توافق فقط إن لم يحمل
 * schema_version/checksum أصلًا — حزمة معدّلة لا تُتجاوز.
 */

export interface BackupData {
  cows?: Cow[]
  feedLibrary?: FeedIngredient[]
  rations?: Ration[]
  healthRecords?: HealthRecord[]
  calves?: Calf[]
  productionGroups?: ProductionGroup[]
  farmSettings?: FarmSettings
}

export const BACKUP_LABELS: Record<keyof BackupData, string> = {
  cows: "أبقار",
  feedLibrary: "أعلاف",
  rations: "علائق محفوظة",
  healthRecords: "سجلات صحية",
  calves: "عجول",
  productionGroups: "مجموعات إنتاج",
  farmSettings: "إعدادات مزرعة",
}

const ARRAY_VALIDATORS = {
  cows: validateStoredCows,
  feedLibrary: validateStoredFeedLibrary,
  rations: validateStoredRations,
  healthRecords: validateStoredHealthRecords,
  calves: validateStoredCalves,
  productionGroups: validateStoredProductionGroups,
} as const

export interface ParsedBackup {
  data: BackupData
  /** عدد السجلات الصالحة لكل مفتاح حاضر */
  counts: Partial<Record<keyof BackupData, number>>
  /** سجلات أُسقطت لفساد شكلها */
  dropped: number
  exportedAt?: string
}

export function buildBackup(data: BackupData) {
  return createBackup({
    cows: data.cows ?? [],
    feedLibrary: data.feedLibrary ?? [],
    rations: data.rations ?? [],
    healthRecords: data.healthRecords ?? [],
    calves: data.calves ?? [],
    productionGroups: data.productionGroups ?? [],
    farmSettings: data.farmSettings,
  })
}

export function downloadBackup(data: BackupData): void {
  const blob = new Blob([serializeBackup(buildBackup(data))], {
    type: "application/json",
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  const stamp = new Date().toISOString().slice(0, 10)
  link.href = url
  link.download = `dairy-pro-suite-backup-${stamp}.json`
  link.click()
  URL.revokeObjectURL(url)
}

function filterBackupData(rawData: Record<string, unknown>): ParsedBackup {
  const data: BackupData = {}
  const counts: ParsedBackup["counts"] = {}
  let dropped = 0
  let recognized = 0
  for (const key of Object.keys(ARRAY_VALIDATORS) as Array<keyof typeof ARRAY_VALIDATORS>) {
    if (!(key in rawData)) continue
    recognized += 1
    const raw = rawData[key]
    if (!Array.isArray(raw)) {
      throw new Error(`حقل «${BACKUP_LABELS[key]}» يجب أن يكون قائمة.`)
    }
    const valid = ARRAY_VALIDATORS[key](raw) ?? []
    dropped += raw.length - valid.length
    ;(data as Record<string, unknown>)[key] = valid
    counts[key] = valid.length
  }
  if ("farmSettings" in rawData) {
    recognized += 1
    const settings = validateFarmSettings(rawData.farmSettings)
    if (!settings) throw new Error("إعدادات المزرعة في الملف تالفة الشكل.")
    data.farmSettings = settings
    counts.farmSettings = 1
  }
  if (recognized === 0) {
    throw new Error("لا مفاتيح بيانات معروفة في الملف (cows/rations/feedLibrary…).")
  }
  return { data, counts, dropped }
}

/** يتحقق من نص ملف نسخة؛ يرمي Error برسالة عربية عند أي خلل بنيوي. */
export function parseBackup(text: string): ParsedBackup {
  const bundle = importBackup(text)
  if (bundle.ok) {
    return {
      ...filterBackupData(bundle.data as unknown as Record<string, unknown>),
      exportedAt: bundle.exportedAt,
    }
  }
  // حزمة تحمل schema_version/checksum لكنها فشلت: رفض صريح،
  // لا سقوط لمسار التوافق حتى لا يُتجاوز الـ checksum
  try {
    const probe = JSON.parse(text) as Record<string, unknown>
    if (probe && typeof probe === "object" && ("schema_version" in probe || "checksum" in probe)) {
      throw new Error(bundle.error)
    }
  } catch (caught) {
    if (caught instanceof Error && caught.message === bundle.error) throw caught
    // JSON تالف أصلًا: المسار القديم أدناه يعطي رسالته
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error("الملف ليس JSON صالحًا.")
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("بنية الملف غير معروفة: يُتوقع كائن نسخة احتياطية.")
  }
  const record = parsed as Record<string, unknown>
  // نقبل الشكل المغلف {data:{...}} وشكلًا مسطحًا بمفاتيح البيانات مباشرة
  const rawData =
    record.data && typeof record.data === "object" && !Array.isArray(record.data)
      ? (record.data as Record<string, unknown>)
      : record

  const data: BackupData = {}
  const counts: ParsedBackup["counts"] = {}
  let dropped = 0
  let recognized = 0

  for (const key of Object.keys(ARRAY_VALIDATORS) as Array<keyof typeof ARRAY_VALIDATORS>) {
    if (!(key in rawData)) continue
    recognized += 1
    const raw = rawData[key]
    if (!Array.isArray(raw)) {
      throw new Error(`حقل «${BACKUP_LABELS[key]}» يجب أن يكون قائمة.`)
    }
    const valid = ARRAY_VALIDATORS[key](raw) ?? []
    dropped += raw.length - valid.length
    ;(data as Record<string, unknown>)[key] = valid
    counts[key] = valid.length
  }

  if ("farmSettings" in rawData) {
    recognized += 1
    const settings = validateFarmSettings(rawData.farmSettings)
    if (!settings) throw new Error("إعدادات المزرعة في الملف تالفة الشكل.")
    data.farmSettings = settings
    counts.farmSettings = 1
  }

  if (recognized === 0) {
    throw new Error("لا مفاتيح بيانات معروفة في الملف (cows/rations/feedLibrary…).")
  }
  return {
    data,
    counts,
    dropped,
    exportedAt: typeof record.exportedAt === "string" ? record.exportedAt : undefined,
  }
}

export const AUTO_BACKUP_KEYS = [
  "backup-auto-1",
  "backup-auto-2",
  "backup-auto-3",
  "backup-auto-4",
  "backup-auto-5",
] as const

/**
 * يكتب نسخة تلقائية جديدة في backup-auto-1 ويزيح الأقدم،
 * فيبقى آخر 5 فقط. يُرجع false عند امتلاء حصة localStorage
 * بدل إسقاط الواجهة — البيانات الحية نفسها محفوظة أصلًا.
 */
export function writeAutoBackup(data: BackupData): boolean {
  try {
    for (let index = AUTO_BACKUP_KEYS.length - 1; index > 0; index -= 1) {
      const previous = window.localStorage.getItem(AUTO_BACKUP_KEYS[index - 1])
      if (previous === null) {
        window.localStorage.removeItem(AUTO_BACKUP_KEYS[index])
      } else {
        window.localStorage.setItem(AUTO_BACKUP_KEYS[index], previous)
      }
    }
    window.localStorage.setItem(
      AUTO_BACKUP_KEYS[0],
      serializeBackup(buildBackup(data))
    )
    return true
  } catch (error) {
    console.error("Error writing auto backup:", error)
    return false
  }
}

export interface AutoBackupInfo {
  key: string
  savedAt?: string
  counts: Partial<Record<keyof BackupData, number>>
}

export function listAutoBackups(): AutoBackupInfo[] {
  const result: AutoBackupInfo[] = []
  for (const key of AUTO_BACKUP_KEYS) {
    try {
      const raw = window.localStorage.getItem(key)
      if (!raw) continue
      const parsed = parseBackup(raw)
      const record = JSON.parse(raw) as Record<string, unknown>
      result.push({
        key,
        savedAt:
          parsed.exportedAt ??
          (typeof record.savedAt === "string" ? record.savedAt : undefined),
        counts: parsed.counts,
      })
    } catch {
      // نسخة تلقائية تالفة: تُتجاهل في القائمة ولا تُستعاد
    }
  }
  return result
}

export function readAutoBackup(key: string): ParsedBackup {
  const raw = window.localStorage.getItem(key)
  if (!raw) throw new Error("النسخة التلقائية لم تعد موجودة.")
  return parseBackup(raw)
}
