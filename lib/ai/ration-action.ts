// ==========================================
// تحليل اقتراحات العليقة القادمة من رد Gemini
// الرد النصي قد يحتوي كتلة <RATION_ACTION>{...}</RATION_ACTION>
// هذا الملف يفصل النص المعروض للمستخدم عن بيانات الاقتراح، ويتحقق من صحتها
// مهم: هذا الملف لا يحفظ أي شيء ولا يتصل بأي API - هو تحليل نصي بحت
// ==========================================

export type RationActionType =
  | "create_ration"
  | "update_ration"
  | "delete_ration"

export interface RationActionComponent {
  ingredientId: string
  quantity: number
}

export interface RationActionProposal {
  action: RationActionType
  canSave: boolean
  name: string
  targetGroup: string
  rationId?: string
  components: RationActionComponent[]
  warnings: string[]
  recommendations: string[]
}

export interface ExtractedRationMessage {
  displayText: string
  proposal: RationActionProposal | null
  parseError: string | null
}

const RATION_ACTION_OPEN_TAG = "<RATION_ACTION>"
const RATION_ACTION_REGEX =
  /<RATION_ACTION>([\s\S]*?)<\/RATION_ACTION>/g

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  )
}

function toCleanString(
  value: unknown
): string {
  return typeof value === "string"
    ? value.trim()
    : ""
}

function toStringArray(
  value: unknown
): string[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value.filter(
    (item): item is string =>
      typeof item === "string" &&
      item.trim().length > 0
  )
}

function normalizeComponents(
  value: unknown
): { components: RationActionComponent[]; dropped: number } {
  if (!Array.isArray(value)) {
    return { components: [], dropped: 0 }
  }

  const result: RationActionComponent[] = []
  let dropped = 0

  for (const item of value.slice(0, 100)) {
    if (!isRecord(item)) {
      dropped += 1
      continue
    }

    const ingredientId = toCleanString(
      item.ingredientId
    )

    const quantity = item.quantity

    if (
      !ingredientId ||
      typeof quantity !== "number" ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      quantity > 200
    ) {
      dropped += 1
      continue
    }

    result.push({
      ingredientId,
      quantity,
    })
  }

  return { components: result, dropped }
}

function normalizeRationAction(
  value: unknown
): RationActionProposal | null {
  if (!isRecord(value)) {
    return null
  }

  const validActions: RationActionType[] = [
    "create_ration",
    "update_ration",
    "delete_ration",
  ]

  if (
    !validActions.includes(
      value.action as RationActionType
    )
  ) {
    return null
  }
  const action = value.action as RationActionType

  const name = toCleanString(value.name)
  const targetGroup = toCleanString(
    value.targetGroup
  )
  const rationId =
    toCleanString(value.rationId) || undefined

  const { components, dropped } = normalizeComponents(
    value.components
  )

  const warnings = toStringArray(
    value.warnings
  )
  if (dropped > 0) {
    warnings.push(
      `تم تجاهل ${dropped} مكون غير صالح من الاقتراح؛ راجع العليقة قبل الحفظ.`
    )
  }

  const recommendations = toStringArray(
    value.recommendations
  )

  // التعديل والحذف يحتاجان معرف العليقة الحقيقي، لا تخمينًا بالاسم
  if (action === "delete_ration" || action === "update_ration") {
    if (!rationId) {
      return null
    }
    if (action === "update_ration" && (!name || !targetGroup)) {
      return null
    }
  } else {
    // الإنشاء أو التعديل يحتاجان اسم، هدف، ومكون واحد صالح على الأقل
    if (!name || !targetGroup) {
      return null
    }
  }

  const declaredCanSave = value.canSave === true

  // canSave الفعلي: نصدّق تصريح Gemini، لكن نمنعه لو البيانات فعلياً ناقصة
  // (هذا لا يحفظ أي شيء بحد ذاته - فقط يتحكم بتفعيل زر "مراجعة وحفظ")
  const canSave =
    declaredCanSave &&
    dropped === 0 &&
    (action === "delete_ration" ||
      components.length > 0)

  return {
    action,
    canSave,
    name,
    targetGroup,
    rationId,
    components,
    warnings,
    recommendations,
  }
}

// يفصل نص الرسالة القابل للعرض عن كتلة RATION_ACTION (إن وجدت) ويحلّلها
// لا يحفظ أي شيء - النتيجة تُعرض فقط، والحفظ الفعلي يتطلب إجراء منفصل من المستخدم
export function extractRationAction(
  rawText: string
): ExtractedRationMessage {
  if (
    !rawText ||
    !rawText.includes(RATION_ACTION_OPEN_TAG)
  ) {
    return {
      displayText: rawText,
      proposal: null,
      parseError: null,
    }
  }

  const matches = Array.from(rawText.matchAll(RATION_ACTION_REGEX))
  const displayText = rawText
    .replace(RATION_ACTION_REGEX, "")
    .replace(/<RATION_ACTION>[\s\S]*$/, "")
    .trim()

  const match = matches[0]

  if (!match || !match[1]) {
    return {
      displayText,
      proposal: null,
      parseError:
        "تعذرت قراءة اقتراح العليقة من رد المساعد.",
    }
  }

  try {
    const jsonText = match[1]
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
    const parsed: unknown = JSON.parse(jsonText)

    const proposal = normalizeRationAction(
      parsed
    )

    if (!proposal) {
      return {
        displayText,
        proposal: null,
        parseError:
          "اقتراح العليقة غير مكتمل البيانات (اسم، هدف، أو مكونات ناقصة).",
      }
    }

    return {
      displayText,
      proposal,
      parseError: null,
    }
  } catch {
    return {
      displayText,
      proposal: null,
      parseError:
        "تعذر تحليل اقتراح العليقة (صيغة غير صحيحة).",
    }
  }
}

export function getRationActionLabel(
  action: RationActionType
): string {
  if (action === "update_ration") {
    return "تعديل عليقة"
  }

  if (action === "delete_ration") {
    return "حذف عليقة"
  }

  return "إنشاء عليقة"
}
