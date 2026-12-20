import { INRA_STANDARDS } from "@/data/nutrition"
import type { FeedIngredient } from "@/types"

// ==========================================
// BACA / DCAD (الفرق كاتيون–أنيون الغذائي) mEq/kg MS:
//   DCAD = (Na/22.99 + K/39.10 − Cl/35.45 − S/16.03) × 1000
//   أي بالمعاملات لكل غ/كغ: Na ‏43.5، K ‏25.58،
//   Cl ‏28.21، S ‏62.38 (مرجع فيزيولوجيا 2026).
// العناصر بالغرام/kg MS، والمقامات الأوزان المكافئة
// (الكبريت ثنائي التكافؤ: 32.06/2 = 16.03).
// غياب أي عنصر (خصوصًا Cl/S الاختياريين) = لا حساب،
// يُرجع null مع قائمة الناقص بدل افتراض صفر صامت.
// الأهداف موثقة في INRA_STANDARDS.DCAD_TARGETS.
// ==========================================

export const DCAD_EQUIVALENT_WEIGHTS = {
  sodium: 22.99,
  potassium: 39.1, // 39.10
  chloride: 35.45,
  sulfur: 16.03,
} as const

export type DcadElement = keyof typeof DCAD_EQUIVALENT_WEIGHTS

export const DCAD_ELEMENT_LABELS: Record<DcadElement, string> = {
  sodium: "Na الصوديوم",
  potassium: "K البوتاسيوم",
  chloride: "Cl الكلور",
  sulfur: "S الكبريت",
}

export interface FeedDcadResult {
  feedId: string
  feedName: string
  /** mEq/kg MS — null عند نقص أي عنصر */
  dcadMeqPerKgMs: number | null
  missing: DcadElement[]
}

function elementValue(feed: FeedIngredient, element: DcadElement): number | undefined {
  const value = feed[element]
  return typeof value === "number" && Number.isFinite(value) ? value : undefined
}

export function feedDcad(feed: FeedIngredient): FeedDcadResult {
  const elements = Object.keys(DCAD_EQUIVALENT_WEIGHTS) as DcadElement[]
  const missing = elements.filter((el) => elementValue(feed, el) === undefined)
  if (missing.length > 0) {
    return { feedId: feed.id, feedName: feed.name, dcadMeqPerKgMs: null, missing }
  }
  const dcadMeqPerKgMs =
    ((feed.sodium / DCAD_EQUIVALENT_WEIGHTS.sodium +
      feed.potassium / DCAD_EQUIVALENT_WEIGHTS.potassium -
      (feed.chloride as number) / DCAD_EQUIVALENT_WEIGHTS.chloride -
      (feed.sulfur as number) / DCAD_EQUIVALENT_WEIGHTS.sulfur) *
      1000)
  return { feedId: feed.id, feedName: feed.name, dcadMeqPerKgMs, missing: [] }
}

export interface DcadComponentInput {
  feed: FeedIngredient
  kgMsPerHead: number
}

export interface RationDcadResult {
  /** DCAD العليقة المرجّح بـ kg MS — null إن نقص عنصر في أي مكوّن فعّال */
  dcadMeqPerKgMs: number | null
  totalKgMsPerHead: number
  perFeed: FeedDcadResult[]
  /** العناصر الناقصة مجمّعة عبر المكونات */
  missingElements: DcadElement[]
  /** المكونات التي منعت الحساب وتفصيل نقصها */
  missingByFeed: { feedId: string; feedName: string; missing: DcadElement[] }[]
}

export function rationDcad(components: DcadComponentInput[]): RationDcadResult {
  const active = components.filter((c) => c.kgMsPerHead > 0)
  const totalKgMsPerHead = active.reduce((s, c) => s + c.kgMsPerHead, 0)
  const perFeed = active.map((c) => feedDcad(c.feed))
  const missingByFeed = perFeed
    .filter((r) => r.missing.length > 0)
    .map((r) => ({ feedId: r.feedId, feedName: r.feedName, missing: r.missing }))
  const missingElements = [
    ...new Set(missingByFeed.flatMap((m) => m.missing)),
  ] as DcadElement[]

  if (totalKgMsPerHead <= 0 || missingByFeed.length > 0) {
    return {
      dcadMeqPerKgMs: null,
      totalKgMsPerHead,
      perFeed,
      missingElements,
      missingByFeed,
    }
  }

  const weighted = active.reduce((sum, c, i) => {
    const dcad = perFeed[i].dcadMeqPerKgMs as number
    return sum + dcad * c.kgMsPerHead
  }, 0)
  return {
    dcadMeqPerKgMs: weighted / totalKgMsPerHead,
    totalKgMsPerHead,
    perFeed,
    missingElements: [],
    missingByFeed: [],
  }
}

export type DcadPhase = "multiparousCloseUp" | "heiferCloseUp" | "farOff"

export interface DcadTarget {
  phase: DcadPhase
  /** mEq/kg MS */
  target: number
  min: number
  max: number
}

const T = INRA_STANDARDS.DCAD_TARGETS

export const DCAD_PHASE_TARGETS: Record<DcadPhase, DcadTarget> = {
  multiparousCloseUp: {
    phase: "multiparousCloseUp",
    target: T.MULTIPAROUS_CLOSE_UP_TARGET,
    min: T.MULTIPAROUS_CLOSE_UP_MIN,
    max: T.MULTIPAROUS_CLOSE_UP_MAX,
  },
  heiferCloseUp: {
    phase: "heiferCloseUp",
    target: T.HEIFER_CLOSE_UP_TARGET,
    min: T.HEIFER_CLOSE_UP_MIN,
    max: T.HEIFER_CLOSE_UP_MAX,
  },
  farOff: {
    phase: "farOff",
    target: T.FAR_OFF_TARGET,
    min: T.FAR_OFF_MIN,
    max: T.FAR_OFF_MAX,
  },
}

export type DcadStatus = "inRange" | "belowRange" | "aboveRange" | "unknown"

export interface DcadEvaluation {
  status: DcadStatus
  dcadMeqPerKgMs: number | null
  target: DcadTarget
  /** الانحراف عن الهدف المركزي — null بلا قيمة */
  deviationFromTarget: number | null
  messageAr: string
}

export function evaluateDcad(
  dcadMeqPerKgMs: number | null,
  phase: DcadPhase
): DcadEvaluation {
  const target = DCAD_PHASE_TARGETS[phase]
  if (dcadMeqPerKgMs === null || !Number.isFinite(dcadMeqPerKgMs)) {
    return {
      status: "unknown",
      dcadMeqPerKgMs: null,
      target,
      deviationFromTarget: null,
      messageAr: "DCAD غير محسوب — تنقص عناصر (Cl/S غالبًا) في مكتبة الأعلاف",
    }
  }
  const deviationFromTarget = dcadMeqPerKgMs - target.target
  if (dcadMeqPerKgMs < target.min) {
    return {
      status: "belowRange",
      dcadMeqPerKgMs,
      target,
      deviationFromTarget,
      messageAr: `DCAD ${Math.round(dcadMeqPerKgMs)} تحت المدى المستهدف ${target.min} إلى ${target.max} mEq/kg MS — خطر انخفاض الاستهلاك قبل الولادة`,
    }
  }
  if (dcadMeqPerKgMs > target.max) {
    return {
      status: "aboveRange",
      dcadMeqPerKgMs,
      target,
      deviationFromTarget,
      messageAr: `DCAD ${Math.round(dcadMeqPerKgMs)} فوق المدى المستهدف ${target.min} إلى ${target.max} mEq/kg MS — وقاية حمى الحليب غير كافية في close-up`,
    }
  }
  return {
    status: "inRange",
    dcadMeqPerKgMs,
    target,
    deviationFromTarget,
    messageAr: `DCAD ${Math.round(dcadMeqPerKgMs)} داخل المدى المستهدف ${target.min} إلى ${target.max} mEq/kg MS (الهدف ${target.target})`,
  }
}

/** تقييم close-up مباشرة: متعددة المواسم هدف −100، البكر 0 إلى +100. */
export function evaluateCloseUpDcad(
  dcadMeqPerKgMs: number | null,
  options: { isHeifer: boolean }
): DcadEvaluation {
  return evaluateDcad(
    dcadMeqPerKgMs,
    options.isHeifer ? "heiferCloseUp" : "multiparousCloseUp"
  )
}
