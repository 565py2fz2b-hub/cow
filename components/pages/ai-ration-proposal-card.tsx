"use client"

import {
  AlertTriangle,
  ClipboardCheck,
  Loader2,
  Trash2,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"

import type { FeedIngredient } from "@/types"
import type { RationActionProposal } from "@/lib/ai/ration-action"
import { getRationActionLabel } from "@/lib/ai/ration-action"

interface AIRationProposalCardProps {
  proposal: RationActionProposal
  feedLibrary: FeedIngredient[]
  onReview: () => void
  isReviewing: boolean
}

// بطاقة تعرض اقتراح Gemini لعليقة (إنشاء/تعديل/حذف) داخل المحادثة
// هذي البطاقة لا تحفظ أي شيء بحد ذاتها - فقط تعرض الاقتراح وتفتح شاشة المراجعة
export function AIRationProposalCard({
  proposal,
  feedLibrary,
  onReview,
  isReviewing,
}: AIRationProposalCardProps) {
  const isDelete =
    proposal.action === "delete_ration"

  const resolvedComponents =
    proposal.components.map((component) => {
      const feed = feedLibrary.find(
        (item) =>
          item.id === component.ingredientId
      )

      return {
        ...component,
        label:
          feed?.nameAr ||
          feed?.name ||
          feed?.nameFr ||
          component.ingredientId,
        found: Boolean(feed),
      }
    })

  const hasUnknownIngredient =
    resolvedComponents.some(
      (component) => !component.found
    )

  return (
    <Card className="border-purple-300 bg-purple-50/60">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge
            className={
              isDelete
                ? "bg-red-100 text-red-800"
                : "bg-purple-100 text-purple-800"
            }
          >
            {isDelete ? (
              <Trash2 className="mr-1 h-3 w-3" />
            ) : (
              <ClipboardCheck className="mr-1 h-3 w-3" />
            )}
            {getRationActionLabel(proposal.action)}
            {" · اقتراح غير محفوظ"}
          </Badge>
        </div>

        <div>
          <p className="font-bold text-gray-900">
            {proposal.name || "بدون اسم"}
          </p>
          <p className="text-sm text-gray-600">
            {proposal.targetGroup}
          </p>
        </div>

        {!isDelete && (
          <div className="rounded-lg border border-purple-200 bg-white p-2">
            <p className="mb-1 text-xs font-medium text-gray-500">
              المكونات المقترحة (كغ مادة جافة/يوم):
            </p>
            {resolvedComponents.length === 0 ? (
              <p className="text-xs text-red-600">
                لا توجد مكونات صالحة بهذا الاقتراح.
              </p>
            ) : (
              <ul className="space-y-1 text-sm">
                {resolvedComponents.map(
                  (component, index) => (
                    <li
                      key={`${component.ingredientId}-${index}`}
                      className="flex items-center justify-between"
                    >
                      <span
                        className={
                          component.found
                            ? "text-gray-800"
                            : "text-red-600"
                        }
                      >
                        {component.label}
                        {!component.found &&
                          " (غير موجود بالمكتبة)"}
                      </span>
                      <span className="font-medium text-gray-700">
                        {component.quantity} كغ
                      </span>
                    </li>
                  )
                )}
              </ul>
            )}
          </div>
        )}

        {proposal.warnings.length > 0 && (
          <div className="space-y-1 rounded-lg border border-orange-200 bg-orange-50 p-2 text-xs text-orange-800">
            {proposal.warnings.map(
              (warning, index) => (
                <p key={index}>⚠️ {warning}</p>
              )
            )}
          </div>
        )}

        {!proposal.canSave && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              هذا الاقتراح غير مكتمل أو غير آمن
              حسب المساعد نفسه، ولا يمكن مراجعته
              للحفظ حتى تُستكمل البيانات.
            </span>
          </div>
        )}

        {hasUnknownIngredient && !isDelete && (
          <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-2 text-xs text-red-700">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              فيه مكوّن غير موجود في مكتبة
              الأعلاف الحالية - راجع الاقتراح
              قبل المتابعة.
            </span>
          </div>
        )}

        <Button
          type="button"
          size="sm"
          onClick={onReview}
          disabled={
            !proposal.canSave || isReviewing
          }
          className={
            isDelete
              ? "w-full bg-red-600 hover:bg-red-700"
              : "w-full bg-purple-600 hover:bg-purple-700"
          }
        >
          {isReviewing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              جاري التحضير للمراجعة...
            </>
          ) : (
            <>
              <ClipboardCheck className="mr-2 h-4 w-4" />
              {isDelete
                ? "مراجعة وتأكيد الحذف"
                : "مراجعة وحفظ العليقة"}
            </>
          )}
        </Button>

        <p className="text-center text-[11px] text-gray-500">
          لن يتم حفظ أو حذف أي شيء إلا بعد
          موافقتك الصريحة بشاشة المراجعة
        </p>
      </CardContent>
    </Card>
  )
}
