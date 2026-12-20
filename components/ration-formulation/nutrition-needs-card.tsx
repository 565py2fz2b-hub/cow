"use client"

import { AlertCircle, Info } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function NutritionNeedsCard(props: any) {
  const { targetIsMixed, aggregateNeeds, headCount, safeHeadCount, activeCows } = props
  // نزول حالة مسجل مع ΔBW صريح ≥0: التعبئة التقديرية
  // أُلغيت بالقيمة الصريحة، لا تجاهلًا لحقل note الولادة
  const bcsDropWithExplicitGain = (activeCows ?? []).some(
    (cow: { calvingBodyConditionScore?: number; bodyConditionScore: number; dailyWeightChangeKg?: number }) =>
      cow.calvingBodyConditionScore !== undefined &&
      cow.calvingBodyConditionScore > cow.bodyConditionScore &&
      cow.dailyWeightChangeKg !== undefined &&
      cow.dailyWeightChangeKg >= 0
  )

  return (
    <>
          <Card className="border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Info className="h-5 w-5 text-blue-600" />

                2️⃣ الاحتياجات الغذائية / Besoins nutritionnels
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-5">
              {targetIsMixed && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />

                    <div>
                      <p className="font-medium">
                        المجموعة تحتوي أنواع حيوانات مختلفة
                      </p>

                      <p className="mt-1">
                        افصل العجلات والأبقار الجافة والأبقار الحلوب
                        قبل إنشاء عليقة موحدة.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                <div className="rounded-lg border border-amber-200 bg-white p-3 text-center">
                  <p className="text-xs text-gray-600">
                    سعة الاستهلاك MS
                  </p>

                  <p dir="ltr" className="numeric-ltr text-2xl font-bold text-amber-900">
                    {aggregateNeeds.intakeCapacity.toFixed(
                      1
                    )}

                    <span className="ml-1 text-xs">
                      kg
                    </span>
                  </p>

                  {headCount > 1 && (
                    <p className="mt-1 text-xs text-amber-700">
                      {(
                        aggregateNeeds.intakeCapacity /
                        safeHeadCount
                      ).toFixed(1)}{" "}
                      kg / tête
                    </p>
                  )}

                  <p className="mt-1 text-xs text-amber-700">
                    سعة الإشغال:{" "}
                    {aggregateNeeds.intakeCapacityUEL.toFixed(
                      1
                    )}{" "}
                    {(activeCows ?? []).length > 0 &&
                    (activeCows ?? []).every(
                      (cow: {
                        animalCategory?: string
                        isHeifer?: boolean
                      }) =>
                        cow.animalCategory === "heifer" ||
                        cow.isHeifer === true
                    )
                      ? "UEL (تقريب UEB للعجلة)"
                      : "UEL"}
                  </p>
                </div>

                <div className="rounded-lg border border-blue-200 bg-white p-3 text-center">
                  <p className="text-xs text-gray-600">
                    طاقة UFL
                    {aggregateNeeds.correctionEEstimated &&
                      (aggregateNeeds.energy.correctionE ?? 0) > 0
                      ? " (شامل E تقديري)"
                      : ""}
                  </p>

                  <p dir="ltr" className="numeric-ltr text-2xl font-bold text-blue-900">
                    {aggregateNeeds.energy.total.toFixed(
                      1
                    )}
                  </p>

                  {headCount > 1 && (
                    <p className="mt-1 text-xs text-blue-700">
                      {(
                        aggregateNeeds.energy.total /
                        safeHeadCount
                      ).toFixed(1)}{" "}
                      UFL / tête
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-red-200 bg-white p-3 text-center">
                  <p className="text-xs text-gray-600">
                    بروتين PDI
                  </p>

                  <p dir="ltr" className="numeric-ltr text-2xl font-bold text-red-900">
                    {aggregateNeeds.protein.total.toFixed(
                      0
                    )}

                    <span className="ml-1 text-xs">
                      g
                    </span>
                  </p>

                  {headCount > 1 && (
                    <p className="mt-1 text-xs text-red-700">
                      {(
                        aggregateNeeds.protein.total /
                        safeHeadCount
                      ).toFixed(0)}{" "}
                      g / tête
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-cyan-200 bg-white p-3 text-center">
                  <p className="text-xs text-gray-600">
                    كالسيوم Ca
                  </p>

                  <p dir="ltr" className="numeric-ltr text-2xl font-bold text-cyan-900">
                    {aggregateNeeds.minerals.calcium.toFixed(
                      0
                    )}

                    <span className="ml-1 text-xs">
                      g
                    </span>
                  </p>

                  {headCount > 1 && (
                    <p className="mt-1 text-xs text-cyan-700">
                      {(
                        aggregateNeeds.minerals.calcium /
                        safeHeadCount
                      ).toFixed(1)}{" "}
                      g / tête
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-indigo-200 bg-white p-3 text-center">
                  <p className="text-xs text-gray-600">فوسفور P</p>
                  <p dir="ltr" className="numeric-ltr text-2xl font-bold text-indigo-900">
                    {(aggregateNeeds.minerals.phosphorus ?? 0).toFixed(0)}
                    <span className="ml-1 text-xs">g</span>
                  </p>
                  {headCount > 1 && (
                    <p dir="ltr" className="numeric-ltr mt-1 text-xs text-indigo-700">
                      {((aggregateNeeds.minerals.phosphorus ?? 0) / safeHeadCount).toFixed(1)} g / tête
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-violet-200 bg-white p-3 text-center">
                  <p className="text-xs text-gray-600">مغنيسيوم Mg</p>
                  <p dir="ltr" className="numeric-ltr text-2xl font-bold text-violet-900">
                    {(aggregateNeeds.minerals.magnesium ?? 0).toFixed(0)}
                    <span className="ml-1 text-xs">g</span>
                  </p>
                  {headCount > 1 && (
                    <p dir="ltr" className="numeric-ltr mt-1 text-xs text-violet-700">
                      {((aggregateNeeds.minerals.magnesium ?? 0) / safeHeadCount).toFixed(1)} g / tête
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-sky-200 bg-white p-3 text-center">
                  <p className="text-xs text-gray-600">
                    ماء الشرب / Eau
                  </p>

                  <p dir="ltr" className="numeric-ltr text-2xl font-bold text-sky-900">
                    {(aggregateNeeds.waterLiters ?? 0).toFixed(0)}

                    <span className="ml-1 text-xs">
                      L
                    </span>
                  </p>

                  {headCount > 1 && (
                    <p className="mt-1 text-xs text-sky-700">
                      {(
                        (aggregateNeeds.waterLiters ?? 0) /
                        safeHeadCount
                      ).toFixed(0)}{" "}
                      L / tête
                    </p>
                  )}
                </div>
              </div>

              <p className="text-xs text-gray-600">
                ماء الشرب تقدير إرشادي بمعادلة Murphy et al. 1983 (NRC 2001، دقتها R²=0.59 فلا تُقرأ قياسًا مطلقًا) من المادة
                الجافة المتوقعة والحليب، بافتراض صوديوم 0.2% من MS
                {aggregateNeeds.waterTemperatureAssumed
                  ? " وعلى افتراض حرارة صغرى 15°م (لم تُدخل) — أدخل الحرارة الصغرى في بيانات البقرة صيفًا، فكل درجة فوقها ترفع الماء 1.20 لتر/رأس"
                  : " وبالحرارة الصغرى المدخلة في بيانات البقرة"}
                .
              </p>

              <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-2">
                <div className="rounded-lg border bg-white p-3">
                  <p className="mb-2 font-medium text-blue-900">
                    تفاصيل الطاقة
                  </p>

                  <div className="space-y-1 text-gray-700">
                    <p>
                      الصيانة:{" "}
                      {aggregateNeeds.energy.maintenance.toFixed(
                        1
                      )}{" "}
                      UFL
                    </p>

                    <p>
                      الإنتاج:{" "}
                      {aggregateNeeds.energy.production.toFixed(
                        1
                      )}{" "}
                      UFL
                    </p>

                    <p>
                      الحمل:{" "}
                      {aggregateNeeds.energy.pregnancy.toFixed(
                        1
                      )}{" "}
                      UFL
                    </p>

                    <p>
                      النمو
                      {aggregateNeeds.energy.growthGainMerged
                        ? " (نمو أول إدرار وكسب ΔBW مدمجان بالأكبر، دون جمع)"
                        : ""}
                      :{" "}
                      {aggregateNeeds.energy.growth.toFixed(
                        2
                      )}{" "}
                      UFL
                    </p>

                    {(aggregateNeeds.energy.weightChangeAdjustment ?? 0) >
                      0 && (
                      <p>
                        كسب الوزن ΔBW: +
                        {aggregateNeeds.energy.weightChangeAdjustment.toFixed(
                          2
                        )}{" "}
                        UFL (الاحتياج قبلها{" "}
                        {(
                          aggregateNeeds.energy.total +
                          aggregateNeeds.energy.mobilisation
                        ).toFixed(2)}{" "}
                        UFL؛ المحسّن يملأ السعة الآمنة نحو
                        الإجمالي والتعبئة الفعلية هي العجز
                        المتبقي فقط)
                      </p>
                    )}

                    {(aggregateNeeds.energy.correctionE ?? 0) >
                      0 && (
                      <p>
                        تصحيح E
                        {aggregateNeeds.correctionEEstimated
                          ? " (تقديري بخشن نموذجي، يُستبدل بالخشن الفعلي في العليقة)"
                          : ""}
                        : +
                        {aggregateNeeds.energy.correctionE.toFixed(
                          2
                        )}{" "}
                        UFL
                      </p>
                    )}

                    {bcsDropWithExplicitGain && (
                      <p className="text-xs text-gray-500">
                        نزول الحالة منذ الولادة مسجل، لكن تعبئة
                        الاحتياطي التقديرية أُلغيت لأن ΔBW الصريح
                        (≥0) هو المرجع الحالي.
                      </p>
                    )}

                    {(aggregateNeeds.energy.mobilisation ?? 0) >
                      0 && (
                      <p>
                        أقصى تعبئة احتياطي مسموحة: −
                        {aggregateNeeds.energy.mobilisation.toFixed(
                          2
                        )}{" "}
                        UFL
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-lg border bg-white p-3">
                  <p className="mb-2 font-medium text-red-900">
                    تفاصيل البروتين
                  </p>

                  <div className="space-y-1 text-gray-700">
                    <p>
                      الصيانة:{" "}
                      {aggregateNeeds.protein.maintenance.toFixed(
                        0
                      )}{" "}
                      g PDI
                    </p>

                    <p>
                      الإنتاج:{" "}
                      {aggregateNeeds.protein.production.toFixed(
                        0
                      )}{" "}
                      g PDI
                    </p>

                    <p>
                      الحمل:{" "}
                      {aggregateNeeds.protein.pregnancy.toFixed(
                        0
                      )}{" "}
                      g PDI
                    </p>

                    <p>
                      النمو:{" "}
                      {aggregateNeeds.protein.growth.toFixed(
                        0
                      )}{" "}
                      g PDI
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

    </>
  )
}
