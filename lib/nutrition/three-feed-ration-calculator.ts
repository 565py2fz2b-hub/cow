// ==========================================
// حاسبة عليقة INRA الكلاسيكية: علف خشن واحد + مركّز طاقة (C1) + مركّز بروتين (C2)
// مبنية على المنهجية الموصوفة في: Agabriel et al., 2007 (Alimentation des bovins, ovins et caprins - INRA)
// المرجع: نظام معادلتين لتغطية الطاقة (خطوة 2)، ثم تغطية البروتين بمركّز ثاني (خطوة 3)
//
// ملاحظة مهمة عن النطاق: هذي الحاسبة مصممة لحالة "خشن واحد + مركّزين" بالضبط كما بالمرجع،
// مو حل عام لأي عدد أعلاف (لهذا الاستخدام العام، استخدم صفحة "تكوين الوجبات" العادية)
//
// قيود معروفة (لتبسيط النطاق، موثقة صراحة):
// - نستخدم قيمة PDI الموجودة بمكتبة الأعلاف كتقريب لـ PDIE (المكتبة الحالية لا تفرّق بين PDIN/PDIE)
// - خطوة 4 (فحص توازن الكرش Rmic) غير مطبقة لأنها تحتاج PDIN منفصلة غير متوفرة بالبيانات الحالية
// - خطوة 5 (Ca/P) مبسّطة: نستخدم قيم Ca/P الإجمالية الموجودة بالمكتبة مباشرة، بدون تحويل امتصاصي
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
    ufThreshold,
  ]
  const invalidInput =
    requiredPositive.some((v) => !Number.isFinite(v) || v <= 0) ||
    requiredNonNegative.some((v) => !Number.isFinite(v) || v < 0) ||
    optionalNonNegative.some(
      (v) => v !== undefined && (!Number.isFinite(v) || v < 0)
    ) ||
    !Number.isFinite(E)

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

  let apportsCalcium: number | undefined
  let apportsPhosphorus: number | undefined
  let mineralRatioNote: string | undefined

  if (
    input.besoinCalcium !== undefined &&
    input.besoinPhosphorus !== undefined
  ) {
    apportsCalcium =
      qiForage * input.forageCalcium +
      qiConcentrate1 *
        input.concentrate1Calcium +
      qiConcentrate2 *
        input.concentrate2Calcium

    apportsPhosphorus =
      qiForage * input.foragePhosphorus +
      qiConcentrate1 *
        input.concentrate1Phosphorus +
      qiConcentrate2 *
        input.concentrate2Phosphorus

    const deficitCalcium =
      input.besoinCalcium - apportsCalcium
    const deficitPhosphorus =
      input.besoinPhosphorus -
      apportsPhosphorus

    if (deficitPhosphorus > 0.01 && deficitCalcium > 0.01) {
      const rMineral =
        deficitCalcium / deficitPhosphorus
      const caToP = 1.6 * rMineral

      mineralRatioNote = `نسبة Ca:P المقترحة للمكمّل المعدني ≈ ${caToP.toFixed(
        2
      )} (بناءً على العجز المتبقي: Ca ${deficitCalcium.toFixed(
        1
      )}g، P ${deficitPhosphorus.toFixed(1)}g)`
    } else if (deficitPhosphorus > 0.01) {
      mineralRatioNote =
        "يوجد عجز فوسفور دون عجز كالسيوم - اختر مصدر فوسفور منخفض الكالسيوم."
    } else if (deficitCalcium > 0.01) {
      mineralRatioNote =
        "يوجد عجز كالسيوم دون عجز فوسفور - اختر مصدر كالسيوم دون فوسفور إضافي."
    } else if (
      deficitCalcium <= 0 &&
      deficitPhosphorus <= 0
    ) {
      mineralRatioNote =
        "لا حاجة لمكمّل معدني إضافي - الكالسيوم والفوسفور مغطّيان من العليقة الأساسية."
    }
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
