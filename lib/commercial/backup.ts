import type {
  Calf,
  Cow,
  FarmSettings,
  FeedIngredient,
  HealthRecord,
  ProductionGroup,
  Ration,
} from "@/types"

// ==========================================
// نسخة احتياطية كاملة لبيانات المزرعة:
// حزمة {schema_version, exportedAt, data, checksum}
// checksum حتمي FNV-1a فوق JSON مستقر (مفاتيح مرتبة)،
// الاستيراد يتحقق من البنية والـ checksum ويرفض التالف،
// ويرحّل المخططات الأقدم (v1 بلا farmSettings).
// كل الدوال نقية — التخزين الفعلي مسؤولية المستدعي.
// ==========================================

export const BACKUP_SCHEMA_VERSION = 2

export const DEFAULT_FARM_SETTINGS: FarmSettings = { currency: "EUR" }

export interface BackupData {
  cows: Cow[]
  feedLibrary: FeedIngredient[]
  rations: Ration[]
  healthRecords: HealthRecord[]
  calves: Calf[]
  productionGroups: ProductionGroup[]
  farmSettings: FarmSettings
}

export interface BackupBundle {
  schema_version: number
  exportedAt: string
  data: BackupData
  checksum: string
}

type RecordLike = Record<string, unknown>

function isRecord(value: unknown): value is RecordLike {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** JSON حتمي: مفاتيح الكائنات مرتبة أبجديًا في كل المستويات. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "null"
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`
  }
  const entries = Object.entries(value as RecordLike)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return `{${entries
    .map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`)
    .join(",")}}`
}

/** FNV-1a 32-bit — بصمة حتمية بسيطة لكشف التلف/التعديل (ليست توقيعًا أمنيًا). */
export function computeChecksum(payload: unknown): string {
  const text = stableStringify(payload)
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, "0")
}

function bundleChecksumPayload(bundle: Omit<BackupBundle, "checksum">): unknown {
  return {
    schema_version: bundle.schema_version,
    exportedAt: bundle.exportedAt,
    data: bundle.data,
  }
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export function createBackup(
  data: Partial<BackupData> & Omit<BackupData, "farmSettings">,
  exportedAt: string = new Date().toISOString()
): BackupBundle {
  const normalized: BackupData = {
    cows: data.cows ?? [],
    feedLibrary: data.feedLibrary ?? [],
    rations: data.rations ?? [],
    healthRecords: data.healthRecords ?? [],
    calves: data.calves ?? [],
    productionGroups: data.productionGroups ?? [],
    farmSettings: data.farmSettings ?? { ...DEFAULT_FARM_SETTINGS },
  }
  const withoutChecksum = {
    schema_version: BACKUP_SCHEMA_VERSION,
    exportedAt,
    data: deepClone(normalized),
  }
  return { ...withoutChecksum, checksum: computeChecksum(bundleChecksumPayload(withoutChecksum)) }
}

export function serializeBackup(bundle: BackupBundle): string {
  return JSON.stringify(bundle, null, 2)
}

export type ImportBackupResult =
  | {
      ok: true
      data: BackupData
      schemaVersion: number
      exportedAt: string
      /** رقم المخطط الأصلي إن حدث ترحيل، وإلا null */
      migratedFrom: number | null
    }
  | { ok: false; error: string }

const ARRAY_FIELDS = [
  "cows",
  "feedLibrary",
  "rations",
  "healthRecords",
  "calves",
  "productionGroups",
] as const

/**
 * استيراد حزمة من نص JSON أو كائن جاهز:
 * تحقق بنية + checksum (الخاطئ يُرفض) + ترحيل v1 (بلا farmSettings)
 * إلى المخطط الحالي بإعدادات افتراضية.
 */
export function importBackup(raw: string | unknown): ImportBackupResult {
  let parsed: unknown = raw
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw)
    } catch {
      return { ok: false, error: "الملف ليس JSON صالحًا" }
    }
  }
  if (!isRecord(parsed)) return { ok: false, error: "حزمة النسخة الاحتياطية ليست كائنًا" }

  const { schema_version, exportedAt, data, checksum } = parsed
  if (typeof schema_version !== "number" || !Number.isInteger(schema_version) || schema_version < 1) {
    return { ok: false, error: "schema_version مفقود أو غير صالح" }
  }
  if (schema_version > BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `نسخة احتياطية بمخطط أحدث (${schema_version}) من المدعوم (${BACKUP_SCHEMA_VERSION}) — حدّث التطبيق أولًا`,
    }
  }
  if (typeof exportedAt !== "string" || !exportedAt) {
    return { ok: false, error: "exportedAt مفقود" }
  }
  if (!isRecord(data)) return { ok: false, error: "data مفقودة أو ليست كائنًا" }
  if (typeof checksum !== "string" || !checksum) {
    return { ok: false, error: "checksum مفقود" }
  }

  const expected = computeChecksum({ schema_version, exportedAt, data })
  if (checksum !== expected) {
    return {
      ok: false,
      error: "checksum غير مطابق — الملف تالف أو معدّل، رُفض الاستيراد",
    }
  }

  for (const field of ARRAY_FIELDS) {
    const value = data[field]
    if (value !== undefined && !Array.isArray(value)) {
      return { ok: false, error: `الحقل ${field} ليس مصفوفة` }
    }
    if (Array.isArray(value) && value.some((item) => !isRecord(item))) {
      return { ok: false, error: `الحقل ${field} يحوي عناصر غير صالحة` }
    }
  }
  if (
    data.farmSettings !== undefined &&
    (!isRecord(data.farmSettings) || typeof data.farmSettings.currency !== "string")
  ) {
    return { ok: false, error: "farmSettings غير صالحة" }
  }

  const migratedFrom = schema_version < BACKUP_SCHEMA_VERSION ? schema_version : null
  const restored: BackupData = {
    cows: (data.cows as Cow[] | undefined) ?? [],
    feedLibrary: (data.feedLibrary as FeedIngredient[] | undefined) ?? [],
    rations: (data.rations as Ration[] | undefined) ?? [],
    healthRecords: (data.healthRecords as HealthRecord[] | undefined) ?? [],
    calves: (data.calves as Calf[] | undefined) ?? [],
    productionGroups: (data.productionGroups as ProductionGroup[] | undefined) ?? [],
    // ترحيل v1: لا farmSettings — إعدادات افتراضية بدل تركها فارغة
    farmSettings:
      (data.farmSettings as FarmSettings | undefined) ?? { ...DEFAULT_FARM_SETTINGS },
  }
  return {
    ok: true,
    data: deepClone(restored),
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt,
    migratedFrom,
  }
}

/** تحقق سريع: هل الحزمة سليمة البنية والـ checksum؟ */
export function verifyBackup(raw: string | unknown): boolean {
  return importBackup(raw).ok
}

/**
 * دوران النسخ التلقائية: إبقاء آخر N نسخة (الأحدث أولًا حسب exportedAt).
 * دالة نقية على مصفوفة — لا تحذف شيئًا بنفسها.
 */
export function rotateBackups<T extends { exportedAt: string }>(
  backups: T[],
  maxKeep: number
): T[] {
  if (!Number.isInteger(maxKeep) || maxKeep < 0) {
    throw new RangeError(`عدد النسخ المحفوظة يجب أن يكون عددًا صحيحًا ≥ 0 (وصل: ${maxKeep})`)
  }
  return [...backups]
    .sort((a, b) => (a.exportedAt < b.exportedAt ? 1 : a.exportedAt > b.exportedAt ? -1 : 0))
    .slice(0, maxKeep)
}

/** إضافة نسخة جديدة مع الدوران في خطوة واحدة. */
export function addBackupWithRotation<T extends { exportedAt: string }>(
  existing: T[],
  newBackup: T,
  maxKeep: number
): T[] {
  return rotateBackups([...existing, newBackup], maxKeep)
}
