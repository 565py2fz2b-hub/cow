// ==========================================
// نوع نتيجة معاينة العليقة القادمة من /api/ration/update
// هذا النوع يمثّل "مسودة" محسوبة على الخادم - لسه ما تحفظت بـ localStorage
// الحفظ الفعلي يصير فقط لما المستخدم يضغط "تأكيد الحفظ" بشاشة المراجعة
// ==========================================

import type { Ration } from "@/types"
import type { RationActionType } from "@/lib/ai/ration-action"

export interface RationReviewResult {
  action: RationActionType
  message: string
  ration?: Ration
  rations: Ration[]
  deletedRationId?: string
}

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  )
}

// تحويل آمن لاستجابة /api/ration/update لنوع معروف - يرفض أي شكل غير متوقع
export function parseRationReviewResponse(
  data: unknown
): RationReviewResult | null {
  if (!isRecord(data)) {
    return null
  }

  if (data.success !== true) {
    return null
  }

  if (!Array.isArray(data.rations)) {
    return null
  }

  const validActions: RationActionType[] = [
    "create_ration",
    "update_ration",
    "delete_ration",
  ]

  const action = validActions.includes(
    data.action as RationActionType
  )
    ? (data.action as RationActionType)
    : null

  if (!action) {
    return null
  }

  const message =
    typeof data.message === "string"
      ? data.message
      : ""

  return {
    action,
    message,
    ration: isRecord(data.ration)
      ? (data.ration as unknown as Ration)
      : undefined,
    rations: data.rations as Ration[],
    deletedRationId:
      typeof data.deletedRationId === "string"
        ? data.deletedRationId
        : undefined,
  }
}
