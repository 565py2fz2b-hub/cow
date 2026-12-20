// ==========================================
// بند P1-11: صلاحيات مدير/مشغّل بـPIN محلي
//
// حدود موثقة صراحة (ليست أمانًا حقيقيًا):
// - التطبيق محلي (localStorage) بلا خادم: الـPIN رادع عملي
//   ضد عبث العامل اليومي، لا حماية ضد من يملك الجهاز أو
//   يفتح أدوات المتصفح/يمسح التخزين — ذاك يستطيع تجاوزه.
// - التجزئة هنا (cyrb53 مملّحة) تخفي الـPIN عن العين فقط؛
//   PIN قصير قابل للتخمين نظريًا، فلا يُستعمل كلمةَ سر لأي
//   حساب آخر، ولا يحمي بيانات حساسة خارج الجهاز.
// - نسيان PIN المدير = مسح بيانات الموقع من المتصفح
//   (يفقد البيانات المحلية ما لم توجد نسخة احتياطية P0).
// - الحماية الحقيقية لاحقًا تتطلب حسابات خادم (خارج P1).
// ==========================================

export type Role = "manager" | "operator"

export type Permission =
  // مسموح للمشغّل (عمل الحظيرة اليومي فقط)
  | "mixingSheet.view"
  | "alerts.view"
  | "headCount.edit"
  | "moisture.edit"
  | "refusals.edit"
  // للمدير فقط
  | "ration.edit"
  | "cows.edit"
  | "herdEvents.record"
  | "feeds.edit"
  | "prices.edit"
  | "settings.edit"
  | "backup.export"
  | "backup.import"
  | "reports.view"
  | "roles.manage"

export const OPERATOR_PERMISSIONS: readonly Permission[] = [
  "mixingSheet.view",
  "alerts.view",
  "headCount.edit",
  "moisture.edit",
  "refusals.edit",
] as const

export const ALL_PERMISSIONS: readonly Permission[] = [
  ...OPERATOR_PERMISSIONS,
  "ration.edit",
  "cows.edit",
  "herdEvents.record",
  "feeds.edit",
  "prices.edit",
  "settings.edit",
  "backup.export",
  "backup.import",
  "reports.view",
  "roles.manage",
] as const

export const ROLE_LABELS_AR: Record<Role, string> = {
  manager: "مدير",
  operator: "مشغّل",
}

export const PERMISSION_LABELS_AR: Record<Permission, string> = {
  "mixingSheet.view": "عرض ورقة الخلط",
  "alerts.view": "عرض التنبيهات",
  "headCount.edit": "تعديل عدد الرؤوس",
  "moisture.edit": "تعديل رطوبة/مادة جافة السيلاج",
  "refusals.edit": "تعديل نسبة المرفوضات",
  "ration.edit": "تعديل العلائق",
  "cows.edit": "تعديل بيانات الأبقار",
  "herdEvents.record": "تسجيل أحداث القطيع",
  "feeds.edit": "تعديل مكتبة الأعلاف",
  "prices.edit": "تعديل الأسعار",
  "settings.edit": "تعديل الإعدادات",
  "backup.export": "تصدير نسخة احتياطية",
  "backup.import": "استيراد نسخة احتياطية",
  "reports.view": "عرض التقارير والاقتصاديات",
  "roles.manage": "إدارة الصلاحيات والـPIN",
}

export const ROLE_LIMITATIONS_AR: readonly string[] = [
  "الـPIN محلي على هذا الجهاز/المتصفح فقط، وليس حسابًا على خادم ولا يزامن بين الأجهزة",
  "من يملك الجهاز يستطيع تجاوز الـPIN من أدوات المتصفح أو مسح التخزين — هو رادع ضد العبث اليومي لا حماية ضد مالك الجهاز",
  "المشغّل يرى ورقة الخلط والتنبيهات ويعدّل الرؤوس والرطوبة والمرفوضات فقط؛ الأسعار والعلائق والبيانات للمدير",
  "نسيان PIN المدير يعني مسح بيانات الموقع (مع فقدان البيانات المحلية بلا نسخة احتياطية) — احتفظ بنسخة P0 الاحتياطية",
] as const

export function permissionsFor(role: Role): readonly Permission[] {
  return role === "manager" ? ALL_PERMISSIONS : OPERATOR_PERMISSIONS
}

export function can(role: Role, permission: Permission): boolean {
  return permissionsFor(role).includes(permission)
}

/** يرمي برسالة عربية واضحة — تستدعيه الواجهة قبل أي إجراء. */
export function assertCan(role: Role, permission: Permission): void {
  if (!can(role, permission)) {
    throw new RangeError(
      `صلاحية غير كافية: «${PERMISSION_LABELS_AR[permission]}» للمدير فقط (الدور الحالي: ${ROLE_LABELS_AR[role]})`
    )
  }
}

// ---------- PIN محلي ----------

export const PIN_MIN_LENGTH = 4
export const PIN_MAX_LENGTH = 6

export function isValidPinFormat(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_MIN_LENGTH},${PIN_MAX_LENGTH}}$`).test(pin)
}

export function assertPinFormat(pin: string): void {
  if (!isValidPinFormat(pin)) {
    throw new RangeError(
      `الـPIN يجب أن يكون ${PIN_MIN_LENGTH}–${PIN_MAX_LENGTH} أرقام فقط`
    )
  }
}

/** cyrb53 — تجزئة خفيفة لإخفاء الـPIN محليًا (انظر الحدود أعلاه). */
function cyrb53(text: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed
  let h2 = 0x41c6ce57 ^ seed
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return 4294967296 * (2097151 & h2) + (h1 >>> 0)
}

export function hashPin(pin: string, salt: string): string {
  assertPinFormat(pin)
  const a = cyrb53(`${salt}:${pin}`, 1).toString(16)
  const b = cyrb53(`${pin}:${salt}`, 2).toString(16)
  return `${a}-${b}`
}

export interface PinRecord {
  role: Role
  salt: string
  hash: string
  createdAt: string
}

function randomSalt(): string {
  // ملح محلي فقط؛ Math.random كافٍ لغرض الإخفاء الموثق أعلاه
  return Math.random().toString(36).slice(2, 10) +
    Math.random().toString(36).slice(2, 10)
}

export function createPinRecord(
  role: Role,
  pin: string,
  options: { salt?: string; now?: Date } = {}
): PinRecord {
  assertPinFormat(pin)
  const salt = options.salt ?? randomSalt()
  return {
    role,
    salt,
    hash: hashPin(pin, salt),
    createdAt: (options.now ?? new Date()).toISOString(),
  }
}

export function verifyPin(record: PinRecord, pin: string): boolean {
  if (!isValidPinFormat(pin)) return false
  const candidate = hashPin(pin, record.salt)
  // مقارنة بطول ثابت قدر الإمكان (لا تسريب موضع الاختلاف)
  let diff = candidate.length ^ record.hash.length
  const length = Math.max(candidate.length, record.hash.length)
  for (let i = 0; i < length; i++) {
    diff |= (candidate.charCodeAt(i) || 0) ^ (record.hash.charCodeAt(i) || 0)
  }
  return diff === 0
}

// ---------- جلسة محلية ----------

export interface RoleSession {
  role: Role
  startedAt: string
  /** انتهاء الجلسة ISO؛ غيابه = حتى إغلاق/تبديل يدوي */
  expiresAt?: string
}

export const DEFAULT_SESSION_TTL_MINUTES = 12 * 60

export function createSession(
  role: Role,
  options: { now?: Date; ttlMinutes?: number } = {}
): RoleSession {
  const now = options.now ?? new Date()
  const ttl = options.ttlMinutes ?? DEFAULT_SESSION_TTL_MINUTES
  if (!Number.isFinite(ttl) || ttl <= 0) {
    throw new RangeError(`مدة الجلسة يجب أن تكون > 0 دقيقة (وصلت: ${ttl})`)
  }
  return {
    role,
    startedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + ttl * 60_000).toISOString(),
  }
}

export function isSessionValid(
  session: RoleSession | null | undefined,
  now: Date = new Date()
): boolean {
  if (!session) return false
  if (!session.expiresAt) return true
  const expires = new Date(session.expiresAt).getTime()
  return Number.isFinite(expires) && now.getTime() < expires
}

/**
 * فتح جلسة بـPIN: يتحقق من السجل الخاص بالدور المطلوب.
 * بلا سجل PIN للدور = مرفوض (لا دخول افتراضي صامت).
 */
export function unlockSession(
  records: PinRecord[],
  role: Role,
  pin: string,
  options: { now?: Date; ttlMinutes?: number } = {}
): RoleSession {
  const record = records.find((r) => r.role === role)
  if (!record) {
    throw new RangeError(
      `لا PIN مضبوط لدور ${ROLE_LABELS_AR[role]} بعد — يضبطه المدير أولًا`
    )
  }
  if (!verifyPin(record, pin)) {
    throw new RangeError(`PIN غير صحيح لدور ${ROLE_LABELS_AR[role]}`)
  }
  return createSession(role, options)
}
