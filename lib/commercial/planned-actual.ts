import { assertMsPct } from "./as-fed"

// ==========================================
// مخطط مقابل فعلي (planned vs actual) لمجموعة
// إنتاج (P1-16): متابعة يومية لما حدث فعلًا في
// الحظيرة مقابل ما خططته العليقة — استهلاك
// فعلي من المقدَّم ناقص المرفوضات، حليب الحوض
// (tank) وTB/TP الحوض، انحرافات، IOFC فعلي،
// وتنبيه عند فجوة استهلاك > 8% أو هبوط TB.
// كل الكميات مادة جافة (MS) ما لم يُصرَّح brut،
// وTB/TP بنقاط مئوية (4.0 = 4%) كما في Cow.
// ==========================================

/** فجوة استهلاك (٪ من المخطط) فوقها يُنبَّه. */
export const INTAKE_GAP_ALERT_PCT = 8
/** هبوط TB الحوض عن المخطط (نقاط مئوية) عندها يُنبَّه. */
export const TB_DROP_ALERT_POINTS = 0.2
/** مرفوضات فعلية (٪ من المقدَّم MS) فوقها تُنبَّه. */
export const REFUSALS_ALERT_PCT_OF_OFFERED = 10
/**
 * TB/TP حوض دون هذا الحد: اشتباه حماض كرش
 * (نفس عتبة تحقق العليقة في PR #17).
 */
export const BULK_TB_TP_RATIO_MIN = 1.0

export interface PlannedGroupDay {
  groupId?: string
  /** يوم المتابعة ISO (YYYY-MM-DD) */
  date?: string
  headCount: number
  /** استهلاك مخطط كغ MS/رأس/يوم (المأكول لا المقدَّم) */
  plannedDmiKgMsPerHead: number
  /**
   * مرفوضات مخططة كنسبة من المقدَّم MS٪
   * (المقدَّم = المأكول ÷ (1 − النسبة/100)).
   * صريحة الأساس حتى لا تختلط بنسبة ورقة
   * الخلط «فوق الاحتياج». غيابها = 0.
   */
  plannedRefusPercentOfOffered?: number
  plannedMilkLitersPerHead: number
  /** TB مخطط ٪ — غيابه = لا مقارنة TB */
  plannedTbPct?: number
  plannedTpPct?: number
  /**
   * تكلفة علف مخططة/رأس/يوم بعملة المزرعة،
   * على أساس المقدَّم شاملًا المرفوضات المخططة
   * (ما يُشترى ويُحمَّل فعلًا).
   */
  plannedFeedCostPerHeadPerDay: number
  milkPricePerLiter: number
}

export interface ActualGroupDay {
  date?: string
  /** رؤوس اليوم الفعلية — غيابها = رؤوس المخطط */
  headCount?: number
  /** مقدَّم للمجموعة كغ MS — أو brut مع نسبة MS العليقة */
  offeredKgMsTotal?: number
  offeredKgBrutTotal?: number
  /** نسبة MS عليقة TMR ٪ (لتحويل brut) */
  rationDryMatterPct?: number
  /** مرفوضات المجموعة كغ MS — أو brut مع نسبتها */
  refusalsKgMsTotal?: number
  refusalsKgBrutTotal?: number
  /** نسبة MS المرفوضات ٪ — غيابها = نسبة العليقة */
  refusalsDryMatterPct?: number
  /**
   * استهلاك فعلي جاهز كغ MS/رأس/يوم إن لم
   * يُوزن المقدَّم/المرفوضات. عند توفر المقدَّم
   * يُحسب الاستهلاك منه وتتقدم القيمة المحسوبة.
   */
  actualDmiKgMsPerHead?: number
  /** حليب الحوض: إجمالي لتر أو للرأس */
  bulkMilkLitersTotal?: number
  bulkMilkLitersPerHead?: number
  /** TB/TP الحوض ٪ */
  bulkTbPct?: number
  bulkTpPct?: number
  /** تكلفة علف فعلية/رأس/يوم إن عُرفت مباشرة */
  actualFeedCostPerHeadPerDay?: number
  /**
   * تكلفة كغ MS العليقة المقدَّمة — تُضرب في
   * المقدَّم/رأس (المرفوضات مدفوعة أيضًا).
   * غيابها مع غياب التكلفة المباشرة = تُستنتج
   * من المخطط: تكلفته ÷ مقدَّمه المخطط/رأس.
   */
  feedCostPerKgMs?: number
  /** سعر حليب اليوم — غيابه = سعر المخطط */
  milkPricePerLiter?: number
}

export interface PlannedActualOptions {
  intakeGapAlertPct?: number
  tbDropAlertPoints?: number
  refusalsAlertPctOfOffered?: number
}

export interface Deviation {
  planned: number
  actual: number
  /** فعلي − مخطط (نقاط مئوية لTB/TP والمرفوضات) */
  absolute: number
  /** الانحراف ٪ من المخطط — null إن كان المخطط صفرًا */
  percent: number | null
}

export type PlannedActualAlertCode =
  | "intakeGap"
  | "tbDrop"
  | "refusalsHigh"
  | "bulkTbTpRatioLow"

export interface PlannedActualAlert {
  code: PlannedActualAlertCode
  severity: "warning" | "critical"
  message: string
  /** القيمة المسببة للتنبيه (٪ فجوة، نقاط هبوط…) */
  value: number
  threshold: number
}

export type ActualFeedCostBasis =
  | "provided"
  | "perKgMsOffered"
  | "perKgMsConsumed"
  | "impliedFromPlannedOffered"
  | "impliedFromPlannedConsumed"

export interface PlannedActualResult {
  groupId?: string
  date?: string
  headCount: number
  /** مقدَّم فعلي كغ MS/رأس — null إن لم يُوزن */
  offeredKgMsPerHead: number | null
  /** مرفوضات فعلية كغ MS/رأس — null إن لم تُوزن */
  refusalsKgMsPerHead: number | null
  /** مرفوضات فعلية ٪ من المقدَّم MS */
  actualRefusPercentOfOffered: number | null
  actualDmiKgMsPerHead: number
  bulkMilkLitersPerHead: number | null
  /** TB/TP الحوض — null إن غاب أحدهما */
  bulkTbTpRatio: number | null
  intake: Deviation
  refusalsPercent: Deviation | null
  milk: Deviation | null
  tb: Deviation | null
  tp: Deviation | null
  plannedIofcPerHeadPerDay: number
  /** IOFC فعلي/رأس/يوم — null بلا حليب حوض */
  actualIofcPerHeadPerDay: number | null
  iofc: Deviation | null
  actualFeedCostPerHeadPerDay: number
  actualFeedCostBasis: ActualFeedCostBasis
  alerts: PlannedActualAlert[]
}

function assertNonNegative(
  value: number,
  label: string
): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(
      `${label} يجب أن يكون رقمًا ≥ 0 (وصل: ${value})`
    )
  }
}

function assertPositive(
  value: number,
  label: string
): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(
      `${label} يجب أن يكون رقمًا > 0 (وصل: ${value})`
    )
  }
}

function assertMilkComponentPct(
  value: number | undefined,
  label: string
): void {
  if (value === undefined) return
  if (!Number.isFinite(value) || value <= 0 || value > 15) {
    throw new RangeError(
      `${label} يجب أن يكون بين 0 و15٪ (وصل: ${value})`
    )
  }
}

export function deviation(
  planned: number,
  actual: number
): Deviation {
  return {
    planned,
    actual,
    absolute: actual - planned,
    percent:
      planned !== 0
        ? ((actual - planned) / planned) * 100
        : null,
  }
}

/** كغ MS من قيمة MS مباشرة أو brut×نسبة MS. */
function toKgMs(
  kgMs: number | undefined,
  kgBrut: number | undefined,
  dryMatterPct: number | undefined,
  label: string
): number | null {
  if (kgMs !== undefined) {
    assertNonNegative(kgMs, label)
    return kgMs
  }
  if (kgBrut === undefined) return null
  assertNonNegative(kgBrut, label)
  if (dryMatterPct === undefined) {
    throw new RangeError(
      `${label} بالوزن الخام (brut) يحتاج نسبة المادة الجافة ٪`
    )
  }
  assertMsPct(dryMatterPct)
  return kgBrut * (dryMatterPct / 100)
}

/**
 * مقارنة يوم مجموعة واحد: مخطط مقابل فعلي.
 * الاستهلاك الفعلي = (المقدَّم − المرفوضات) MS
 * ÷ الرؤوس عند وزن المقدَّم، وإلا القيمة
 * الجاهزة. IOFC الفعلي يحمّل تكلفة المقدَّم
 * كاملًا (المرفوضات خسارة مدفوعة) ما أمكن.
 */
export function comparePlannedActual(
  planned: PlannedGroupDay,
  actual: ActualGroupDay,
  options: PlannedActualOptions = {}
): PlannedActualResult {
  const intakeGapThreshold =
    options.intakeGapAlertPct ?? INTAKE_GAP_ALERT_PCT
  const tbDropThreshold =
    options.tbDropAlertPoints ?? TB_DROP_ALERT_POINTS
  const refusalsThreshold =
    options.refusalsAlertPctOfOffered ??
    REFUSALS_ALERT_PCT_OF_OFFERED

  assertPositive(planned.headCount, "عدد رؤوس المجموعة")
  assertPositive(
    planned.plannedDmiKgMsPerHead,
    "الاستهلاك المخطط كغ MS/رأس"
  )
  assertNonNegative(
    planned.plannedMilkLitersPerHead,
    "الحليب المخطط للرأس"
  )
  assertNonNegative(
    planned.plannedFeedCostPerHeadPerDay,
    "تكلفة العلف المخططة للرأس"
  )
  assertNonNegative(
    planned.milkPricePerLiter,
    "سعر لتر الحليب"
  )
  assertMilkComponentPct(planned.plannedTbPct, "TB المخطط")
  assertMilkComponentPct(planned.plannedTpPct, "TP المخطط")
  assertMilkComponentPct(actual.bulkTbPct, "TB الحوض")
  assertMilkComponentPct(actual.bulkTpPct, "TP الحوض")

  const plannedRefusPct =
    planned.plannedRefusPercentOfOffered ?? 0
  if (
    !Number.isFinite(plannedRefusPct) ||
    plannedRefusPct < 0 ||
    plannedRefusPct >= 100
  ) {
    throw new RangeError(
      `المرفوضات المخططة ٪ من المقدَّم يجب أن تكون 0–أقل من 100 (وصلت: ${plannedRefusPct})`
    )
  }

  const headCount = actual.headCount ?? planned.headCount
  assertPositive(headCount, "عدد رؤوس اليوم الفعلي")

  const offeredKgMsTotal = toKgMs(
    actual.offeredKgMsTotal,
    actual.offeredKgBrutTotal,
    actual.rationDryMatterPct,
    "المقدَّم للمجموعة"
  )
  const refusalsKgMsTotal = toKgMs(
    actual.refusalsKgMsTotal,
    actual.refusalsKgBrutTotal,
    actual.refusalsDryMatterPct ??
      actual.rationDryMatterPct,
    "مرفوضات المجموعة"
  )

  let offeredKgMsPerHead: number | null = null
  let refusalsKgMsPerHead: number | null = null
  let actualDmiKgMsPerHead: number

  if (offeredKgMsTotal !== null) {
    const refusalsTotal = refusalsKgMsTotal ?? 0
    if (refusalsTotal > offeredKgMsTotal) {
      throw new RangeError(
        `المرفوضات (${refusalsTotal} كغ MS) أكبر من المقدَّم (${offeredKgMsTotal} كغ MS) — راجع الوزن أو نسبة MS`
      )
    }
    offeredKgMsPerHead = offeredKgMsTotal / headCount
    refusalsKgMsPerHead = refusalsTotal / headCount
    actualDmiKgMsPerHead =
      (offeredKgMsTotal - refusalsTotal) / headCount
  } else if (actual.actualDmiKgMsPerHead !== undefined) {
    assertNonNegative(
      actual.actualDmiKgMsPerHead,
      "الاستهلاك الفعلي كغ MS/رأس"
    )
    actualDmiKgMsPerHead = actual.actualDmiKgMsPerHead
    if (refusalsKgMsTotal !== null) {
      refusalsKgMsPerHead = refusalsKgMsTotal / headCount
    }
  } else {
    throw new RangeError(
      "المتابعة الفعلية تحتاج المقدَّم (MS أو brut مع نسبة MS) أو الاستهلاك الفعلي الجاهز"
    )
  }

  const actualRefusPercentOfOffered =
    offeredKgMsPerHead !== null &&
    offeredKgMsPerHead > 0 &&
    refusalsKgMsPerHead !== null
      ? (refusalsKgMsPerHead / offeredKgMsPerHead) * 100
      : null

  let bulkMilkLitersPerHead: number | null = null
  if (actual.bulkMilkLitersTotal !== undefined) {
    assertNonNegative(
      actual.bulkMilkLitersTotal,
      "حليب الحوض الإجمالي"
    )
    bulkMilkLitersPerHead =
      actual.bulkMilkLitersTotal / headCount
  } else if (actual.bulkMilkLitersPerHead !== undefined) {
    assertNonNegative(
      actual.bulkMilkLitersPerHead,
      "حليب الحوض للرأس"
    )
    bulkMilkLitersPerHead = actual.bulkMilkLitersPerHead
  }

  const bulkTbTpRatio =
    actual.bulkTbPct !== undefined &&
    actual.bulkTpPct !== undefined
      ? actual.bulkTbPct / actual.bulkTpPct
      : null

  // تكلفة العلف الفعلية: مباشرة، أو سعر كغ MS
  // في المقدَّم، أو مستنتجة من المخطط بنفس الأساس
  const plannedOfferedKgMsPerHead =
    planned.plannedDmiKgMsPerHead /
    (1 - plannedRefusPct / 100)
  let actualFeedCostPerHeadPerDay: number
  let actualFeedCostBasis: ActualFeedCostBasis
  if (actual.actualFeedCostPerHeadPerDay !== undefined) {
    assertNonNegative(
      actual.actualFeedCostPerHeadPerDay,
      "تكلفة العلف الفعلية للرأس"
    )
    actualFeedCostPerHeadPerDay =
      actual.actualFeedCostPerHeadPerDay
    actualFeedCostBasis = "provided"
  } else {
    let costPerKgMs: number
    let implied: boolean
    if (actual.feedCostPerKgMs !== undefined) {
      assertNonNegative(
        actual.feedCostPerKgMs,
        "تكلفة كغ MS العليقة"
      )
      costPerKgMs = actual.feedCostPerKgMs
      implied = false
    } else {
      costPerKgMs =
        planned.plannedFeedCostPerHeadPerDay /
        plannedOfferedKgMsPerHead
      implied = true
    }
    if (offeredKgMsPerHead !== null) {
      actualFeedCostPerHeadPerDay =
        offeredKgMsPerHead * costPerKgMs
      actualFeedCostBasis = implied
        ? "impliedFromPlannedOffered"
        : "perKgMsOffered"
    } else {
      // بلا وزن مقدَّم: التكلفة على المأكول فقط،
      // فتُقلَّل خسارة المرفوضات — الأساس مصرَّح به
      actualFeedCostPerHeadPerDay =
        actualDmiKgMsPerHead * costPerKgMs
      actualFeedCostBasis = implied
        ? "impliedFromPlannedConsumed"
        : "perKgMsConsumed"
    }
  }

  const milkPrice =
    actual.milkPricePerLiter ?? planned.milkPricePerLiter
  assertNonNegative(milkPrice, "سعر لتر الحليب الفعلي")

  const plannedIofcPerHeadPerDay =
    planned.plannedMilkLitersPerHead *
      planned.milkPricePerLiter -
    planned.plannedFeedCostPerHeadPerDay
  const actualIofcPerHeadPerDay =
    bulkMilkLitersPerHead === null
      ? null
      : bulkMilkLitersPerHead * milkPrice -
        actualFeedCostPerHeadPerDay

  const intake = deviation(
    planned.plannedDmiKgMsPerHead,
    actualDmiKgMsPerHead
  )
  const alerts: PlannedActualAlert[] = []

  const intakeGapPct = Math.abs(intake.percent ?? 0)
  if (intakeGapPct > intakeGapThreshold) {
    const under = intake.absolute < 0
    alerts.push({
      code: "intakeGap",
      severity:
        intakeGapPct > intakeGapThreshold * 2
          ? "critical"
          : "warning",
      message: under
        ? `استهلاك فعلي أقل من المخطط بـ${intakeGapPct.toFixed(1)}٪ (${actualDmiKgMsPerHead.toFixed(2)} مقابل ${planned.plannedDmiKgMsPerHead.toFixed(2)} كغ MS/رأس) — راجع نسبة MS السيلاج والفرز والماء`
        : `استهلاك فعلي أعلى من المخطط بـ${intakeGapPct.toFixed(1)}٪ (${actualDmiKgMsPerHead.toFixed(2)} مقابل ${planned.plannedDmiKgMsPerHead.toFixed(2)} كغ MS/رأس) — راجع نسبة MS والوزن وعدد الرؤوس`,
      value: intakeGapPct,
      threshold: intakeGapThreshold,
    })
  }

  const tb =
    planned.plannedTbPct !== undefined &&
    actual.bulkTbPct !== undefined
      ? deviation(planned.plannedTbPct, actual.bulkTbPct)
      : null
  if (tb !== null && -tb.absolute >= tbDropThreshold) {
    alerts.push({
      code: "tbDrop",
      severity:
        -tb.absolute >= tbDropThreshold * 2
          ? "critical"
          : "warning",
      message: `هبوط TB الحوض ${(-tb.absolute).toFixed(2)} نقطة عن المخطط (${actual.bulkTbPct!.toFixed(2)}٪ مقابل ${planned.plannedTbPct!.toFixed(2)}٪) — راجع الألياف الفعالة والفرز والنشا السريع`,
      value: -tb.absolute,
      threshold: tbDropThreshold,
    })
  }

  if (
    actualRefusPercentOfOffered !== null &&
    actualRefusPercentOfOffered > refusalsThreshold
  ) {
    alerts.push({
      code: "refusalsHigh",
      severity: "warning",
      message: `مرفوضات فعلية ${actualRefusPercentOfOffered.toFixed(1)}٪ من المقدَّم MS فوق حد ${refusalsThreshold}٪ — خفض المقدَّم أو راجع جودة/خلط العليقة`,
      value: actualRefusPercentOfOffered,
      threshold: refusalsThreshold,
    })
  }

  if (
    bulkTbTpRatio !== null &&
    bulkTbTpRatio < BULK_TB_TP_RATIO_MIN
  ) {
    alerts.push({
      code: "bulkTbTpRatioLow",
      severity: "critical",
      message: `TB/TP الحوض ${bulkTbTpRatio.toFixed(2)} دون ${BULK_TB_TP_RATIO_MIN.toFixed(2)} — اشتباه حماض كرش (SARA)، راجع الألياف الفعالة والنشا المتحلل سريعًا`,
      value: bulkTbTpRatio,
      threshold: BULK_TB_TP_RATIO_MIN,
    })
  }

  return {
    groupId: planned.groupId,
    date: actual.date ?? planned.date,
    headCount,
    offeredKgMsPerHead,
    refusalsKgMsPerHead,
    actualRefusPercentOfOffered,
    actualDmiKgMsPerHead,
    bulkMilkLitersPerHead,
    bulkTbTpRatio,
    intake,
    refusalsPercent:
      actualRefusPercentOfOffered === null
        ? null
        : deviation(
            plannedRefusPct,
            actualRefusPercentOfOffered
          ),
    milk:
      bulkMilkLitersPerHead === null
        ? null
        : deviation(
            planned.plannedMilkLitersPerHead,
            bulkMilkLitersPerHead
          ),
    tb,
    tp:
      planned.plannedTpPct !== undefined &&
      actual.bulkTpPct !== undefined
        ? deviation(planned.plannedTpPct, actual.bulkTpPct)
        : null,
    plannedIofcPerHeadPerDay,
    actualIofcPerHeadPerDay,
    iofc:
      actualIofcPerHeadPerDay === null
        ? null
        : deviation(
            plannedIofcPerHeadPerDay,
            actualIofcPerHeadPerDay
          ),
    actualFeedCostPerHeadPerDay,
    actualFeedCostBasis,
    alerts,
  }
}

export interface PlannedActualRecord {
  planned: PlannedGroupDay
  actual: ActualGroupDay
}

export interface PlannedActualSummary {
  days: number
  /** مجموع رؤوس×أيام (cow-days) — أوزان المتوسطات */
  cowDays: number
  results: PlannedActualResult[]
  /** متوسطات موزونة بالرؤوس لكل رأس/يوم */
  plannedDmiKgMsPerHead: number
  actualDmiKgMsPerHead: number
  intake: Deviation
  plannedMilkLitersPerHead: number | null
  actualMilkLitersPerHead: number | null
  milk: Deviation | null
  /** TB/TP موزونة بحجم حليب الحوض لا بالأيام */
  plannedTbPct: number | null
  bulkTbPct: number | null
  tb: Deviation | null
  plannedTpPct: number | null
  bulkTpPct: number | null
  tp: Deviation | null
  plannedIofcPerHeadPerDay: number
  actualIofcPerHeadPerDay: number | null
  iofc: Deviation | null
  /** أيام تجاوزت فيها فجوة الاستهلاك الحد */
  intakeGapDays: number
  tbDropDays: number
  alertCounts: Record<PlannedActualAlertCode, number>
}

/**
 * ملخص متابعة متعدد الأيام لمجموعة واحدة:
 * المتوسطات موزونة بالرؤوس (cow-days) حتى لا
 * يساوي يوم 40 رأسًا يوم 120، وTB/TP موزونة
 * بلترات الحوض لأنها تركيز في الحليب لا متوسط
 * أيام. أيام بلا حليب حوض تُستبعد من متوسطات
 * الحليب/IOFC الفعلي وتبقى في الاستهلاك.
 */
export function summarizePlannedActual(
  records: readonly PlannedActualRecord[],
  options: PlannedActualOptions = {}
): PlannedActualSummary {
  if (records.length === 0) {
    throw new RangeError(
      "ملخص المخطط مقابل الفعلي يحتاج يومًا واحدًا على الأقل"
    )
  }
  const results = records.map((record) =>
    comparePlannedActual(
      record.planned,
      record.actual,
      options
    )
  )

  let cowDays = 0
  let plannedDmiWeighted = 0
  let actualDmiWeighted = 0
  let plannedIofcWeighted = 0
  let milkCowDays = 0
  let plannedMilkWeighted = 0
  let actualMilkWeighted = 0
  let actualIofcWeighted = 0
  let plannedIofcMilkDaysWeighted = 0
  let tbMilkLiters = 0
  let plannedTbWeighted = 0
  let bulkTbWeighted = 0
  let tpMilkLiters = 0
  let plannedTpWeighted = 0
  let bulkTpWeighted = 0

  const alertCounts: Record<
    PlannedActualAlertCode,
    number
  > = {
    intakeGap: 0,
    tbDrop: 0,
    refusalsHigh: 0,
    bulkTbTpRatioLow: 0,
  }

  results.forEach((result, index) => {
    const { planned, actual } = records[index]
    const heads = result.headCount
    cowDays += heads
    plannedDmiWeighted +=
      planned.plannedDmiKgMsPerHead * heads
    actualDmiWeighted +=
      result.actualDmiKgMsPerHead * heads
    plannedIofcWeighted +=
      result.plannedIofcPerHeadPerDay * heads

    if (
      result.bulkMilkLitersPerHead !== null &&
      result.actualIofcPerHeadPerDay !== null
    ) {
      milkCowDays += heads
      plannedMilkWeighted +=
        planned.plannedMilkLitersPerHead * heads
      actualMilkWeighted +=
        result.bulkMilkLitersPerHead * heads
      actualIofcWeighted +=
        result.actualIofcPerHeadPerDay * heads
      plannedIofcMilkDaysWeighted +=
        result.plannedIofcPerHeadPerDay * heads

      const bulkLiters =
        result.bulkMilkLitersPerHead * heads
      if (
        planned.plannedTbPct !== undefined &&
        actual.bulkTbPct !== undefined
      ) {
        tbMilkLiters += bulkLiters
        plannedTbWeighted +=
          planned.plannedTbPct * bulkLiters
        bulkTbWeighted += actual.bulkTbPct * bulkLiters
      }
      if (
        planned.plannedTpPct !== undefined &&
        actual.bulkTpPct !== undefined
      ) {
        tpMilkLiters += bulkLiters
        plannedTpWeighted +=
          planned.plannedTpPct * bulkLiters
        bulkTpWeighted += actual.bulkTpPct * bulkLiters
      }
    }

    for (const alert of result.alerts) {
      alertCounts[alert.code] += 1
    }
  })

  const plannedDmi = plannedDmiWeighted / cowDays
  const actualDmi = actualDmiWeighted / cowDays
  const hasMilk = milkCowDays > 0
  const plannedMilk = hasMilk
    ? plannedMilkWeighted / milkCowDays
    : null
  const actualMilk = hasMilk
    ? actualMilkWeighted / milkCowDays
    : null
  const plannedTb =
    tbMilkLiters > 0
      ? plannedTbWeighted / tbMilkLiters
      : null
  const bulkTb =
    tbMilkLiters > 0 ? bulkTbWeighted / tbMilkLiters : null
  const plannedTp =
    tpMilkLiters > 0
      ? plannedTpWeighted / tpMilkLiters
      : null
  const bulkTp =
    tpMilkLiters > 0 ? bulkTpWeighted / tpMilkLiters : null
  const plannedIofc = plannedIofcWeighted / cowDays
  const actualIofc = hasMilk
    ? actualIofcWeighted / milkCowDays
    : null

  return {
    days: results.length,
    cowDays,
    results,
    plannedDmiKgMsPerHead: plannedDmi,
    actualDmiKgMsPerHead: actualDmi,
    intake: deviation(plannedDmi, actualDmi),
    plannedMilkLitersPerHead: plannedMilk,
    actualMilkLitersPerHead: actualMilk,
    milk:
      plannedMilk === null || actualMilk === null
        ? null
        : deviation(plannedMilk, actualMilk),
    plannedTbPct: plannedTb,
    bulkTbPct: bulkTb,
    tb:
      plannedTb === null || bulkTb === null
        ? null
        : deviation(plannedTb, bulkTb),
    plannedTpPct: plannedTp,
    bulkTpPct: bulkTp,
    tp:
      plannedTp === null || bulkTp === null
        ? null
        : deviation(plannedTp, bulkTp),
    plannedIofcPerHeadPerDay: plannedIofc,
    actualIofcPerHeadPerDay: actualIofc,
    iofc:
      actualIofc === null
        ? null
        : deviation(
            plannedIofcMilkDaysWeighted / milkCowDays,
            actualIofc
          ),
    intakeGapDays: alertCounts.intakeGap,
    tbDropDays: alertCounts.tbDrop,
    alertCounts,
  }
}
