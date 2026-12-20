import type { CurrencyCode, FeedIngredient } from "@/types"
import { kgMsToKgBrut, pricePerKgBrut } from "./as-fed"

// ==========================================
// P1-8: تعدد العملاء/المزارع وأرشيف نسخ العلائق
// التسلسل: عميل → مزرعة → مجموعة → نسخة عليقة مؤرخة.
// النسخة Snapshot مجمّدة وقت الاعتماد: تُنسخ أسعار الأعلاف
// وتحاليلها (UFL/PDI/NDF/معادن/دفعة مخبر) نسخًا عميقًا وتُجمَّد،
// فتغيّر المكتبة لاحقًا لا يغيّر التاريخ ولا المقارنات.
// الأساس MS كما في بقية التطبيق: kgMsPerHead وprice €/kg MS.
// ==========================================

export interface CommercialClient {
  id: string
  name: string
  contact?: string
  createdAt: string
}

export interface CommercialFarm {
  id: string
  clientId: string
  name: string
  location?: string
  createdAt: string
}

export interface CommercialGroup {
  id: string
  farmId: string
  name: string
  headCount: number
  /** ربط اختياري بمجموعة إنتاج التطبيق الحالية */
  productionGroupId?: string
  createdAt: string
}

/** تحليل العلف كما كان وقت اعتماد النسخة (لا مرجع حي للمكتبة). */
export interface FeedAnalysisSnapshot {
  dryMatterPct: number
  crudeProteinPct: number
  digestibleProteinGPerKgMs: number
  pdinGPerKgMs?: number
  uflPerKgMs: number
  ufvPerKgMs: number
  ndfPct: number
  adfPct: number
  calciumGPerKgMs: number
  phosphorusGPerKgMs: number
  magnesiumGPerKgMs: number
  potassiumGPerKgMs: number
  sodiumGPerKgMs: number
  chlorideGPerKgMs?: number
  sulfurGPerKgMs?: number
  labAnalysis?: boolean
  analysisDate?: string
  labName?: string
  lotCode?: string
}

export interface RationVersionComponent {
  feedId: string
  feedName: string
  kgMsPerHeadPerDay: number
  kgBrutPerHeadPerDay: number
  pricePerKgMs: number
  pricePerKgBrut: number
  costPerHeadPerDay: number
  analysis: FeedAnalysisSnapshot
}

export interface RationVersionTotals {
  kgMsPerHeadPerDay: number
  kgBrutPerHeadPerDay: number
  costPerHeadPerDay: number
  milkIncomePerHeadPerDay: number
  /** دخل فوق تكلفة العلف IOFC للرأس/يوم */
  iofcPerHeadPerDay: number
  iofcGroupPerDay: number
  feedCostGroupPerDay: number
}

export interface RationVersion {
  id: string
  clientId: string
  farmId: string
  groupId: string
  /** تسمية بشرية اختيارية: «شتاء 2026»… */
  label?: string
  /** لحظة الاعتماد ISO — النسخة مؤرخة بها دائمًا */
  approvedAt: string
  approvedBy?: string
  headCount: number
  milkLitersPerHeadPerDay: number
  milkPricePerLiter: number
  currency: CurrencyCode
  components: RationVersionComponent[]
  totals: RationVersionTotals
}

export interface FarmHierarchy {
  clients: CommercialClient[]
  farms: CommercialFarm[]
  groups: CommercialGroup[]
  versions: RationVersion[]
}

function requireIdName(id: string, name: string, label: string): void {
  if (!id.trim()) throw new RangeError(`${label}: المعرّف فارغ`)
  if (!name.trim()) throw new RangeError(`${label}: الاسم فارغ`)
}

function assertNonNegative(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} يجب أن يكون رقمًا ≥ 0 (وصل: ${value})`)
  }
}

function assertPositiveInt(value: number, label: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new RangeError(`${label} يجب أن يكون عددًا صحيحًا > 0 (وصل: ${value})`)
  }
}

function assertIsoDate(value: string, label: string): void {
  if (Number.isNaN(Date.parse(value))) {
    throw new RangeError(`${label} ليس تاريخًا صالحًا: ${value}`)
  }
}

export function createClient(input: {
  id: string
  name: string
  contact?: string
  createdAt?: string
}): CommercialClient {
  requireIdName(input.id, input.name, "العميل")
  const createdAt = input.createdAt ?? new Date().toISOString()
  assertIsoDate(createdAt, "تاريخ إنشاء العميل")
  return { id: input.id.trim(), name: input.name.trim(), contact: input.contact, createdAt }
}

export function createFarm(input: {
  id: string
  clientId: string
  name: string
  location?: string
  createdAt?: string
}): CommercialFarm {
  requireIdName(input.id, input.name, "المزرعة")
  if (!input.clientId.trim()) throw new RangeError("المزرعة: clientId فارغ")
  const createdAt = input.createdAt ?? new Date().toISOString()
  assertIsoDate(createdAt, "تاريخ إنشاء المزرعة")
  return {
    id: input.id.trim(),
    clientId: input.clientId.trim(),
    name: input.name.trim(),
    location: input.location,
    createdAt,
  }
}

export function createGroup(input: {
  id: string
  farmId: string
  name: string
  headCount: number
  productionGroupId?: string
  createdAt?: string
}): CommercialGroup {
  requireIdName(input.id, input.name, "المجموعة")
  if (!input.farmId.trim()) throw new RangeError("المجموعة: farmId فارغ")
  assertPositiveInt(input.headCount, "عدد رؤوس المجموعة")
  const createdAt = input.createdAt ?? new Date().toISOString()
  assertIsoDate(createdAt, "تاريخ إنشاء المجموعة")
  return {
    id: input.id.trim(),
    farmId: input.farmId.trim(),
    name: input.name.trim(),
    headCount: input.headCount,
    productionGroupId: input.productionGroupId,
    createdAt,
  }
}

export function farmsForClient(h: FarmHierarchy, clientId: string): CommercialFarm[] {
  return h.farms.filter((f) => f.clientId === clientId)
}

export function groupsForFarm(h: FarmHierarchy, farmId: string): CommercialGroup[] {
  return h.groups.filter((g) => g.farmId === farmId)
}

/** نسخ مجموعة مرتبة من الأحدث اعتمادًا إلى الأقدم. */
export function versionsForGroup(h: FarmHierarchy, groupId: string): RationVersion[] {
  return h.versions
    .filter((v) => v.groupId === groupId)
    .sort((a, b) => Date.parse(b.approvedAt) - Date.parse(a.approvedAt))
}

export function latestVersionForGroup(
  h: FarmHierarchy,
  groupId: string
): RationVersion | null {
  return versionsForGroup(h, groupId)[0] ?? null
}

/**
 * تدقيق التسلسل: معرّفات مكررة، مزرعة بلا عميل، مجموعة بلا مزرعة،
 * نسخة تشير لسلسلة غير متطابقة (عميل/مزرعة/مجموعة لا تنتمي لبعضها).
 * يرجع قائمة أخطاء بشرية؛ فارغة = سليم.
 */
export function validateHierarchy(h: FarmHierarchy): string[] {
  const errors: string[] = []
  const checkDup = (ids: string[], label: string) => {
    const seen = new Set<string>()
    for (const id of ids) {
      if (seen.has(id)) errors.push(`${label}: معرّف مكرر «${id}»`)
      seen.add(id)
    }
  }
  checkDup(h.clients.map((c) => c.id), "العملاء")
  checkDup(h.farms.map((f) => f.id), "المزارع")
  checkDup(h.groups.map((g) => g.id), "المجموعات")
  checkDup(h.versions.map((v) => v.id), "النسخ")

  const clientIds = new Set(h.clients.map((c) => c.id))
  const farmById = new Map(h.farms.map((f) => [f.id, f]))
  const groupById = new Map(h.groups.map((g) => [g.id, g]))
  for (const farm of h.farms) {
    if (!clientIds.has(farm.clientId)) {
      errors.push(`المزرعة «${farm.name}» تشير لعميل غير موجود «${farm.clientId}»`)
    }
  }
  for (const group of h.groups) {
    if (!farmById.has(group.farmId)) {
      errors.push(`المجموعة «${group.name}» تشير لمزرعة غير موجودة «${group.farmId}»`)
    }
  }
  for (const v of h.versions) {
    const group = groupById.get(v.groupId)
    const farm = farmById.get(v.farmId)
    if (!group) errors.push(`النسخة «${v.id}» تشير لمجموعة غير موجودة «${v.groupId}»`)
    else if (group.farmId !== v.farmId) {
      errors.push(`النسخة «${v.id}»: المجموعة لا تنتمي للمزرعة المذكورة`)
    }
    if (!farm) errors.push(`النسخة «${v.id}» تشير لمزرعة غير موجودة «${v.farmId}»`)
    else if (farm.clientId !== v.clientId) {
      errors.push(`النسخة «${v.id}»: المزرعة لا تنتمي للعميل المذكور`)
    }
    if (Number.isNaN(Date.parse(v.approvedAt))) {
      errors.push(`النسخة «${v.id}»: تاريخ اعتماد غير صالح`)
    }
  }
  return errors
}

function snapshotAnalysis(feed: FeedIngredient): FeedAnalysisSnapshot {
  return {
    dryMatterPct: feed.dryMatter,
    crudeProteinPct: feed.crudeProtein,
    digestibleProteinGPerKgMs: feed.digestibleProtein,
    pdinGPerKgMs: feed.pdin,
    uflPerKgMs: feed.ufl,
    ufvPerKgMs: feed.ufv,
    ndfPct: feed.ndf,
    adfPct: feed.adf,
    calciumGPerKgMs: feed.calcium,
    phosphorusGPerKgMs: feed.phosphorus,
    magnesiumGPerKgMs: feed.magnesium,
    potassiumGPerKgMs: feed.potassium,
    sodiumGPerKgMs: feed.sodium,
    chlorideGPerKgMs: feed.chloride,
    sulfurGPerKgMs: feed.sulfur,
    labAnalysis: feed.labAnalysis,
    analysisDate: feed.analysisDate,
    labName: feed.labName,
    lotCode: feed.lotCode,
  }
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const child of Object.values(value as Record<string, unknown>)) {
      deepFreeze(child)
    }
    Object.freeze(value)
  }
  return value
}

export interface ApproveRationVersionInput {
  id?: string
  client: CommercialClient
  farm: CommercialFarm
  group: CommercialGroup
  label?: string
  approvedAt?: string
  approvedBy?: string
  /** غيابه = عدد رؤوس المجموعة */
  headCount?: number
  milkLitersPerHeadPerDay: number
  milkPricePerLiter: number
  currency?: CurrencyCode
  components: Array<{ feed: FeedIngredient; kgMsPerHeadPerDay: number }>
}

/**
 * اعتماد نسخة عليقة: يتحقق من انتماء السلسلة، يجمّد الأسعار
 * والتحاليل وقت الاعتماد، ويحسب التكلفة والحليب وIOFC.
 * المكونات بكمية صفر تُحذف؛ تكرار نفس العلف يُدمج بجمع الكمية.
 */
export function approveRationVersion(input: ApproveRationVersionInput): RationVersion {
  const { client, farm, group } = input
  if (farm.clientId !== client.id) {
    throw new RangeError(`المزرعة «${farm.name}» لا تنتمي للعميل «${client.name}»`)
  }
  if (group.farmId !== farm.id) {
    throw new RangeError(`المجموعة «${group.name}» لا تنتمي للمزرعة «${farm.name}»`)
  }
  const approvedAt = input.approvedAt ?? new Date().toISOString()
  assertIsoDate(approvedAt, "تاريخ الاعتماد")
  const headCount = input.headCount ?? group.headCount
  assertPositiveInt(headCount, "عدد الرؤوس")
  assertNonNegative(input.milkLitersPerHeadPerDay, "إنتاج الحليب للرأس")
  assertNonNegative(input.milkPricePerLiter, "سعر لتر الحليب")
  if (input.components.length === 0) throw new RangeError("النسخة بلا مكونات")

  const merged = new Map<string, { feed: FeedIngredient; kgMs: number }>()
  for (const { feed, kgMsPerHeadPerDay } of input.components) {
    assertNonNegative(kgMsPerHeadPerDay, `كمية ${feed.name}`)
    assertNonNegative(feed.price, `سعر ${feed.name}`)
    if (kgMsPerHeadPerDay === 0) continue
    const prev = merged.get(feed.id)
    if (prev) prev.kgMs += kgMsPerHeadPerDay
    else merged.set(feed.id, { feed, kgMs: kgMsPerHeadPerDay })
  }
  if (merged.size === 0) throw new RangeError("كل مكونات النسخة بكمية صفر")

  const components: RationVersionComponent[] = [...merged.values()].map(({ feed, kgMs }) => ({
    feedId: feed.id,
    feedName: feed.name,
    kgMsPerHeadPerDay: kgMs,
    kgBrutPerHeadPerDay: kgMsToKgBrut(kgMs, feed.dryMatter),
    pricePerKgMs: feed.price,
    pricePerKgBrut: pricePerKgBrut(feed.price, feed.dryMatter),
    costPerHeadPerDay: kgMs * feed.price,
    analysis: snapshotAnalysis(feed),
  }))

  const kgMsTotal = components.reduce((s, c) => s + c.kgMsPerHeadPerDay, 0)
  const kgBrutTotal = components.reduce((s, c) => s + c.kgBrutPerHeadPerDay, 0)
  const cost = components.reduce((s, c) => s + c.costPerHeadPerDay, 0)
  const milkIncome = input.milkLitersPerHeadPerDay * input.milkPricePerLiter
  const iofc = milkIncome - cost

  return deepFreeze({
    id: input.id ?? `rv-${group.id}-${approvedAt}`,
    clientId: client.id,
    farmId: farm.id,
    groupId: group.id,
    label: input.label,
    approvedAt,
    approvedBy: input.approvedBy,
    headCount,
    milkLitersPerHeadPerDay: input.milkLitersPerHeadPerDay,
    milkPricePerLiter: input.milkPricePerLiter,
    currency: input.currency ?? "EUR",
    components,
    totals: {
      kgMsPerHeadPerDay: kgMsTotal,
      kgBrutPerHeadPerDay: kgBrutTotal,
      costPerHeadPerDay: cost,
      milkIncomePerHeadPerDay: milkIncome,
      iofcPerHeadPerDay: iofc,
      iofcGroupPerDay: iofc * headCount,
      feedCostGroupPerDay: cost * headCount,
    },
  })
}

export interface RationVersionComponentDiff {
  feedId: string
  feedName: string
  status: "added" | "removed" | "changed" | "unchanged"
  kgMsBefore: number
  kgMsAfter: number
  deltaKgMs: number
  pricePerKgMsBefore: number | null
  pricePerKgMsAfter: number | null
  deltaPricePerKgMs: number | null
  costBefore: number
  costAfter: number
  deltaCost: number
}

export interface RationVersionDiff {
  fromId: string
  toId: string
  /** كل الفروق = النسخة الثانية − الأولى */
  deltaCostPerHeadPerDay: number
  deltaCostPct: number | null
  deltaMilkLitersPerHeadPerDay: number
  deltaMilkIncomePerHeadPerDay: number
  deltaIofcPerHeadPerDay: number
  deltaIofcGroupPerDay: number
  deltaKgMsPerHeadPerDay: number
  deltaKgBrutPerHeadPerDay: number
  headCountBefore: number
  headCountAfter: number
  components: RationVersionComponentDiff[]
}

const EPS = 1e-9

/** مقارنة نسختين: تكلفة/حليب/IOFC/مكونات (مضاف/محذوف/متغير كمية أو سعر). */
export function diffRationVersions(
  before: RationVersion,
  after: RationVersion
): RationVersionDiff {
  const beforeById = new Map(before.components.map((c) => [c.feedId, c]))
  const afterById = new Map(after.components.map((c) => [c.feedId, c]))
  const feedIds = [...new Set([...beforeById.keys(), ...afterById.keys()])]

  const components: RationVersionComponentDiff[] = feedIds.map((feedId) => {
    const b = beforeById.get(feedId)
    const a = afterById.get(feedId)
    const deltaKgMs = (a?.kgMsPerHeadPerDay ?? 0) - (b?.kgMsPerHeadPerDay ?? 0)
    const deltaPrice =
      a && b ? a.pricePerKgMs - b.pricePerKgMs : null
    const status: RationVersionComponentDiff["status"] = !b
      ? "added"
      : !a
        ? "removed"
        : Math.abs(deltaKgMs) > EPS || Math.abs(deltaPrice ?? 0) > EPS
          ? "changed"
          : "unchanged"
    return {
      feedId,
      feedName: a?.feedName ?? b?.feedName ?? feedId,
      status,
      kgMsBefore: b?.kgMsPerHeadPerDay ?? 0,
      kgMsAfter: a?.kgMsPerHeadPerDay ?? 0,
      deltaKgMs,
      pricePerKgMsBefore: b?.pricePerKgMs ?? null,
      pricePerKgMsAfter: a?.pricePerKgMs ?? null,
      deltaPricePerKgMs: deltaPrice,
      costBefore: b?.costPerHeadPerDay ?? 0,
      costAfter: a?.costPerHeadPerDay ?? 0,
      deltaCost: (a?.costPerHeadPerDay ?? 0) - (b?.costPerHeadPerDay ?? 0),
    }
  })

  const deltaCost =
    after.totals.costPerHeadPerDay - before.totals.costPerHeadPerDay
  return {
    fromId: before.id,
    toId: after.id,
    deltaCostPerHeadPerDay: deltaCost,
    deltaCostPct:
      before.totals.costPerHeadPerDay > EPS
        ? (deltaCost / before.totals.costPerHeadPerDay) * 100
        : null,
    deltaMilkLitersPerHeadPerDay:
      after.milkLitersPerHeadPerDay - before.milkLitersPerHeadPerDay,
    deltaMilkIncomePerHeadPerDay:
      after.totals.milkIncomePerHeadPerDay - before.totals.milkIncomePerHeadPerDay,
    deltaIofcPerHeadPerDay:
      after.totals.iofcPerHeadPerDay - before.totals.iofcPerHeadPerDay,
    deltaIofcGroupPerDay:
      after.totals.iofcGroupPerDay - before.totals.iofcGroupPerDay,
    deltaKgMsPerHeadPerDay:
      after.totals.kgMsPerHeadPerDay - before.totals.kgMsPerHeadPerDay,
    deltaKgBrutPerHeadPerDay:
      after.totals.kgBrutPerHeadPerDay - before.totals.kgBrutPerHeadPerDay,
    headCountBefore: before.headCount,
    headCountAfter: after.headCount,
    components,
  }
}

/** أرشيف قابل للحفظ (localStorage/ملف): JSON مع فحص بنية عند القراءة. */
export function serializeHierarchy(h: FarmHierarchy): string {
  const errors = validateHierarchy(h)
  if (errors.length > 0) throw new RangeError(`تسلسل غير سليم: ${errors.join("؛ ")}`)
  return JSON.stringify({ schema: "commercial-farms-v1", ...h })
}

export function parseHierarchy(json: string): FarmHierarchy {
  const raw: unknown = JSON.parse(json)
  if (!raw || typeof raw !== "object") throw new RangeError("أرشيف المزارع ليس كائنًا")
  const record = raw as Record<string, unknown>
  const arrays = ["clients", "farms", "groups", "versions"] as const
  for (const key of arrays) {
    if (!Array.isArray(record[key])) throw new RangeError(`أرشيف المزارع: ${key} ليست قائمة`)
  }
  const h = {
    clients: record.clients,
    farms: record.farms,
    groups: record.groups,
    versions: record.versions,
  } as unknown as FarmHierarchy
  const errors = validateHierarchy(h)
  if (errors.length > 0) throw new RangeError(`تسلسل غير سليم: ${errors.join("؛ ")}`)
  return h
}
