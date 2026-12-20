import type {
  AnimalCategory,
  Cow,
} from "@/types"

// ==========================================
// بحث وفلترة وترتيب وترقيم جداول القطيع (P1-14):
// دوال نقية لا تعدّل المدخلات، تصلح لأي جدول
// (أبقار، أعلاف، علائق) ولقطعان 200–1000 رأس:
// البحث/الفلترة/الترتيب خطي أو n·log n على
// مصفوفة في الذاكرة، والترقيم يقطع الصفحة
// المعروضة فقط فلا تُرسم 1000 صف دفعة واحدة.
// قياسات الأداء والحدّ الموثّق: docs/commercial-p1-performance.md
// ==========================================

/**
 * تطبيع نص البحث: أحرف صغيرة، إزالة علامات
 * التشكيل اللاتينية والعربية والتطويل، وتوحيد
 * صور الألف والياء والتاء المربوطة حتى يجد
 * البحث «سيلاج» و«ensilage» و«ENSILAGE» بنفس
 * الطريقة دون حساسية لصورة الحرف.
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // علامات لاتينية مركّبة
    .replace(/[\u064b-\u065f\u0670]/g, "") // تشكيل عربي
    .replace(/ـ/g, "") // تطويل
    .replace(/[إأآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
}

/**
 * بحث نصي: كل كلمات الاستعلام يجب أن تظهر
 * (AND) في أيٍّ من حقول الصف. استعلام فارغ
 * يعيد كل الصفوف. لا يعدّل المصفوفة الأصلية.
 */
export function searchRows<T>(
  rows: readonly T[],
  query: string,
  getSearchableValues: (
    row: T
  ) => readonly (string | number | null | undefined)[]
): T[] {
  const tokens = normalizeSearchText(query)
    .split(" ")
    .filter(Boolean)
  if (tokens.length === 0) return [...rows]
  return rows.filter((row) => {
    const haystack = normalizeSearchText(
      getSearchableValues(row)
        .filter(
          (value) =>
            value !== null && value !== undefined
        )
        .join(" ")
    )
    return tokens.every((token) =>
      haystack.includes(token)
    )
  })
}

export type SortDirection = "asc" | "desc"

/**
 * ترتيب مستقر غير معدِّل: الأرقام رقميًا،
 * والنصوص بترتيب طبيعي واعٍ بالأرقام
 * (حلقة 9 قبل 10)، والقيم الغائبة أخيرًا
 * في الاتجاهين حتى لا تتصدر الصفوف الناقصة.
 */
export function sortRows<T>(
  rows: readonly T[],
  getSortValue: (
    row: T
  ) => string | number | null | undefined,
  direction: SortDirection = "asc"
): T[] {
  const sign = direction === "desc" ? -1 : 1
  return [...rows].sort((a, b) => {
    const va = getSortValue(a)
    const vb = getSortValue(b)
    const aMissing =
      va === null ||
      va === undefined ||
      (typeof va === "number" && !Number.isFinite(va))
    const bMissing =
      vb === null ||
      vb === undefined ||
      (typeof vb === "number" && !Number.isFinite(vb))
    if (aMissing && bMissing) return 0
    if (aMissing) return 1
    if (bMissing) return -1
    if (typeof va === "number" && typeof vb === "number") {
      return sign * (va - vb)
    }
    return (
      sign *
      String(va).localeCompare(String(vb), undefined, {
        numeric: true,
        sensitivity: "base",
      })
    )
  })
}

export interface PageResult<T> {
  items: T[]
  /** رقم الصفحة الفعلي بعد الحصر (يبدأ من 1) */
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
  hasPreviousPage: boolean
  hasNextPage: boolean
  /** فهرس أول عنصر في الصفحة (0-based)، -1 عند الفراغ */
  startIndex: number
  /** فهرس آخر عنصر في الصفحة (0-based)، -1 عند الفراغ */
  endIndex: number
}

export const DEFAULT_PAGE_SIZE = 25
export const MAX_PAGE_SIZE = 200

/**
 * ترقيم صفحات متسامح مع مدخلات الواجهة:
 * صفحة خارج المدى تُحصر لأقرب صفحة صالحة،
 * وحجم الصفحة يُحصر بين 1 و200، والقيم غير
 * الصالحة ترجع للافتراضي بدل كسر الجدول.
 */
export function paginate<T>(
  rows: readonly T[],
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE
): PageResult<T> {
  const safePageSize = Number.isFinite(pageSize)
    ? Math.min(
        MAX_PAGE_SIZE,
        Math.max(1, Math.floor(pageSize))
      )
    : DEFAULT_PAGE_SIZE
  const totalItems = rows.length
  const totalPages = Math.max(
    1,
    Math.ceil(totalItems / safePageSize)
  )
  const safePage = Number.isFinite(page)
    ? Math.min(
        totalPages,
        Math.max(1, Math.floor(page))
      )
    : 1
  const start = (safePage - 1) * safePageSize
  const items = rows.slice(start, start + safePageSize)
  return {
    items,
    page: safePage,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    hasPreviousPage: safePage > 1,
    hasNextPage: safePage < totalPages,
    startIndex: items.length > 0 ? start : -1,
    endIndex:
      items.length > 0 ? start + items.length - 1 : -1,
  }
}

export type HerdSortKey =
  | "name"
  | "earTag"
  | "breed"
  | "weight"
  | "lactationNumber"
  | "daysInMilk"
  | "dailyMilkProduction"
  | "milkFat"
  | "milkProtein"
  | "bodyConditionScore"
  | "birthDate"

export interface HerdQueryOptions {
  /** بحث في الاسم والحلقة والسلالة والمجموعة والملاحظات */
  search?: string
  /** معرّف مجموعة الإنتاج؛ null = بلا مجموعة فقط */
  groupId?: string | null
  category?: AnimalCategory
  pregnancyStatus?: Cow["pregnancyStatus"]
  healthStatus?: Cow["healthStatus"]
  /** سلالة مطابقة دون حساسية لحالة الأحرف */
  breed?: string
  minMilkLiters?: number
  maxMilkLiters?: number
  minDaysInMilk?: number
  maxDaysInMilk?: number
  minBodyConditionScore?: number
  maxBodyConditionScore?: number
  sortBy?: HerdSortKey
  sortDirection?: SortDirection
  page?: number
  pageSize?: number
}

export interface HerdQueryResult extends PageResult<Cow> {
  /** عدد الرؤوس قبل أي بحث/فلترة */
  herdSize: number
}

function inRange(
  value: number,
  min: number | undefined,
  max: number | undefined
): boolean {
  if (!Number.isFinite(value)) return false
  if (min !== undefined && value < min) return false
  if (max !== undefined && value > max) return false
  return true
}

/**
 * استعلام جدول القطيع كاملًا: بحث ← فلترة ←
 * ترتيب ← ترقيم. نقي: لا يعدّل مصفوفة الأبقار
 * ولا كائناتها، فيصلح داخل useMemo مباشرة.
 */
export function queryHerd(
  cows: readonly Cow[],
  options: HerdQueryOptions = {}
): HerdQueryResult {
  let rows: Cow[] = [...cows]

  if (options.search) {
    rows = searchRows(rows, options.search, (cow) => [
      cow.name,
      cow.earTag,
      cow.id,
      cow.breed,
      cow.groupId,
      cow.notes,
    ])
  }

  rows = rows.filter((cow) => {
    if (
      options.groupId !== undefined &&
      (cow.groupId ?? null) !== options.groupId
    ) {
      return false
    }
    if (
      options.category !== undefined &&
      cow.animalCategory !== options.category
    ) {
      return false
    }
    if (
      options.pregnancyStatus !== undefined &&
      cow.pregnancyStatus !== options.pregnancyStatus
    ) {
      return false
    }
    if (
      options.healthStatus !== undefined &&
      cow.healthStatus !== options.healthStatus
    ) {
      return false
    }
    if (
      options.breed !== undefined &&
      normalizeSearchText(cow.breed) !==
        normalizeSearchText(options.breed)
    ) {
      return false
    }
    return (
      inRange(
        cow.dailyMilkProduction,
        options.minMilkLiters,
        options.maxMilkLiters
      ) &&
      inRange(
        cow.daysInMilk,
        options.minDaysInMilk,
        options.maxDaysInMilk
      ) &&
      inRange(
        cow.bodyConditionScore,
        options.minBodyConditionScore,
        options.maxBodyConditionScore
      )
    )
  })

  if (options.sortBy) {
    const key = options.sortBy
    rows = sortRows(
      rows,
      (cow) => cow[key],
      options.sortDirection ?? "asc"
    )
  }

  return {
    ...paginate(rows, options.page, options.pageSize),
    herdSize: cows.length,
  }
}
