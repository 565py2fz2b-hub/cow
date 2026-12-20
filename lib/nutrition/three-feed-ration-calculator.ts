// ==========================================
// حاسبة عليقة INRA الكلاسيكية: علف خشن واحد + مركّز طاقة (C1) + مركّز بروتين (C2)
// مبنية على المنهجية الموصوفة في: Agabriel et al., 2007 (Alimentation des bovins, ovins et caprins - INRA)
// المرجع: نظام معادلتين لتغطية الطاقة (خطوة 2)، ثم تغطية البروتين بمركّز ثاني (خطوة 3)
//
// ملاحظة مهمة عن النطاق: هذي الحاسبة مصممة لحالة "خشن واحد + مركّزين" بالضبط كما بالمرجع،
// مو حل عام لأي عدد أعلاف (لهذا الاستخدام العام، استخدم صفحة "تكوين الوجبات" العادية)
//
// الخطوتان 4 و5 (Agabriel et al. 2007، ص111):
// - خطوة 4: فحص توازن الكرش Rmic = (Apports PDIN − Apports PDIE) / Apports UF
//   مقابل عتبة seuil PDI حسب إنتاج الحليب. تتطلب PDIN لكل علف مستعمل؛
//   غيابها يعطي حالة not_available صريحة بدل تخمين قيمة.
// - خطوة 5: المعادن على أساس Ca_abs/P_abs مقابل BesCa_abs/BesP_abs،
//   R_minéral = عجز Ca_abs / عجز P_abs، ونسبة Ca/P للمكمّل = 1.6 × R_minéral.
//   إن نقصت بيانات الامتصاص رجعنا لأساس Ca/P الإجمالي مع التصريح بذلك في الملاحظة.
// - قيمة PDI بالمكتبة تُعامل كـ PDIE؛ وPDIN حقل اختياري منفصل.
// ==========================================

export interface ThreeFeedInput {
  forageUFL: number
  forageVE: number // قيمة الإشغال (fillValue) للعلف الخشن
  foragePDIE: number // g/kg MS (تقريب من digestibleProtein)
  forageCalcium: number // g/kg MS
  foragePhosphorus: number // g/kg MS
  substitutionRate: number // Sg

  concentrate1UFL: number
  concentrate1PDIE: number
  concentrate1Calcium: number
  concentrate1Phosphorus: number

  concentrate2UFL: number
  concentrate2PDIE: number
  concentrate2Calcium: number
  concentrate2Phosphorus: number

  besoinUF: number // BesUF - احتياج الطاقة الكلي (UFL/يوم)
  besoinPDI: number // BesPDI - احتياج البروتين الكلي (g/يوم)
  capaciteIngestion: number // CI - سعة الاستهلاك (UEL)
  besoinCalcium?: number // BesCa - احتياج الكالسيوم الكلي (g/يوم)
  besoinPhosphorus?: number // BesP - احتياج الفوسفور الكلي (g/يوم)

  // خطوة 4 (اختيارية): PDIN لكل علف g/kg MS
  foragePDIN?: number
  concentrate1PDIN?: number
  concentrate2PDIN?: number
  // إنتاج الحليب kg/day لاشتقاق عتبة seuil PDI، أو عتبة صريحة تتقدم عليه
  milkProductionKg?: number
  seuilPDI?: number

  // خطوة 5 (اختيارية): Ca_abs/P_abs لكل علف g/kg MS واحتياجاتهما g/day
  forageCalciumAbsorbable?: number
  foragePhosphorusAbsorbable?: number
  concentrate1CalciumAbsorbable?: number
  concentrate1PhosphorusAbsorbable?: number
  concentrate2CalciumAbsorbable?: number
  concentrate2PhosphorusAbsorbable?: number
  besoinCalciumAbsorbable?: number // BesCa_abs
  besoinPhosphorusAbsorbable?: number // BesP_abs

  correctionEnergetique?: number // E - هامش تصحيح اختياري (افتراضي 0)
  // حد أدنى للفرق بين UFL للمركزين قبل ما نعتبرهم "متقاربين" (خطوة 3، الحالة الثانية)
  ufSimilarityThreshold?: number
}

export type ThreeFeedStepId =
  | "forage_only"
  | "needs_concentrate1"
  | "protein_covered_by_f_c1"
  | "protein_case_c1_zero"
  | "protein_case_similar_uf"
  | "protein_case_full_system"
  | "protein_case_no_unique_solution"

export interface ThreeFeedResult {
  success: boolean
  steps: ThreeFeedStepId[]
  warnings: string[]

  qiForage: number // كغ MS/يوم
  qiConcentrate1: number
  qiConcentrate2: number

  // تحقق فعلي (Apports) بعد التقريب النهائي للكميات
  apportsUFL: number
  apportsPDIE: number
  apportsCalcium?: number
  apportsPhosphorus?: number

  energyBalancePercent: number // (Apports - BesUF) / BesUF * 100
  proteinBalancePercent: number

  mineralRatioNote?: string
  // أساس حساب خطوة 5: امتصاصي إن اكتملت بياناته، وإلا إجمالي
  mineralBasis?: "absorbable" | "total"

  // خطوة 1 للعرض/التحقق: كثافة الطاقة الدنيا وكثافة الخشن
  derMinimale: number // DERm = BesUF / CI
  densiteEnergetiqueForage: number // DEF = UFL_F / VE_F

  // خطوة 4: فحص توازن الكرش
  apportsPDIN?: number
  rmic?: number // (PDIN − PDIE) / UF، g/UFL
  seuilPDI?: number
  rumenStatus: "ok" | "deficit_nitrogen" | "excess_nitrogen" | "not_available"
  rumenNote: string

  // خطوة 5 على الأساس الامتصاصي (عند توفره)
  apportsCalciumAbsorbable?: number
  apportsPhosphorusAbsorbable?: number
  deficitCalciumAbsorbable?: number
  deficitPhosphorusAbsorbable?: number
  rMineral?: number
  mineralSupplementCaPRatio?: number // 1.6 × R_minéral
}

// عتبة seuil PDI (g/UFL) حسب إنتاج الحليب — INRA 2007:
// 15–25 كغ ← ‎-8، 25–35 ← ‎-4، أكثر من 35 ← 0.
// دون 15 كغ نستعمل ‎-8 أيضًا (امتداد محافظ موثّق، لا قيمة منشورة منفصلة).
export function getSeuilPDI(milkProductionKg: number): number {
  if (!Number.isFinite(milkProductionKg) || milkProductionKg <= 25) return -8
  if (milkProductionKg <= 35) return -4
  return 0
}

const DEFAULT_UF_SIMILARITY_THRESHOLD = 0.05

function round3(value: number): number {
  return Math.round(value * 1000) / 1000
}

// حل نظام معادلتين بمجهولين بطريقة Cramer: a1*x + b1*y = c1 ; a2*x + b2*y = c2
function solveLinearSystem2x2(
  a1: number,
  b1: number,
  c1: number,
  a2: number,
  b2: number,
  c2: number
): { x: number; y: number } | null {
  const determinant = a1 * b2 - a2 * b1

  if (Math.abs(determinant) < 1e-9) {
    return null
  }

  const x = (c1 * b2 - c2 * b1) / determinant
  const y = (a1 * c2 - a2 * c1) / determinant

  return { x, y }
}

export function calculateThreeFeedRation(
  input: ThreeFeedInput
): ThreeFeedResult {
  const warnings: string[] = []
  const steps: ThreeFeedStepId[] = []

  const E = input.correctionEnergetique ?? 0
  const ufThreshold =
    input.ufSimilarityThreshold ??
    DEFAULT_UF_SIMILARITY_THRESHOLD

  const {
    forageUFL,
    forageVE,
    foragePDIE,
    substitutionRate: Sg,
    concentrate1UFL,
    concentrate1PDIE,
    concentrate2UFL,
    concentrate2PDIE,
    besoinUF: BesUF,
    besoinPDI: BesPDI,
    capaciteIngestion: CI,
  } = input

  // تحقق شامل: NaN لا يجتاز مقارنات <=، وقسمة على CI=0 تعطي Infinity،
  // فبدون هذا الفحص كانت النتيجة success=true بكميات NaN/سالبة.
  const requiredPositive = [forageUFL, forageVE, BesUF, BesPDI, CI]
  const requiredNonNegative = [
    foragePDIE,
    Sg,
    concentrate1UFL,
    concentrate1PDIE,
    concentrate2UFL,
    concentrate2PDIE,
  ]
  const optionalNonNegative = [
    input.forageCalcium,
    input.foragePhosphorus,
    input.concentrate1Calcium,
    input.concentrate1Phosphorus,
    input.concentrate2Calcium,
    input.concentrate2Phosphorus,
    input.besoinCalcium,
    input.besoinPhosphorus,
    input.foragePDIN,
    input.concentrate1PDIN,
    input.concentrate2PDIN,
    input.milkProductionKg,
    input.forageCalciumAbsorbable,
    input.foragePhosphorusAbsorbable,
    input.concentrate1CalciumAbsorbable,
    input.concentrate1PhosphorusAbsorbable,
    input.concentrate2CalciumAbsorbable,
    input.concentrate2PhosphorusAbsorbable,
    input.besoinCalciumAbsorbable,
    input.besoinPhosphorusAbsorbable,
    ufThreshold,
  ]
  const invalidInput =
    requiredPositive.some((v) => !Number.isFinite(v) || v <= 0) ||
    requiredNonNegative.some((v) => !Number.isFinite(v) || v < 0) ||
    optionalNonNegative.some(
      (v) => v !== undefined && (!Number.isFinite(v) || v < 0)
    ) ||
    !Number.isFinite(E) ||
    (input.seuilPDI !== undefined && !Number.isFinite(input.seuilPDI))

  if (invalidInput) {
    return {
      success: false,
      steps: [],
      warnings: [
        "قيم مدخلة غير صالحة: يجب أن تكون الاحتياجات وسعة الاستهلاك وقيم العلف الخشن أرقامًا موجبة، وبقية القيم أرقامًا غير سالبة.",
      ],
      qiForage: 0,
      qiConcentrate1: 0,
      qiConcentrate2: 0,
      apportsUFL: 0,
      apportsPDIE: 0,
      energyBalancePercent: 0,
      proteinBalancePercent: 0,
      derMinimale: 0,
      densiteEnergetiqueForage: 0,
      rumenStatus: "not_available",
      rumenNote: "فحص توازن الكرش غير متاح: مدخلات غير صالحة.",
    }
  }

  // ========================================
  // الخطوة 1: هل يكفي العلف الخشن وحده؟
  // ========================================

  const DERm = BesUF / CI
  const DEF = forageUFL / forageVE

  let qiForage = 0
  let qiConcentrate1 = 0

  if (DEF >= DERm) {
    // العلف الخشن كافٍ وحده لتغطية الطاقة ضمن حدود سعة الاستهلاك
    qiForage = BesUF / forageUFL
    qiConcentrate1 = 0
    steps.push("forage_only")
  } else {
    // ========================================
    // الخطوة 2: نظام معادلتين لتغطية الطاقة (إضافة C1)
    // ========================================
    steps.push("needs_concentrate1")

    const denominator =
      concentrate1UFL -
      Sg * forageVE * DEF

    if (Math.abs(denominator) < 1e-9) {
      warnings.push(
        "تعذر حل معادلة الطاقة - قيم المركّز الأول قريبة جداً من قيم العلف الخشن بعد تصحيح الإشغال."
      )
    } else {
      qiConcentrate1 =
        (BesUF + E - CI * DEF) /
        denominator
      qiForage =
        (CI -
          qiConcentrate1 *
            Sg *
            forageVE) /
        forageVE
    }

    if (qiConcentrate1 < 0) {
      // لا حاجة فعلية لمركّز الطاقة - العلف الخشن يغطي عملياً
      qiConcentrate1 = 0
      qiForage = BesUF / forageUFL
      warnings.push(
        "الحساب الدقيق أظهر عدم حاجة فعلية لمركّز الطاقة C1 - تم الاعتماد على العلف الخشن فقط."
      )
    }

    if (qiForage < 0) {
      qiForage = 0
      warnings.push(
        "⚠️ الكمية المحسوبة للعلف الخشن سالبة - راجع قيم CI وBesUF ونوع المركّز C1 المختار."
      )
    }
  }

  // ========================================
  // الخطوة 3: تغطية البروتين (إضافة C2 عند الحاجة)
  // ========================================

  let qiConcentrate2 = 0
  let infeasible = false

  const apportsPDIEBeforeC2 =
    qiForage * foragePDIE +
    qiConcentrate1 * concentrate1PDIE

  if (apportsPDIEBeforeC2 >= BesPDI) {
    steps.push("protein_covered_by_f_c1")
  } else if (qiConcentrate1 === 0) {
    steps.push("protein_case_c1_zero")

    const denominator =
      concentrate2PDIE - Sg * foragePDIE

    if (denominator <= 1e-9) {
      infeasible = true
      warnings.push(
        "تعذر حساب المركّز الثاني - قيمته البروتينية لا تتجاوز العلف الخشن المصحح بالاستبدال."
      )
    } else {
      qiConcentrate2 =
        (BesPDI - apportsPDIEBeforeC2) /
        denominator
      // الاستبدال: كل كغ C2 يزيح Sg كغ علف خشن
      qiForage = Math.max(0, qiForage - Sg * qiConcentrate2)
    }
  } else if (
    Math.abs(
      concentrate1UFL - concentrate2UFL
    ) < ufThreshold
  ) {
    steps.push("protein_case_similar_uf")

    const denominator =
      concentrate2PDIE - concentrate1PDIE

    if (denominator <= 1e-9) {
      infeasible = true
      warnings.push(
        "تعذر حساب المركّز الثاني - قيمته البروتينية لا تتجاوز المركّز الأول، فالاستبدال لا يغطي العجز."
      )
    } else {
      qiConcentrate2 =
        (BesPDI - apportsPDIEBeforeC2) /
        denominator

      // نستبدل جزء من C1 بـ C2 (نفس القيمة الطاقية تقريباً فلا داعي لإعادة حل نظام الطاقة)
      qiConcentrate1 =
        qiConcentrate1 - qiConcentrate2

      if (qiConcentrate1 < 0) {
        warnings.push(
          "⚠️ الاستبدال المطلوب من C1 إلى C2 أكبر من الكمية المتوفرة أصلاً من C1 - راجع اختيار المركّزات."
        )
        qiConcentrate1 = 0
      }
    }
  } else {
    steps.push("protein_case_full_system")

    const BesUFcor = BesUF + E
    const c1 =
      BesUFcor - qiForage * forageUFL
    const c2 =
      BesPDI - qiForage * foragePDIE

    const solution = solveLinearSystem2x2(
      concentrate1UFL,
      concentrate2UFL,
      c1,
      concentrate1PDIE,
      concentrate2PDIE,
      c2
    )

    if (!solution) {
      infeasible = true
      steps.push(
        "protein_case_no_unique_solution"
      )
      warnings.push(
        "⚠️ لا يوجد حل وحيد بهذي المركّزات (قيمها متناسبة رياضياً) - جرّب مركّزاً مختلفاً لـ C1 أو C2."
      )
    } else {
      qiConcentrate1 = solution.x
      qiConcentrate2 = solution.y

      if (qiConcentrate1 < 0 || qiConcentrate2 < 0) {
        infeasible = true
        warnings.push(
          "⚠️ الحل الرياضي أعطى كمية سالبة لأحد المركّزات - النتيجة غير قابلة للتطبيق عملياً بهذا التوليف من الأعلاف."
        )
      }
    }
  }

  qiForage = Math.max(0, round3(qiForage))
  qiConcentrate1 = Math.max(
    0,
    round3(qiConcentrate1)
  )
  qiConcentrate2 = Math.max(
    0,
    round3(qiConcentrate2)
  )

  const apportsUFL =
    qiForage * forageUFL +
    qiConcentrate1 * concentrate1UFL +
    qiConcentrate2 * concentrate2UFL

  const apportsPDIE =
    qiForage * foragePDIE +
    qiConcentrate1 * concentrate1PDIE +
    qiConcentrate2 * concentrate2PDIE

  // مقارنة بوحدات الإشغال: العلف الخشن بقيمته، والمركزات بمعامل الاستبدال
  const totalFillUnits =
    qiForage * forageVE +
    (qiConcentrate1 + qiConcentrate2) * Sg * forageVE

  if (totalFillUnits > CI * 1.05) {
    warnings.push(
      "⚠️ إجمالي الكمية المحسوبة يتجاوز سعة الاستهلاك التقريبية - راجع القيم المدخلة."
    )
  }

  // ========================================
  // الخطوة 4: فحص توازن الكرش (Rmic)
  // ========================================

  const seuilPDI =
    input.seuilPDI ??
    (input.milkProductionKg !== undefined
      ? getSeuilPDI(input.milkProductionKg)
      : undefined)

  // PDIN مطلوبة فقط للأعلاف المستعملة فعلًا بكمية موجبة
  const pdinParts: Array<{ qi: number; pdin?: number }> = [
    { qi: qiForage, pdin: input.foragePDIN },
    { qi: qiConcentrate1, pdin: input.concentrate1PDIN },
    { qi: qiConcentrate2, pdin: input.concentrate2PDIN },
  ]
  const pdinComplete = pdinParts.every(
    (part) => part.qi <= 0 || part.pdin !== undefined
  )

  let apportsPDIN: number | undefined
  let rmic: number | undefined
  let rumenStatus: ThreeFeedResult["rumenStatus"] = "not_available"
  let rumenNote =
    "فحص توازن الكرش (Rmic) غير متاح: قيمة PDIN غير مسجلة لأحد الأعلاف المستعملة في مكتبة الأعلاف."

  if (pdinComplete && apportsUFL > 0) {
    apportsPDIN = pdinParts.reduce(
      (sum, part) => sum + part.qi * (part.pdin ?? 0),
      0
    )
    rmic = (apportsPDIN - apportsPDIE) / apportsUFL

    if (seuilPDI === undefined) {
      rumenNote = `Rmic = ${rmic.toFixed(1)} g/UFL. أدخل إنتاج الحليب لمقارنته بعتبة seuil PDI.`
    } else if (rmic < seuilPDI) {
      rumenStatus = "deficit_nitrogen"
      rumenNote = `⚠️ Rmic = ${rmic.toFixed(1)} g/UFL أقل من العتبة (${seuilPDI}): نقص آزوت قابل للتحلل في الكرش — اختر أعلافًا أخرى أو أضف مصدر آزوت متحلل.`
      warnings.push(rumenNote)
    } else if (rmic > seuilPDI + 20) {
      // قاعدة عملية موثقة: فائض كبير = تجاوز العتبة بأكثر من 20 g/UFL
      rumenStatus = "excess_nitrogen"
      rumenNote = `⚠️ Rmic = ${rmic.toFixed(1)} g/UFL أعلى بكثير من العتبة (${seuilPDI}): فائض آزوت متحلل يُهدر في الكرش — اختر أعلافًا أخرى أقل PDIN أو أعلى طاقة.`
      warnings.push(rumenNote)
    } else {
      rumenStatus = "ok"
      rumenNote = `✅ Rmic = ${rmic.toFixed(1)} g/UFL قريب من العتبة (${seuilPDI}): توازن الكرش مقبول، تُحفظ الحل.`
    }
  }

  // ========================================
  // الخطوة 5: الفوسفور والكالسيوم
  // ========================================

  let apportsCalcium: number | undefined
  let apportsPhosphorus: number | undefined
  let mineralRatioNote: string | undefined
  let mineralBasis: ThreeFeedResult["mineralBasis"]
  let apportsCalciumAbsorbable: number | undefined
  let apportsPhosphorusAbsorbable: number | undefined
  let deficitCalciumAbsorbable: number | undefined
  let deficitPhosphorusAbsorbable: number | undefined
  let rMineral: number | undefined
  let mineralSupplementCaPRatio: number | undefined

  const absorbableParts = [
    {
      qi: qiForage,
      ca: input.forageCalciumAbsorbable,
      p: input.foragePhosphorusAbsorbable,
    },
    {
      qi: qiConcentrate1,
      ca: input.concentrate1CalciumAbsorbable,
      p: input.concentrate1PhosphorusAbsorbable,
    },
    {
      qi: qiConcentrate2,
      ca: input.concentrate2CalciumAbsorbable,
      p: input.concentrate2PhosphorusAbsorbable,
    },
  ]
  const absorbableComplete =
    input.besoinCalciumAbsorbable !== undefined &&
    input.besoinPhosphorusAbsorbable !== undefined &&
    absorbableParts.every(
      (part) => part.qi <= 0 || (part.ca !== undefined && part.p !== undefined)
    )

  const buildMineralNote = (
    basisLabel: string,
    deficitCalcium: number,
    deficitPhosphorus: number
  ): string => {
    if (deficitPhosphorus > 0.01 && deficitCalcium > 0.01) {
      const r = deficitCalcium / deficitPhosphorus
      return `نسبة Ca:P المقترحة للمكمّل المعدني ≈ ${(1.6 * r).toFixed(
        2
      )} (= 1.6 × R_minéral ${r.toFixed(2)}، ${basisLabel}: عجز Ca ${deficitCalcium.toFixed(
        1
      )}g، عجز P ${deficitPhosphorus.toFixed(1)}g)`
    }
    if (deficitPhosphorus > 0.01) {
      return `يوجد عجز فوسفور دون عجز كالسيوم (${basisLabel}) - اختر مصدر فوسفور منخفض الكالسيوم.`
    }
    if (deficitCalcium > 0.01) {
      return `يوجد عجز كالسيوم دون عجز فوسفور (${basisLabel}) - اختر مصدر كالسيوم دون فوسفور إضافي.`
    }
    return `لا حاجة لمكمّل معدني إضافي (${basisLabel}) - الكالسيوم والفوسفور مغطّيان من العليقة الأساسية.`
  }

  if (absorbableComplete) {
    mineralBasis = "absorbable"
    apportsCalciumAbsorbable = absorbableParts.reduce(
      (sum, part) => sum + part.qi * (part.ca ?? 0),
      0
    )
    apportsPhosphorusAbsorbable = absorbableParts.reduce(
      (sum, part) => sum + part.qi * (part.p ?? 0),
      0
    )
    deficitCalciumAbsorbable =
      (input.besoinCalciumAbsorbable as number) - apportsCalciumAbsorbable
    deficitPhosphorusAbsorbable =
      (input.besoinPhosphorusAbsorbable as number) -
      apportsPhosphorusAbsorbable
    if (deficitPhosphorusAbsorbable > 0.01 && deficitCalciumAbsorbable > 0.01) {
      rMineral = deficitCalciumAbsorbable / deficitPhosphorusAbsorbable
      mineralSupplementCaPRatio = 1.6 * rMineral
    }
    mineralRatioNote = buildMineralNote(
      "أساس امتصاصي Ca_abs/P_abs",
      deficitCalciumAbsorbable,
      deficitPhosphorusAbsorbable
    )
  } else if (
    input.besoinCalcium !== undefined &&
    input.besoinPhosphorus !== undefined
  ) {
    mineralBasis = "total"
    apportsCalcium =
      qiForage * input.forageCalcium +
      qiConcentrate1 * input.concentrate1Calcium +
      qiConcentrate2 * input.concentrate2Calcium
    apportsPhosphorus =
      qiForage * input.foragePhosphorus +
      qiConcentrate1 * input.concentrate1Phosphorus +
      qiConcentrate2 * input.concentrate2Phosphorus
    const deficitCalcium = input.besoinCalcium - apportsCalcium
    const deficitPhosphorus = input.besoinPhosphorus - apportsPhosphorus
    if (deficitPhosphorus > 0.01 && deficitCalcium > 0.01) {
      rMineral = deficitCalcium / deficitPhosphorus
      mineralSupplementCaPRatio = 1.6 * rMineral
    }
    mineralRatioNote = buildMineralNote(
      "أساس إجمالي Ca/P — بيانات الامتصاص غير مكتملة",
      deficitCalcium,
      deficitPhosphorus
    )
  }

  const energyBalancePercent =
    BesUF > 0
      ? ((apportsUFL - BesUF) / BesUF) * 100
      : 0

  const proteinBalancePercent =
    BesPDI > 0
      ? ((apportsPDIE - BesPDI) / BesPDI) *
        100
      : 0

  return {
    success: !infeasible,
    steps,
    warnings,
    qiForage,
    qiConcentrate1,
    qiConcentrate2,
    apportsUFL: round3(apportsUFL),
    apportsPDIE: Math.round(apportsPDIE),
    apportsCalcium:
      apportsCalcium !== undefined
        ? round3(apportsCalcium)
        : undefined,
    apportsPhosphorus:
      apportsPhosphorus !== undefined
        ? round3(apportsPhosphorus)
        : undefined,
    energyBalancePercent: round3(
      energyBalancePercent
    ),
    proteinBalancePercent: round3(
      proteinBalancePercent
    ),
    mineralRatioNote,
    mineralBasis,
    derMinimale: round3(DERm),
    densiteEnergetiqueForage: round3(DEF),
    apportsPDIN:
      apportsPDIN !== undefined ? Math.round(apportsPDIN) : undefined,
    rmic: rmic !== undefined ? round3(rmic) : undefined,
    seuilPDI,
    rumenStatus,
    rumenNote,
    apportsCalciumAbsorbable:
      apportsCalciumAbsorbable !== undefined
        ? round3(apportsCalciumAbsorbable)
        : undefined,
    apportsPhosphorusAbsorbable:
      apportsPhosphorusAbsorbable !== undefined
        ? round3(apportsPhosphorusAbsorbable)
        : undefined,
    deficitCalciumAbsorbable:
      deficitCalciumAbsorbable !== undefined
        ? round3(deficitCalciumAbsorbable)
        : undefined,
    deficitPhosphorusAbsorbable:
      deficitPhosphorusAbsorbable !== undefined
        ? round3(deficitPhosphorusAbsorbable)
        : undefined,
    rMineral: rMineral !== undefined ? round3(rMineral) : undefined,
    mineralSupplementCaPRatio:
      mineralSupplementCaPRatio !== undefined
        ? round3(mineralSupplementCaPRatio)
        : undefined,
  }
}

// قيمة Sg افتراضية حسب نوع العلف الخشن (تقريب عملي من نطاقات INRA الملاحظة فعلياً)
// المرجع: دريس ≈0.44، سيلاج عشب ≈0.53، سيلاج ذرة ≈0.70 (Faverdin et al., productions-animales.org)
// هذي قيم افتراضية قابلة للتعديل يدوياً لكل علف - مو أرقام جامدة
export function getDefaultSubstitutionRate(
  feedName: string
): number {
  const normalized = feedName
    .toLowerCase()
    .trim()

  const isCornSilage =
    normalized.includes("maïs") ||
    normalized.includes("mais") ||
    normalized.includes("ذرة")

  const isGrassSilage =
    normalized.includes("ensilage") &&
    (normalized.includes("herbe") ||
      normalized.includes("عشب"))

  const isHay =
    normalized.includes("foin") ||
    normalized.includes("دريس") ||
    normalized.includes("paille") ||
    normalized.includes("تبن")

  if (isCornSilage) {
    return 0.7
  }

  if (isGrassSilage) {
    return 0.53
  }

  if (isHay) {
    return 0.44
  }

  return 0.55
}
