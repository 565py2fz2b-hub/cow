import type { Cow, HousingSystem } from "@/types"
import {
  DEFAULT_GESTATION_DAYS,
  expectedCalvingFromInsemination,
} from "@/lib/nutrition/dates"

// ==========================================
// P1-9: مستورد CSV/Excel مع ربط أعمدة (column mapping)
// - CSV: parser كامل (اقتباس RFC4180، كشف فاصل ; , \t |، BOM)
// - XLSX: قارئ خفيف بلا مكتبة: فك ZIP (stored/deflate عبر
//   DecompressionStream بالمتصفح/Node الحديث) + XML الورقة الأولى
//   وsharedStrings. حدود موثقة: ورقة أولى فقط، قيم مخزنة فقط
//   (لا إعادة حساب صيغ)، تواريخ Excel التسلسلية تُفسَّر عند الاستيراد.
// - ربط أعمدة تلقائي بالعربية/الفرنسية/الإنجليزية + تجاوز يدوي،
//   وحفظ قوالب ربط (localStorage أو أي مخزن get/set).
// - فواصل عشرية عربية/أوروبية (12,5 / 1 234,5 / 1.234,5) وتواريخ
//   متعددة الصيغ، وتدقيق: حلقة مكررة، تاريخ مستحيل/مستقبلي،
//   فراغات، مديات غير معقولة. يُستورد السليم فقط، والباقي
//   في تقرير أخطاء قابل للتنزيل CSV.
// ==========================================

export type ImportFieldKey =
  | "earTag"
  | "name"
  | "breed"
  | "birthDate"
  | "lastCalvingDate"
  | "calvingDate"
  | "weight"
  | "dailyMilkProduction"
  | "milkFat"
  | "milkProtein"
  | "lactationNumber"
  | "daysInMilk"
  | "daysPregnant"
  | "bodyConditionScore"
  | "calvingBodyConditionScore"
  | "housingSystem"
  | "inseminationDate"
  | "dailyWeightChangeKg"
  | "minTemperatureC"
  | "potential305MilkKg"
  | "pregnancyStatus"
  | "groupId"
  | "notes"

export interface ImportFieldSpec {
  key: ImportFieldKey
  labelAr: string
  required: boolean
  kind: "text" | "number" | "date" | "status" | "housing"
  /** حقل يقود العليقة: غياب عموده تحذير صريح، وفراغ خليته خطأ (عدا TB/TP للجافة) */
  vital?: boolean
  /** القيمة الافتراضية المعلنة عند غياب العمود كليًا (توافق الاستيرادات القديمة) */
  absentColumnDefault?: string
  aliases: string[]
}

export const COW_IMPORT_FIELDS: ImportFieldSpec[] = [
  { key: "earTag", labelAr: "رقم الحلقة", required: true, kind: "text",
    aliases: ["ear tag", "eartag", "tag", "boucle", "numero boucle", "n boucle", "رقم الحلقة", "الحلقة", "الرقم", "identifiant", "id"] },
  { key: "name", labelAr: "الاسم", required: false, kind: "text",
    aliases: ["name", "nom", "الاسم", "اسم البقرة"] },
  { key: "breed", labelAr: "السلالة", required: false, kind: "text",
    aliases: ["breed", "race", "السلالة", "النوع"] },
  { key: "birthDate", labelAr: "تاريخ الولادة (الميلاد)", required: false, kind: "date",
    aliases: ["birth date", "birthdate", "date naissance", "naissance", "تاريخ الولادة", "تاريخ الميلاد", "الميلاد"] },
  { key: "lastCalvingDate", labelAr: "تاريخ آخر ولادة", required: false, kind: "date",
    aliases: ["last calving date", "last calving", "calving date", "date velage", "velage", "dernier velage", "تاريخ آخر ولادة", "آخر ولادة", "الولادة الأخيرة"] },
  { key: "calvingDate", labelAr: "تاريخ الولادة المتوقع", required: false, kind: "date",
    aliases: ["expected calving", "due date", "velage prevu", "date prevue", "تاريخ الولادة المتوقع", "الولادة المتوقعة"] },
  { key: "dailyWeightChangeKg", labelAr: "تغير الوزن ΔBW (كغ/يوم)", required: false, kind: "number",
    aliases: ["delta bw kg", "delta bw", "daily weight change kg", "daily weight change", "variation poids", "تغير الوزن اليومي", "تغير الوزن"] },
  { key: "weight", labelAr: "الوزن (كغ)", required: false, kind: "number", vital: true, absentColumnDefault: "650 كغ",
    aliases: ["bw kg", "body weight kg", "live weight kg", "weight", "poids vif", "poids", "الوزن الحي", "الوزن", "وزن"] },
  { key: "dailyMilkProduction", labelAr: "الحليب اليومي (لتر)", required: false, kind: "number", vital: true, absentColumnDefault: "0 كغ/يوم",
    aliases: ["milk kg", "milk", "daily milk", "production", "lait", "production lait", "الحليب", "إنتاج الحليب", "الحليب اليومي"] },
  { key: "milkFat", labelAr: "الدهن TB %", required: false, kind: "number", vital: true, absentColumnDefault: "4.0%",
    aliases: ["tb pct", "tb percent", "fat pct", "fat", "tb", "taux butyreux", "matiere grasse", "الدهن", "نسبة الدهن"] },
  { key: "milkProtein", labelAr: "البروتين TP %", required: false, kind: "number", vital: true, absentColumnDefault: "3.2%",
    aliases: ["tp pct", "tp percent", "protein pct", "protein", "tp", "taux proteique", "matiere proteique", "البروتين", "نسبة البروتين"] },
  { key: "lactationNumber", labelAr: "رقم الحلبة", required: false, kind: "number", vital: true, absentColumnDefault: "1",
    aliases: ["lactation number", "lactation", "numero lactation", "rang lactation", "الحلبة", "رقم الحلبة"] },
  { key: "daysInMilk", labelAr: "أيام الحلب DIM", required: false, kind: "number", vital: true, absentColumnDefault: "0 يوم",
    aliases: ["dim", "days in milk", "jours lactation", "أيام الحلب", "ايام الحلب"] },
  { key: "daysPregnant", labelAr: "أيام الحمل", required: false, kind: "number",
    aliases: ["gestation days", "days pregnant", "jours gestation", "gestation", "أيام الحمل", "ايام الحمل"] },
  { key: "calvingBodyConditionScore", labelAr: "BCS عند الولادة", required: false, kind: "number",
    aliases: ["calving bcs", "bcs velage", "nec velage", "حالة الجسم عند الولادة"] },
  { key: "bodyConditionScore", labelAr: "BCS", required: false, kind: "number", vital: true, absentColumnDefault: "3.0",
    aliases: ["bcs", "body condition", "note etat", "nec", "حالة الجسم"] },
  { key: "housingSystem", labelAr: "نظام الإيواء A1/A2/A3", required: false, kind: "housing",
    aliases: ["housing", "housing system", "systeme logement", "logement", "نظام الإيواء", "الإيواء"] },
  { key: "inseminationDate", labelAr: "تاريخ التلقيح", required: false, kind: "date",
    aliases: ["insemination date", "date insemination", "date ia", "ia date", "تاريخ التلقيح", "التلقيح"] },
  { key: "minTemperatureC", labelAr: "الحرارة الصغرى (°C)", required: false, kind: "number",
    aliases: ["temp min c", "min temperature c", "temperature min", "tmin", "الحرارة الصغرى"] },
  { key: "potential305MilkKg", labelAr: "الإنتاج الكامن 305 أيام (كغ)", required: false, kind: "number",
    aliases: ["potential 305 kg", "potential 305", "potentiel 305", "production potentielle", "الإنتاج الكامن"] },
  { key: "pregnancyStatus", labelAr: "حالة الحمل", required: false, kind: "status",
    aliases: ["pregnancy", "status", "statut", "gestante", "حالة الحمل", "الحالة"] },
  { key: "groupId", labelAr: "المجموعة", required: false, kind: "text",
    aliases: ["group", "groupe", "المجموعة", "مجموعة"] },
  { key: "notes", labelAr: "ملاحظات", required: false, kind: "text",
    aliases: ["notes", "note", "remarques", "ملاحظات"] },
]

/** ربط: حقل ← اسم عمود الملف (كما في الترويسة) */
export type ColumnMapping = Partial<Record<ImportFieldKey, string>>

function normalizeHeader(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/** اقتراح ربط تلقائي من أسماء الأعمدة؛ كل عمود يُستعمل مرة واحدة. */
export function suggestColumnMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {}
  const used = new Set<string>()
  const normalized = headers.map((h) => normalizeHeader(h))
  // مرحلتان: المطابقة الدقيقة لكل الحقول أولًا، ثم التقريبية؛
  // وإلا سرق alias عام (bcs/weight) عمودًا خاصًا (calving_bcs/delta_bw_kg)
  for (const exactPass of [true, false]) {
    for (const field of COW_IMPORT_FIELDS) {
      if (mapping[field.key]) continue
      const aliases = field.aliases.map(normalizeHeader)
      const idx = normalized.findIndex(
        (h, i) =>
          !used.has(headers[i]) &&
          (exactPass
            ? aliases.includes(h)
            : aliases.some(
                (a) => a.length >= 3 && (h.includes(a) || a.includes(h)) && h.length >= 3
              ))
      )
      if (idx >= 0) {
        mapping[field.key] = headers[idx]
        used.add(headers[idx])
      }
    }
  }
  return mapping
}

// ---------- CSV ----------

export function detectDelimiter(text: string): string {
  const firstLine = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0] ?? ""
  const candidates = [";", ",", "\t", "|"]
  let best = ","
  let bestCount = -1
  for (const candidate of candidates) {
    let count = 0
    let inQuotes = false
    for (const ch of firstLine) {
      if (ch === '"') inQuotes = !inQuotes
      else if (ch === candidate && !inQuotes) count++
    }
    if (count > bestCount) {
      bestCount = count
      best = candidate
    }
  }
  return best
}

/** Parser CSV كامل: اقتباس، "" مهربّة، أسطر داخل اقتباس، CRLF، BOM. */
export function parseCsv(text: string, delimiter?: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "")
  const delim = delimiter ?? detectDelimiter(clean)
  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let inQuotes = false
  let i = 0
  const pushCell = () => {
    row.push(cell)
    cell = ""
  }
  const pushRow = () => {
    pushCell()
    rows.push(row)
    row = []
  }
  while (i < clean.length) {
    const ch = clean[i]
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        continue
      }
      cell += ch
      i++
      continue
    }
    if (ch === '"' && cell === "") {
      inQuotes = true
      i++
    } else if (ch === delim) {
      pushCell()
      i++
    } else if (ch === "\r") {
      if (clean[i + 1] === "\n") i++
      pushRow()
      i++
    } else if (ch === "\n") {
      pushRow()
      i++
    } else {
      cell += ch
      i++
    }
  }
  if (cell !== "" || row.length > 0) pushRow()
  return rows
}

// ---------- أرقام وتواريخ محلية ----------

/**
 * رقم بفواصل محلية: "12,5" و"1 234,5" و"1.234,5" و"1,234.5"
 * و"12.5" ومسافات غير قابلة للكسر وعلامة %. فارغ = null، تالف = NaN.
 */
export function parseLocalizedNumber(raw: string): number | null {
  const trimmed = raw.replace(/[\s  ]/g, "").replace(/%$/, "")
  if (trimmed === "") return null
  let normalized = trimmed
  const hasComma = normalized.includes(",")
  const hasDot = normalized.includes(".")
  if (hasComma && hasDot) {
    // آخر فاصل هو العشري
    if (normalized.lastIndexOf(",") > normalized.lastIndexOf(".")) {
      normalized = normalized.replace(/\./g, "").replace(",", ".")
    } else {
      normalized = normalized.replace(/,/g, "")
    }
  } else if (hasComma) {
    normalized = normalized.replace(",", ".")
  }
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(normalized)) return Number.NaN
  return Number(normalized)
}

function isoFromParts(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null // تاريخ مستحيل مثل 31/02
  }
  return date.toISOString().slice(0, 10)
}

/**
 * تاريخ بصيغ متعددة → ISO (yyyy-mm-dd) أو null إن مستحيل/غير مفهوم:
 * 2026-12-20، 20/12/2026، 20-12-2026، 20.12.2026، 2026/12/20،
 * 20/12/26 (سنتان: ≥70 قرن سابق)، ورقم Excel التسلسلي (20000–80000).
 */
export function parseImportDate(raw: string): string | null {
  const trimmed = raw.trim()
  if (trimmed === "") return null

  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const serial = Number(trimmed)
    if (serial >= 20000 && serial <= 80000) {
      // Excel: اليوم 1 = 1900-01-01 مع خطأ سنة كبيسة وهمية بعد 60
      const ms = Date.UTC(1899, 11, 30) + Math.floor(serial) * 86_400_000
      return new Date(ms).toISOString().slice(0, 10)
    }
    return null
  }

  const iso = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (iso) return isoFromParts(Number(iso[1]), Number(iso[2]), Number(iso[3]))

  const dmy = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/)
  if (dmy) {
    let year = Number(dmy[3])
    if (year < 100) year += year >= 70 ? 1900 : 2000
    return isoFromParts(year, Number(dmy[2]), Number(dmy[1]))
  }
  return null
}

// ---------- قوالب الربط ----------

export interface ImportTemplate {
  id: string
  name: string
  mapping: ColumnMapping
  delimiter?: string
  createdAt: string
}

export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export const IMPORT_TEMPLATES_KEY = "commercial-import-templates-v1"

export function listImportTemplates(storage: KeyValueStorage): ImportTemplate[] {
  try {
    const raw = storage.getItem(IMPORT_TEMPLATES_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (t): t is ImportTemplate =>
        !!t && typeof t === "object" &&
        typeof (t as ImportTemplate).id === "string" &&
        typeof (t as ImportTemplate).name === "string" &&
        typeof (t as ImportTemplate).mapping === "object"
    )
  } catch {
    return []
  }
}

/** حفظ/تحديث قالب بالاسم نفسه؛ يرجع القائمة الجديدة. */
export function saveImportTemplate(
  storage: KeyValueStorage,
  template: Omit<ImportTemplate, "id" | "createdAt"> & { id?: string; createdAt?: string }
): ImportTemplate[] {
  if (!template.name.trim()) throw new RangeError("اسم القالب فارغ")
  const saved: ImportTemplate = {
    id: template.id ?? `tpl-${template.name.trim()}`,
    name: template.name.trim(),
    mapping: { ...template.mapping },
    delimiter: template.delimiter,
    createdAt: template.createdAt ?? new Date().toISOString(),
  }
  const rest = listImportTemplates(storage).filter((t) => t.name !== saved.name)
  const next = [...rest, saved]
  storage.setItem(IMPORT_TEMPLATES_KEY, JSON.stringify(next))
  return next
}

export function deleteImportTemplate(
  storage: KeyValueStorage,
  name: string
): ImportTemplate[] {
  const next = listImportTemplates(storage).filter((t) => t.name !== name)
  storage.setItem(IMPORT_TEMPLATES_KEY, JSON.stringify(next))
  return next
}

// ---------- تدقيق واستيراد ----------

export interface ImportIssue {
  /** رقم السطر في الملف (الترويسة = 1) */
  row: number
  field?: ImportFieldKey
  code:
    | "missing-required"
    | "duplicate-ear-tag"
    | "existing-ear-tag"
    | "invalid-date"
    | "future-date"
    | "date-order"
    | "invalid-number"
    | "out-of-range"
    | "invalid-status"
    | "invalid-housing"
    | "missing-vital-column"
    | "inconsistent-insemination"
    | "blank-row"
    | "blank-cell"
  message: string
  raw?: string
}

export interface ImportResult {
  /** سجلات سليمة فقط؛ غياب عمود حيوي يُعلن بتحذير مع قيمته الافتراضية، وفراغ خليته خطأ */
  cows: Cow[]
  errors: ImportIssue[]
  warnings: ImportIssue[]
  headers: string[]
  mapping: ColumnMapping
  delimiter: string | null
  stats: { totalRows: number; imported: number; rejected: number; blankRows: number }
  /** تقرير أخطاء CSV (row,field,code,message,raw) */
  errorReportCsv: string
}

export interface ImportOptions {
  /** تجاوز يدوي فوق الاقتراح التلقائي */
  mapping?: ColumnMapping
  template?: ImportTemplate
  delimiter?: string
  /** حلقات موجودة أصلًا في القطيع — تُرفض */
  existingEarTags?: Iterable<string>
  /** مرجع «اليوم» لفحص التواريخ المستقبلية (افتراضي اليوم) */
  referenceDate?: string
  /** مدة حمل المزرعة لاشتقاق الولادة المتوقعة (افتراضي 280) */
  gestationDays?: number
  idPrefix?: string
}

const NUMBER_RANGES: Partial<Record<ImportFieldKey, [number, number]>> = {
  weight: [50, 1500],
  dailyMilkProduction: [0, 80],
  milkFat: [0, 10],
  milkProtein: [0, 10],
  lactationNumber: [0, 15],
  daysInMilk: [0, 700],
  daysPregnant: [0, 320],
  bodyConditionScore: [1, 5],
  calvingBodyConditionScore: [1, 5],
  dailyWeightChangeKg: [-2, 2],
  minTemperatureC: [-10, 45],
  potential305MilkKg: [1, 20000],
}

type ParsedStatus =
  | { kind: "lactating" }
  | { kind: "dry" }
  | { kind: "pregnant" }
  | { kind: "open" }

function parseStatus(raw: string): ParsedStatus | null {
  const v = normalizeHeader(raw)
  if (["lactating", "lactation", "en lactation", "allaitante", "حلوب", "مرضعة"].includes(v))
    return { kind: "lactating" }
  if (["pregnant", "gestante", "pleine", "حامل", "عشار"].includes(v)) return { kind: "pregnant" }
  if (["dry", "tarie", "جافة", "ناشفة"].includes(v)) return { kind: "dry" }
  if (["open", "vide", "فارغة", "غير حامل", "مفتوحة"].includes(v)) return { kind: "open" }
  return null
}

function parseHousing(raw: string): HousingSystem | null {
  const v = normalizeHeader(raw)
  if (["a1", "peu de deplacements", "حركة قليلة"].includes(v)) return "A1"
  if (["a2", "stabulation libre", "free stall", "حظيرة حرة"].includes(v)) return "A2"
  if (["a3", "paturage", "grazing", "رعي"].includes(v)) return "A3"
  return null
}

function csvEscape(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export function buildErrorReportCsv(issues: ImportIssue[]): string {
  const lines = ["row,field,code,message,raw"]
  for (const issue of issues) {
    lines.push(
      [String(issue.row), issue.field ?? "", issue.code, issue.message, issue.raw ?? ""]
        .map(csvEscape)
        .join(",")
    )
  }
  return lines.join("\n")
}

/** قلب الاستيراد من صفوف جاهزة (CSV أو XLSX): أول صف ترويسة. */
export function importCowsFromRows(rows: string[][], options: ImportOptions = {}): ImportResult {
  const referenceDate = options.referenceDate ?? new Date().toISOString().slice(0, 10)
  const errors: ImportIssue[] = []
  const warnings: ImportIssue[] = []
  const cows: Cow[] = []

  const nonEmpty = rows.filter((r) => r.some((c) => c.trim() !== ""))
  if (nonEmpty.length === 0) {
    return {
      cows, errors: [{ row: 1, code: "blank-row", message: "الملف فارغ" }], warnings,
      headers: [], mapping: {}, delimiter: options.delimiter ?? null,
      stats: { totalRows: 0, imported: 0, rejected: 0, blankRows: rows.length },
      errorReportCsv: buildErrorReportCsv(errors),
    }
  }

  const headers = nonEmpty[0].map((h) => h.trim())
  const mapping: ColumnMapping = {
    ...suggestColumnMapping(headers),
    ...(options.template?.mapping ?? {}),
    ...(options.mapping ?? {}),
  }
  const columnIndex = new Map<string, number>()
  headers.forEach((h, i) => {
    if (!columnIndex.has(h)) columnIndex.set(h, i)
  })

  if (!mapping.earTag || !columnIndex.has(mapping.earTag)) {
    errors.push({
      row: 1, field: "earTag", code: "missing-required",
      message: "لم يُربط عمود رقم الحلقة — اختره يدويًا من ربط الأعمدة",
    })
    return {
      cows, errors, warnings, headers, mapping,
      delimiter: options.delimiter ?? options.template?.delimiter ?? null,
      stats: { totalRows: nonEmpty.length - 1, imported: 0, rejected: nonEmpty.length - 1, blankRows: rows.length - nonEmpty.length },
      errorReportCsv: buildErrorReportCsv(errors),
    }
  }

  // غياب عمود حيوي كليًا لا يمر صامتًا: الاستيراد القديم
  // المشروع (حلقة+حليب مثلًا) يبقى مقبولًا، لكن كل قيمة
  // افتراضية ستُستعمل تُعلن مرة واحدة على مستوى الملف.
  for (const field of COW_IMPORT_FIELDS) {
    if (field.vital && (!mapping[field.key] || !columnIndex.has(mapping[field.key]!))) {
      warnings.push({
        row: 1, field: field.key, code: "missing-vital-column",
        message: `لا عمود ${field.labelAr} في الملف — ستُستعمل القيمة الافتراضية المعلنة ${field.absentColumnDefault ?? ""} لكل الصفوف؛ أضف العمود لقيم حقيقية`,
      })
    }
  }
  if (!mapping.breed || !columnIndex.has(mapping.breed)) {
    warnings.push({
      row: 1, field: "breed", code: "missing-vital-column",
      message: "لا عمود سلالة في الملف — ستُستعمل Holstein افتراضيًا لكل الصفوف",
    })
  }
  if (!mapping.pregnancyStatus || !columnIndex.has(mapping.pregnancyStatus)) {
    warnings.push({
      row: 1, field: "pregnancyStatus", code: "missing-vital-column",
      message: "لا عمود حالة في الملف — تُستنتج الحالة من أيام الحمل فقط (حامل إن >0 وإلا مفتوحة)",
    })
  }

  const existing = new Set(
    [...(options.existingEarTags ?? [])].map((t) => t.trim().toLowerCase())
  )
  const seenInFile = new Map<string, number>()
  let rejected = 0
  let blankRows = rows.length - nonEmpty.length

  for (let r = 1; r < nonEmpty.length; r++) {
    const cells = nonEmpty[r]
    const rowNumber = r + 1
    if (cells.every((c) => c.trim() === "")) {
      blankRows++
      continue
    }
    const rowErrors: ImportIssue[] = []
    const get = (key: ImportFieldKey): string => {
      const header = mapping[key]
      if (!header) return ""
      const idx = columnIndex.get(header)
      return idx === undefined ? "" : (cells[idx] ?? "").trim()
    }

    const earTag = get("earTag")
    if (!earTag) {
      rowErrors.push({ row: rowNumber, field: "earTag", code: "missing-required", message: "رقم الحلقة فارغ" })
    } else {
      const norm = earTag.toLowerCase()
      if (seenInFile.has(norm)) {
        rowErrors.push({
          row: rowNumber, field: "earTag", code: "duplicate-ear-tag", raw: earTag,
          message: `حلقة مكررة في الملف (أول ظهور سطر ${seenInFile.get(norm)})`,
        })
      } else if (existing.has(norm)) {
        rowErrors.push({
          row: rowNumber, field: "earTag", code: "existing-ear-tag", raw: earTag,
          message: "الحلقة موجودة أصلًا في القطيع",
        })
      } else {
        seenInFile.set(norm, rowNumber)
      }
    }

    // الحالة تُقرأ قبل الحقول: فراغ TB/TP خطأ للحلوب
    // ومقبول بتحذير للجافة (لا حليب يُقاس)، وstatus=lactating
    // يحدد animalCategory وpregnancyStatus من أيام الحمل.
    const rawStatus = get("pregnancyStatus")
    const parsedStatus = rawStatus ? parseStatus(rawStatus) : null
    if (rawStatus && !parsedStatus) {
      rowErrors.push({ row: rowNumber, field: "pregnancyStatus", code: "invalid-status", raw: rawStatus, message: `حالة غير معروفة: «${rawStatus}» (المقبول: lactating/dry/pregnant/open أو مقابلاتها)` })
    }
    const isDryRow = parsedStatus?.kind === "dry"

    const numbers = new Map<ImportFieldKey, number>()
    const dates = new Map<ImportFieldKey, string>()
    let housingSystem: HousingSystem | undefined
    for (const field of COW_IMPORT_FIELDS) {
      if (field.key === "earTag") continue
      const raw = get(field.key)
      if (!mapping[field.key]) continue
      if (raw === "") {
        const dryMilkComponent =
          isDryRow && (field.key === "milkFat" || field.key === "milkProtein")
        if (field.vital && !dryMilkComponent) {
          // عمود حيوي موجود وخلية فارغة: لا استبدال صامت
          // بقيمة افتراضية تقود العليقة — الصف يُرفض صراحة
          rowErrors.push({
            row: rowNumber, field: field.key, code: "missing-required",
            message: `خلية فارغة في حقل حيوي: ${field.labelAr} — املأها أو احذف العمود كليًا (عندها تُعلن القيمة الافتراضية بتحذير)`,
          })
        } else if (
          [
            "calvingBodyConditionScore",
            "housingSystem",
            "inseminationDate",
            "dailyWeightChangeKg",
            "minTemperatureC",
            "potential305MilkKg",
            "daysPregnant",
            "groupId",
            "notes",
          ].includes(field.key)
        ) {
          // حقل إثرائي اختياري فارغ = غير مسجل (undefined)
          // بلا قيمة افتراضية وبلا إغراق تحذيرات
          continue
        } else {
          warnings.push({
            row: rowNumber, field: field.key, code: "blank-cell",
            message: dryMilkComponent
              ? `خلية فارغة: ${field.labelAr} لجافة بلا حليب — سُجلت 0 صراحة لا قيمة افتراضية`
              : field.key === "breed"
                ? "خلية سلالة فارغة — ستُستعمل Holstein افتراضيًا لهذا الصف"
                : field.key === "name"
                  ? "خلية اسم فارغة — سيُستعمل رقم الحلقة اسمًا لهذا الصف"
                  : `خلية فارغة: ${field.labelAr} — يبقى الحقل غير مسجل دون قيمة افتراضية`,
          })
        }
        continue
      }
      if (field.kind === "number") {
        const value = parseLocalizedNumber(raw)
        if (value === null || Number.isNaN(value)) {
          rowErrors.push({ row: rowNumber, field: field.key, code: "invalid-number", raw, message: `رقم غير صالح في ${field.labelAr}: «${raw}»` })
          continue
        }
        const range = NUMBER_RANGES[field.key]
        if (range && (value < range[0] || value > range[1])) {
          rowErrors.push({ row: rowNumber, field: field.key, code: "out-of-range", raw, message: `${field.labelAr} خارج المدى المعقول ${range[0]}–${range[1]}: ${value}` })
          continue
        }
        numbers.set(field.key, value)
      } else if (field.kind === "date") {
        const iso = parseImportDate(raw)
        if (!iso) {
          rowErrors.push({ row: rowNumber, field: field.key, code: "invalid-date", raw, message: `تاريخ مستحيل أو غير مفهوم في ${field.labelAr}: «${raw}»` })
          continue
        }
        if (field.key !== "calvingDate" && iso > referenceDate) {
          rowErrors.push({ row: rowNumber, field: field.key, code: "future-date", raw, message: `${field.labelAr} في المستقبل: ${iso}` })
          continue
        }
        dates.set(field.key, iso)
      } else if (field.kind === "housing") {
        const parsed = parseHousing(raw)
        if (!parsed) {
          rowErrors.push({ row: rowNumber, field: field.key, code: "invalid-housing", raw, message: `نظام إيواء غير معروف: «${raw}» (المقبول A1/A2/A3)` })
        } else {
          housingSystem = parsed
        }
      }
    }

    const birth = dates.get("birthDate")
    const lastCalving = dates.get("lastCalvingDate")
    if (birth && lastCalving && lastCalving <= birth) {
      rowErrors.push({ row: rowNumber, field: "lastCalvingDate", code: "date-order", message: "آخر ولادة قبل تاريخ الميلاد أو مساوية له" })
    }
    if (birth) {
      const ageYears = (Date.parse(referenceDate) - Date.parse(birth)) / (365.25 * 86_400_000)
      if (ageYears > 25) {
        rowErrors.push({ row: rowNumber, field: "birthDate", code: "out-of-range", raw: birth, message: `عمر غير معقول (${ageYears.toFixed(1)} سنة) — تحقق من صيغة التاريخ` })
      }
    }

    const gestationDays = numbers.get("daysPregnant")
    let status: Cow["pregnancyStatus"] = "open"
    let animalCategory: Cow["animalCategory"]
    if (parsedStatus?.kind === "dry") {
      status = "dry"
      animalCategory = "dryCow"
    } else if (parsedStatus?.kind === "lactating") {
      animalCategory = "lactatingCow"
      status = (gestationDays ?? 0) > 0 ? "pregnant" : "open"
    } else if (parsedStatus?.kind === "pregnant") {
      status = "pregnant"
    } else if (parsedStatus?.kind === "open") {
      status = "open"
    } else if ((gestationDays ?? 0) > 0) {
      status = "pregnant"
    }

    // TB/TP للحلوب المنتجة: مدى فيزيولوجي 1.5–9% (نفس
    // تحقق الإدخال اليدوي)؛ الصفر/الكسر العشري خطأ صريح
    const milkKg = numbers.get("dailyMilkProduction")
    if (!isDryRow && (milkKg ?? 0) > 0) {
      for (const key of ["milkFat", "milkProtein"] as const) {
        const value = numbers.get(key)
        if (value !== undefined && (value < 1.5 || value > 9)) {
          rowErrors.push({
            row: rowNumber, field: key, code: "out-of-range", raw: String(value),
            message: `${key === "milkFat" ? "الدهن TB" : "البروتين TP"} خارج المدى الفيزيولوجي 1.5–9% لحلوب منتجة: ${value}`,
          })
        }
      }
    }

    // التلقيح: يُحفظ تاريخه كما هو ولا يُستنتج منه حمل
    // مؤكد وحده (نفس قاعدة أحداث الحظيرة)، ويُحذَّر صراحة
    // عند تعارضه مع أيام الحمل بأكثر من 14 يومًا. بعد
    // توحيد مدة الحمل (280 افتراضيًا من إعداد المزرعة)
    // يُشتق تاريخ الولادة المتوقع = تلقيح + مدة الحمل
    // ويُكتب في calvingDate عند غيابه وحمل مؤكد/جافة
    // واتساق التلقيح مع gestation_days، فلا إزاحة.
    const inseminationDate = dates.get("inseminationDate")
    let expectedCalving = dates.get("calvingDate")
    if (inseminationDate) {
      if (birth && inseminationDate <= birth) {
        rowErrors.push({ row: rowNumber, field: "inseminationDate", code: "date-order", raw: inseminationDate, message: "تاريخ التلقيح قبل تاريخ الميلاد أو مساوٍ له" })
      }
      const impliedGestation = Math.round(
        (Date.parse(referenceDate) - Date.parse(inseminationDate)) / 86_400_000
      )
      if (gestationDays !== undefined && Math.abs(impliedGestation - gestationDays) > 14) {
        warnings.push({
          row: rowNumber, field: "inseminationDate", code: "inconsistent-insemination", raw: inseminationDate,
          message: `تعارض تلقيح/حمل: التلقيح ${inseminationDate} يوحي بـ${impliedGestation} يوم حمل عند ${referenceDate} مقابل gestation_days=${gestationDays} — بقيت القيمتان كما أُدخلتا، راجعهما`,
        })
      }
      if (
        !expectedCalving &&
        (status === "pregnant" || status === "dry") &&
        (gestationDays === undefined ||
          Math.abs(impliedGestation - gestationDays) <= 14)
      ) {
        expectedCalving = expectedCalvingFromInsemination(
          inseminationDate,
          options.gestationDays ?? DEFAULT_GESTATION_DAYS
        )
      }
      if (status === "open" && (gestationDays ?? 0) === 0) {
        warnings.push({
          row: rowNumber, field: "inseminationDate", code: "inconsistent-insemination", raw: inseminationDate,
          message: "تاريخ تلقيح مسجل دون حمل مؤكد — حُفظ التاريخ وبقيت الحالة مفتوحة حتى تأكيد الحمل",
        })
      }
    }

    if (rowErrors.length > 0) {
      errors.push(...rowErrors)
      rejected++
      continue
    }

    cows.push({
      id: `${options.idPrefix ?? "imported"}-${earTag}`,
      name: get("name") || earTag,
      earTag,
      breed: get("breed") || "Holstein",
      birthDate: birth ?? "",
      weight: numbers.get("weight") ?? 650,
      lactationNumber: Math.round(numbers.get("lactationNumber") ?? 1),
      daysInMilk: Math.round(numbers.get("daysInMilk") ?? 0),
      dailyMilkProduction: numbers.get("dailyMilkProduction") ?? 0,
      milkFat: numbers.get("milkFat") ?? (isDryRow && mapping.milkFat ? 0 : 4),
      milkProtein: numbers.get("milkProtein") ?? (isDryRow && mapping.milkProtein ? 0 : 3.2),
      bodyConditionScore: numbers.get("bodyConditionScore") ?? 3,
      pregnancyStatus: status,
      animalCategory,
      daysPregnant: gestationDays,
      calvingDate: expectedCalving,
      lastCalvingDate: lastCalving,
      inseminationDate,
      housingSystem,
      calvingBodyConditionScore: numbers.get("calvingBodyConditionScore"),
      dailyWeightChangeKg: numbers.get("dailyWeightChangeKg"),
      minTemperatureC: numbers.get("minTemperatureC"),
      potential305MilkKg: numbers.get("potential305MilkKg"),
      groupId: get("groupId") || undefined,
      notes: get("notes") || undefined,
    })
  }

  return {
    cows, errors, warnings, headers, mapping,
    delimiter: options.delimiter ?? options.template?.delimiter ?? null,
    stats: { totalRows: nonEmpty.length - 1, imported: cows.length, rejected, blankRows },
    errorReportCsv: buildErrorReportCsv([...errors, ...warnings]),
  }
}

export function importCowsCsv(text: string, options: ImportOptions = {}): ImportResult {
  const delimiter = options.delimiter ?? options.template?.delimiter ?? detectDelimiter(text)
  return importCowsFromRows(parseCsv(text, delimiter), { ...options, delimiter })
}

// ---------- XLSX خفيف بلا مكتبة ----------

interface ZipEntry {
  name: string
  method: number
  compressedSize: number
  localOffset: number
}

function readZipEntries(view: DataView, bytes: Uint8Array): ZipEntry[] {
  // EOCD: توقيع 0x06054b50 من النهاية
  let eocd = -1
  for (let i = bytes.length - 22; i >= 0 && i >= bytes.length - 22 - 65536; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new RangeError("ملف XLSX غير صالح: لا نهاية ZIP")
  const count = view.getUint16(eocd + 10, true)
  let offset = view.getUint32(eocd + 16, true)
  const decoder = new TextDecoder()
  const entries: ZipEntry[] = []
  for (let n = 0; n < count; n++) {
    if (view.getUint32(offset, true) !== 0x02014b50) break
    const method = view.getUint16(offset + 10, true)
    const compressedSize = view.getUint32(offset + 20, true)
    const nameLen = view.getUint16(offset + 28, true)
    const extraLen = view.getUint16(offset + 30, true)
    const commentLen = view.getUint16(offset + 32, true)
    const localOffset = view.getUint32(offset + 42, true)
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLen))
    entries.push({ name, method, compressedSize, localOffset })
    offset += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

async function inflateEntry(
  view: DataView,
  bytes: Uint8Array,
  entry: ZipEntry
): Promise<Uint8Array> {
  const nameLen = view.getUint16(entry.localOffset + 26, true)
  const extraLen = view.getUint16(entry.localOffset + 28, true)
  const start = entry.localOffset + 30 + nameLen + extraLen
  const data = bytes.subarray(start, start + entry.compressedSize)
  if (entry.method === 0) return data
  if (entry.method !== 8) throw new RangeError(`ضغط XLSX غير مدعوم: method ${entry.method}`)
  if (typeof DecompressionStream === "undefined") {
    throw new RangeError("هذا المتصفح لا يدعم فك XLSX — احفظ الملف CSV واستورده")
  }
  const stream = new Blob([data as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

function xmlUnescape(value: string): string {
  return value
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, "&")
}

function columnIndexFromRef(ref: string): number {
  let index = 0
  for (const ch of ref) {
    if (ch < "A" || ch > "Z") break
    index = index * 26 + (ch.charCodeAt(0) - 64)
  }
  return index - 1
}

/**
 * قراءة الورقة الأولى من XLSX إلى صفوف نصية بلا مكتبة خارجية.
 * حدود: قيم مخزنة فقط (الصيغ بقيمتها المحفوظة)، لا تنسيقات؛
 * التواريخ تبقى أرقام Excel التسلسلية ويُفسّرها المستورد.
 */
export async function parseXlsxRows(buffer: ArrayBuffer): Promise<string[][]> {
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  const entries = readZipEntries(view, bytes)
  const byName = new Map(entries.map((e) => [e.name, e]))
  const decoder = new TextDecoder()
  const readText = async (name: string): Promise<string | null> => {
    const entry = byName.get(name)
    if (!entry) return null
    return decoder.decode(await inflateEntry(view, bytes, entry))
  }

  const sharedXml = await readText("xl/sharedStrings.xml")
  const shared: string[] = []
  if (sharedXml) {
    for (const si of sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
      const parts = [...si[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => xmlUnescape(m[1]))
      shared.push(parts.join(""))
    }
  }

  const sheetName =
    [...byName.keys()].find((n) => /^xl\/worksheets\/sheet1\.xml$/.test(n)) ??
    [...byName.keys()].find((n) => /^xl\/worksheets\/.+\.xml$/.test(n))
  if (!sheetName) throw new RangeError("ملف XLSX بلا ورقة عمل")
  const sheetXml = await readText(sheetName)
  if (!sheetXml) throw new RangeError("تعذّرت قراءة ورقة XLSX")

  const rows: string[][] = []
  for (const rowMatch of sheetXml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = []
    for (const cellMatch of rowMatch[1].matchAll(/<c\s+([^>]*)>([\s\S]*?)<\/c>|<c\s+([^>]*)\/>/g)) {
      const attrs = cellMatch[1] ?? cellMatch[3] ?? ""
      const inner = cellMatch[2] ?? ""
      const ref = attrs.match(/r="([A-Z]+\d+)"/)?.[1] ?? ""
      const type = attrs.match(/t="([^"]+)"/)?.[1] ?? "n"
      const rawValue = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? ""
      let value = ""
      if (type === "s") value = shared[Number(rawValue)] ?? ""
      else if (type === "inlineStr") {
        value = [...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)]
          .map((m) => xmlUnescape(m[1]))
          .join("")
      } else value = xmlUnescape(rawValue)
      const idx = ref ? columnIndexFromRef(ref) : cells.length
      while (cells.length <= idx) cells.push("")
      cells[idx] = value
    }
    rows.push(cells)
  }
  return rows
}

export async function importCowsXlsx(
  buffer: ArrayBuffer,
  options: ImportOptions = {}
): Promise<ImportResult> {
  return importCowsFromRows(await parseXlsxRows(buffer), options)
}
