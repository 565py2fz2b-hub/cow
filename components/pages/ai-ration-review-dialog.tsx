"use client"

import {
  AlertCircle,
  CheckCircle,
  Loader2,
  ShieldAlert,
  Trash2,
} from "lucide-react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useFarmSettings, formatMoney } from "@/hooks/use-farm-settings"

import type { FeedIngredient } from "@/types"
import type { RationReviewResult } from "@/lib/ai/ration-review"

interface AIRationReviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  reviewResult: RationReviewResult | null
  feedLibrary: FeedIngredient[]
  onConfirm: () => void
  onCancel: () => void
  isSaving: boolean
}

// شاشة المراجعة الإلزامية - هذي المرة الوحيدة اللي فيها زر يحفظ فعلياً بـ localStorage
// المستخدم هو من يضغط "تأكيد الحفظ"؛ الذكاء الاصطناعي لا يقدر يصل هنا لوحده
export function AIRationReviewDialog({
  open,
  onOpenChange,
  reviewResult,
  feedLibrary,
  onConfirm,
  onCancel,
  isSaving,
}: AIRationReviewDialogProps) {
  const [farmSettings] = useFarmSettings()
  const isDelete =
    reviewResult?.action === "delete_ration"

  const ration = reviewResult?.ration

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onCancel()
        }

        onOpenChange(nextOpen)
      }}
    >
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-purple-600" />
            مراجعة قبل الحفظ / Vérification avant sauvegarde
          </DialogTitle>
          <DialogDescription>
            هذي معاينة محسوبة فعلياً من بيانات
            مزرعتك. ما راح يتغير أي شيء في
            عليقاتك إلا لو ضغطت &quot;تأكيد
            الحفظ&quot; بالأسفل.
          </DialogDescription>
        </DialogHeader>

        {!reviewResult ? (
          <div className="flex items-center justify-center py-10 text-gray-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            جاري تجهيز المعاينة...
          </div>
        ) : isDelete ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">
              <Trash2 className="h-5 w-5 shrink-0" />
              <p className="text-sm">
                بتأكيدك، بتُحذف هذي العليقة
                نهائياً من قسم تكوين العلائق.
                هذا الإجراء لا يمكن التراجع
                عنه.
              </p>
            </div>

            <p className="text-sm text-gray-600">
              معرف العليقة المطلوب حذفها:{" "}
              <span className="font-mono">
                {reviewResult.deletedRationId}
              </span>
            </p>
          </div>
        ) : ration ? (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="font-bold text-gray-900">
                  {ration.name}
                </h4>
                <p className="text-sm text-gray-600">
                  {ration.targetGroup}
                </p>
              </div>

              {ration.isBalanced ? (
                <Badge className="bg-green-100 text-green-800">
                  <CheckCircle className="mr-1 h-3 w-3" />
                  متوازنة
                </Badge>
              ) : (
                <Badge className="bg-orange-100 text-orange-800">
                  <AlertCircle className="mr-1 h-3 w-3" />
                  تحتاج مراجعة
                </Badge>
              )}
            </div>

            <div className="rounded-lg border p-3">
              <p className="mb-2 text-xs font-medium text-gray-500">
                المكونات (كغ مادة جافة/يوم):
              </p>
              <ul className="space-y-1 text-sm">
                {ration.components.map(
                  (component, index) => {
                    const feed =
                      feedLibrary.find(
                        (item) =>
                          item.id ===
                          component.ingredientId
                      )

                    return (
                      <li
                        key={`${component.ingredientId}-${index}`}
                        className="flex items-center justify-between"
                      >
                        <span className="text-gray-800">
                          {feed?.nameAr ||
                            feed?.name ||
                            component.ingredientId}
                        </span>
                        <span className="font-medium text-gray-700">
                          {component.quantity} كغ
                        </span>
                      </li>
                    )
                  }
                )}
              </ul>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-lg bg-blue-50 p-2">
                <p className="text-gray-600">MS</p>
                <p className="font-bold text-blue-900">
                  {ration.totalDryMatter.toFixed(1)} kg
                </p>
              </div>
              <div className="rounded-lg bg-green-50 p-2">
                <p className="text-gray-600">UFL</p>
                <p className="font-bold text-green-900">
                  {ration.totalUFL.toFixed(1)}
                </p>
              </div>
              <div className="rounded-lg bg-purple-50 p-2">
                <p className="text-gray-600">PDI</p>
                <p className="font-bold text-purple-900">
                  {ration.totalPDI.toFixed(0)} g
                </p>
              </div>
              <div className="rounded-lg bg-yellow-50 p-2">
                <p className="text-gray-600">NDF</p>
                <p className="font-bold text-yellow-900">
                  {ration.totalNDF.toFixed(1)}%
                </p>
              </div>
              <div className="rounded-lg bg-cyan-50 p-2">
                <p className="text-gray-600">Ca</p>
                <p className="font-bold text-cyan-900">
                  {ration.totalCalcium.toFixed(1)} g
                </p>
              </div>
              <div className="rounded-lg bg-gray-100 p-2">
                <p className="text-gray-600">التكلفة/يوم</p>
                <p className="font-bold text-gray-900">
                  {formatMoney(ration.costPerDay, farmSettings)}
                </p>
              </div>
            </div>

            {ration.warnings.length > 0 && (
              <div className="space-y-1 rounded-lg border border-orange-200 bg-orange-50 p-3 text-sm text-orange-800">
                <p className="font-medium">
                  تحذيرات:
                </p>
                {ration.warnings.map(
                  (warning, index) => (
                    <p key={index}>
                      ⚠️ {warning}
                    </p>
                  )
                )}
              </div>
            )}

            {ration.recommendations.length >
              0 && (
              <div className="space-y-1 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
                <p className="font-medium">
                  توصيات:
                </p>
                {ration.recommendations.map(
                  (recommendation, index) => (
                    <p key={index}>
                      • {recommendation}
                    </p>
                  )
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            تعذر تجهيز معاينة صالحة لهذي
            العليقة.
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isSaving}
          >
            إلغاء / Annuler
          </Button>

          <Button
            type="button"
            onClick={onConfirm}
            disabled={
              !reviewResult || isSaving
            }
            className={
              isDelete
                ? "bg-red-600 hover:bg-red-700"
                : "bg-green-600 hover:bg-green-700"
            }
          >
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                جاري الحفظ...
              </>
            ) : isDelete ? (
              <>
                <Trash2 className="mr-2 h-4 w-4" />
                تأكيد الحذف
              </>
            ) : (
              <>
                <CheckCircle className="mr-2 h-4 w-4" />
                تأكيد الحفظ
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
