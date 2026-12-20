"use client"

import { AlertCircle, CheckCircle } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { calculateIofcLocal, formatMoney } from "@/hooks/use-farm-settings"

export function RationAnalysis(props: any) {
  const { analysisResult, aggregateNeeds, headCount, averageSummary, intakeUtilization, forageLevel, calciumRatio, phosphorusRatio, magnesiumRatio, calciumToPhosphorusRatio, farmSettings, milkLitersPerHead } = props
  const iofc = analysisResult
    ? calculateIofcLocal({
        milkLitersPerHead: milkLitersPerHead ?? 0,
        milkPricePerLiter: farmSettings?.milkPricePerLiter,
        feedCostPerHead: (analysisResult.rationCost ?? 0) / Math.max(1, headCount),
      })
    : null

  return (
    <>
          {analysisResult && (
            <Card
              className={
                analysisResult.verdict === "balanced" ||
                (!analysisResult.verdict && analysisResult.isBalanced)
                  ? "border-green-300"
                  : analysisResult.verdict === "critical_deficit" ||
                      analysisResult.verdict === "balanced_provisional"
                    ? "border-amber-400"
                    : "border-orange-300"
              }
            >
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {analysisResult.verdict === "balanced" ||
                  (!analysisResult.verdict &&
                    analysisResult.isBalanced) ? (
                    <>
                      <CheckCircle className="h-5 w-5 text-green-600" />

                      عليقة متوازنة بالكامل
                    </>
                  ) : analysisResult.verdict ===
                    "balanced_provisional" ? (
                    <>
                      <AlertCircle className="h-5 w-5 text-amber-600" />

                      متوازنة مبدئيًا — بيانات كرش ناقصة
                    </>
                  ) : analysisResult.verdict ===
                    "critical_deficit" ? (
                    <>
                      <AlertCircle className="h-5 w-5 text-amber-600" />

                      أفضل ممكن ضمن السعة — عجز حرج
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-5 w-5 text-orange-600" />

                      العليقة تحتاج إلى تحسين
                    </>
                  )}
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-4">
                {(!analysisResult.isBalanced ||
                  analysisResult.verdict === "balanced_provisional") &&
                  (analysisResult.balanceReasons?.length ?? 0) > 0 && (
                    <div className="space-y-1 rounded bg-orange-50 p-3 text-sm text-orange-900">
                      <p className="font-medium">{analysisResult.verdict === "balanced_provisional" ? "سبب الحكم المبدئي:" : "أسباب عدم التوازن:"}</p>
                      {analysisResult.balanceReasons.map(
                        (reason: string, index: number) => (
                          <p key={`reason-${index}`}>• {reason}</p>
                        )
                      )}
                    </div>
                  )}
                {((analysisResult.maxMobilisationUfl ?? 0) > 0 ||
                  (analysisResult.explicitWeightLossCreditUfl ?? 0) > 0) && (
                  <p className="text-sm text-gray-700">
                    الاحتياج قبل أي خصم (تعبئة/فقد وزن صريح){" "}
                    {analysisResult.grossEnergyNeed.toFixed(2)} UFL،
                    الخصم المسموح{" "}
                    {(
                      (analysisResult.maxMobilisationUfl ?? 0) +
                      (analysisResult.explicitWeightLossCreditUfl ?? 0)
                    ).toFixed(2)}{" "}
                    UFL،
                    والعجز المتبقي الفعلي{" "}
                    {analysisResult.residualMobilisationUflPerHead.toFixed(2)}{" "}
                    UFL/رأس/يوم (
                    {(analysisResult.energyBalanceVsGrossPercent ?? 0).toFixed(1)}
                    % من الإجمالي)
                  </p>
                )}
                {/* الإجماليات */}
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  <div className="rounded bg-blue-50 p-3 text-center">
                    <p className="text-xs text-gray-600">
                      المادة الجافة MS
                    </p>

                    <p dir="ltr" className="numeric-ltr text-xl font-bold">
                      {analysisResult.totalDM.toFixed(
                        1
                      )}
                    </p>

                    <p className="text-xs text-gray-600">
                      السعة:{" "}
                      {analysisResult.intakeCapacity.toFixed(
                        1
                      )}
                    </p>
                  </div>

                  <div className="rounded bg-green-50 p-3 text-center">
                    <p className="text-xs text-gray-600">
                      الطاقة UFL
                    </p>

                    <p dir="ltr" className="numeric-ltr text-xl font-bold">
                      {analysisResult.totalUFL.toFixed(
                        1
                      )}
                    </p>

                    <p className="text-xs text-gray-600">
                      الاحتياج
                      {((analysisResult.maxMobilisationUfl ?? 0) > 0 ||
                  (analysisResult.explicitWeightLossCreditUfl ?? 0) > 0)
                        ? " قبل التعبئة"
                        : aggregateNeeds.correctionEEstimated
                          ? " (شامل E تقديري)"
                          : ""}
                      :{" "}
                      {(((analysisResult.maxMobilisationUfl ?? 0) > 0 ||
                  (analysisResult.explicitWeightLossCreditUfl ?? 0) > 0)
                        ? analysisResult.grossEnergyNeed
                        : aggregateNeeds.energy.total
                      ).toFixed(1)}
                    </p>
                  </div>

                  <div className="rounded bg-purple-50 p-3 text-center">
                    <p className="text-xs text-gray-600">
                      البروتين PDI
                    </p>

                    <p dir="ltr" className="numeric-ltr text-xl font-bold">
                      {analysisResult.totalPDI.toFixed(
                        0
                      )}
                    </p>

                    <p className="text-xs text-gray-600">
                      الاحتياج:{" "}
                      {aggregateNeeds.protein.total.toFixed(
                        0
                      )}
                    </p>
                  </div>

                  <div className="rounded bg-yellow-50 p-3 text-center">
                    <p className="text-xs text-gray-600">
                      الألياف NDF
                    </p>

                    <p dir="ltr" className="numeric-ltr text-xl font-bold">
                      {analysisResult.totalNDF.toFixed(
                        1
                      )}
                      %
                    </p>

                    <p className="text-xs text-gray-600">
                      أعلاف خشنة:{" "}
                      {analysisResult.foragePercent.toFixed(
                        1
                      )}
                      %
                    </p>
                  </div>
                </div>

                {/* نشا كلي ومتحلل كرشيًا (مقرر Nutrition animale) */}
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded bg-amber-50 p-3 text-center">
                    <p className="text-xs text-gray-600">النشا الكلي % MS</p>
                    <p dir="ltr" className="numeric-ltr text-xl font-bold">
                      {analysisResult.starchPercent !== null &&
                      analysisResult.starchPercent !== undefined
                        ? `${analysisResult.starchPercent.toFixed(1)}%`
                        : "غير مكتمل البيانات"}
                    </p>
                  </div>
                  <div className="rounded bg-orange-50 p-3 text-center">
                    <p className="text-xs text-gray-600">
                      نشا متحلل كرشيًا % MS (حد عملي 20%)
                    </p>
                    <p dir="ltr" className="numeric-ltr text-xl font-bold">
                      {analysisResult.rumenDegradableStarchPercent !==
                        null &&
                      analysisResult.rumenDegradableStarchPercent !==
                        undefined
                        ? `${analysisResult.rumenDegradableStarchPercent.toFixed(1)}%`
                        : "غير مكتمل البيانات"}
                    </p>
                  </div>
                </div>

                {/* مؤشرات التوازن */}
                <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
                  <div className="rounded-lg border p-3">
                    <p className="text-gray-600">
                      {((analysisResult.maxMobilisationUfl ?? 0) > 0 ||
                  (analysisResult.explicitWeightLossCreditUfl ?? 0) > 0)
                        ? "توازن الطاقة مقابل الإجمالي قبل الخصم"
                        : "توازن الطاقة"}
                    </p>

                    <p
                      dir="ltr" className={`numeric-ltr text-lg font-bold ${
                        analysisResult.energyBalance <
                        -5
                          ? "text-red-600"
                          : analysisResult.energyBalance >
                                10 &&
                              (analysisResult.maxMobilisationUfl ?? 0) ===
                                0
                            ? "text-orange-600"
                            : "text-green-600"
                      }`}
                    >
                      {(((analysisResult.maxMobilisationUfl ?? 0) > 0 ||
                  (analysisResult.explicitWeightLossCreditUfl ?? 0) > 0)
                        ? (analysisResult.energyBalanceVsGrossPercent ?? 0)
                        : analysisResult.energyBalance
                      ).toFixed(1)}
                      %
                    </p>
                  </div>

                  <div className="rounded-lg border p-3">
                    <p className="text-gray-600">
                      توازن البروتين
                    </p>

                    <p
                      dir="ltr" className={`numeric-ltr text-lg font-bold ${
                        analysisResult.proteinBalance <
                        -5
                          ? "text-red-600"
                          : analysisResult.proteinBalance >
                              15
                            ? "text-orange-600"
                            : "text-green-600"
                      }`}
                    >
                      {analysisResult.proteinBalance.toFixed(
                        1
                      )}
                      %
                    </p>
                  </div>

                  <div className="rounded-lg border p-3">
                    <p className="text-gray-600">
                      قيمة الإشغال
                    </p>

                    <p dir="ltr" className="numeric-ltr text-lg font-bold">
                      {(
                        analysisResult.dietFillValue ??
                        0
                      ).toFixed(2)}
                    </p>
                  </div>
                </div>

                {/* متوسط الرأس الواحد */}
                <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4">
                  <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div>
                      <h4 className="font-bold text-cyan-950">
                        📊 متوسط الرأس الواحد
                      </h4>

                      <p className="text-xs text-cyan-800">
                        Moyenne par tête
                      </p>
                    </div>

                    <Badge className="w-fit bg-cyan-100 text-cyan-900 hover:bg-cyan-100">
                      {headCount}{" "}
                      {headCount > 1
                        ? "رؤوس"
                        : "رأس"}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
                    <div className="rounded-lg border border-cyan-100 bg-white p-3 text-center">
                      <p className="text-xs text-gray-600">
                        MS / tête
                      </p>

                      <p dir="ltr" className="numeric-ltr mt-1 text-lg font-bold text-cyan-950">
                        {averageSummary.dryMatter.toFixed(
                          2
                        )}
                      </p>

                      <p className="text-xs text-gray-500">
                        kg MS
                      </p>
                    </div>

                    <div className="rounded-lg border border-green-100 bg-white p-3 text-center">
                      <p className="text-xs text-gray-600">
                        UFL / tête
                      </p>

                      <p dir="ltr" className="numeric-ltr mt-1 text-lg font-bold text-green-700">
                        {averageSummary.ufl.toFixed(
                          2
                        )}
                      </p>

                      <p className="text-xs text-gray-500">
                        UFL
                      </p>
                    </div>

                    <div className="rounded-lg border border-purple-100 bg-white p-3 text-center">
                      <p className="text-xs text-gray-600">
                        PDI / tête
                      </p>

                      <p dir="ltr" className="numeric-ltr mt-1 text-lg font-bold text-purple-700">
                        {averageSummary.pdi.toFixed(
                          0
                        )}
                      </p>

                      <p className="text-xs text-gray-500">
                        g PDI
                      </p>
                    </div>

                    <div className="rounded-lg border border-orange-100 bg-white p-3 text-center">
                      <p className="text-xs text-gray-600">
                        سعة الاستهلاك / tête
                      </p>

                      <p dir="ltr" className="numeric-ltr mt-1 text-lg font-bold text-orange-700">
                        {averageSummary.intake.toFixed(
                          2
                        )}
                      </p>

                      <p className="text-xs text-gray-500">
                        kg MS
                      </p>
                    </div>

                    <div className="rounded-lg border border-blue-100 bg-white p-3 text-center">
                      <p className="text-xs text-gray-600">
                        Ca / tête
                      </p>

                      <p dir="ltr" className="numeric-ltr mt-1 text-lg font-bold text-blue-700">
                        {averageSummary.calcium.toFixed(
                          1
                        )}
                      </p>

                      <p className="text-xs text-gray-500">
                        g
                      </p>
                    </div>

                    <div className="rounded-lg border border-indigo-100 bg-white p-3 text-center">
                      <p className="text-xs text-gray-600">
                        P / tête
                      </p>

                      <p dir="ltr" className="numeric-ltr mt-1 text-lg font-bold text-indigo-700">
                        {averageSummary.phosphorus.toFixed(
                          1
                        )}
                      </p>

                      <p className="text-xs text-gray-500">
                        g
                      </p>
                    </div>
                  </div>

                  {/* كثافة العليقة */}
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
                      <p className="text-xs text-blue-700">
                        الكثافة الطاقية
                      </p>

                      <p dir="ltr" className="numeric-ltr mt-1 text-2xl font-bold text-blue-950">
                        {averageSummary.density.toFixed(
                          2
                        )}
                      </p>

                      <p className="text-sm text-blue-800">
                        UFL/kg MS
                      </p>
                    </div>

                    <div className="rounded-lg border border-purple-200 bg-purple-50 p-4">
                      <p className="text-xs text-purple-700">
                        الكثافة البروتينية
                      </p>

                      <p dir="ltr" className="numeric-ltr mt-1 text-2xl font-bold text-purple-950">
                        {averageSummary.proteinDensity.toFixed(
                          0
                        )}
                      </p>

                      <p className="text-sm text-purple-800">
                        g PDI/kg MS
                      </p>
                    </div>
                  </div>

                  {/* مؤشرات إضافية */}
                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-3">
                    <div className="rounded-lg bg-white p-3">
                      <p className="text-xs text-gray-500">
                        استغلال السعة
                      </p>

                      <p className="font-bold text-gray-900">
                        {intakeUtilization.toFixed(
                          1
                        )}
                        %
                      </p>
                    </div>

                    <div className="rounded-lg bg-white p-3">
                      <p className="text-xs text-gray-500">
                        أعلاف خشنة
                      </p>

                      <p className="font-bold text-gray-900">
                        {forageLevel.toFixed(
                          1
                        )}
                        %
                      </p>
                    </div>

                    <div className="rounded-lg bg-white p-3">
                      <p className="text-xs text-gray-500">
                        تغطية Ca
                      </p>

                      <p className="font-bold text-gray-900">
                        {calciumRatio.toFixed(
                          1
                        )}
                        %
                      </p>
                    </div>

                    <div className="rounded-lg bg-white p-3">
                      <p className="text-xs text-gray-500">Mg / tête</p>
                      <p dir="ltr" className="numeric-ltr font-bold text-gray-900">
                        {(averageSummary.magnesium ?? 0).toFixed(1)} g
                      </p>
                    </div>

                    <div className="rounded-lg bg-white p-3">
                      <p className="text-xs text-gray-500">تغطية P</p>
                      <p dir="ltr" className="numeric-ltr font-bold text-gray-900">
                        {(phosphorusRatio ?? 0).toFixed(1)}%
                      </p>
                    </div>

                    <div className="rounded-lg bg-white p-3">
                      <p className="text-xs text-gray-500">تغطية Mg</p>
                      <p dir="ltr" className="numeric-ltr font-bold text-gray-900">
                        {(magnesiumRatio ?? 0).toFixed(1)}%
                      </p>
                    </div>

                    <div className="rounded-lg bg-white p-3">
                      <p className="text-xs text-gray-500">
                        Ca:P إجمالي
                      </p>

                      <p className="font-bold text-gray-900">
                        {calciumToPhosphorusRatio.toFixed(
                          2
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <h4 className="font-bold text-emerald-950">هامش الحليب فوق العلف IOFC / رأس / يوم</h4>
                  {iofc ? (
                    <div className="mt-2 grid grid-cols-3 gap-3 text-center">
                      <div>
                        <p className="text-xs text-gray-600">دخل الحليب</p>
                        <p dir="ltr" className="numeric-ltr text-lg font-extrabold">{formatMoney(iofc.milkRevenuePerHead, farmSettings)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-600">كلفة العلف</p>
                        <p dir="ltr" className="numeric-ltr text-lg font-extrabold">{formatMoney(iofc.feedCostPerHead, farmSettings)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-600">IOFC</p>
                        <p dir="ltr" className={`numeric-ltr text-lg font-extrabold ${iofc.iofcPerHead < 0 ? "text-red-700" : "text-emerald-800"}`}>
                          {formatMoney(iofc.iofcPerHead, farmSettings)}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-gray-600">
                      أدخل سعر لتر الحليب في إعدادات المزرعة (لوحة التحكم) لعرض IOFC هنا.
                    </p>
                  )}
                </div>

                {(analysisResult.waterLiters ?? 0) > 0 && (
                  <p className="text-sm text-gray-700">
                    ماء الشرب التقديري (Murphy 1983، R²=0.59،
                    من صوديوم العليقة الفعلي):{" "}
                    {(
                      analysisResult.averagePerHead
                        ?.waterLiters ??
                      analysisResult.waterLiters
                    ).toFixed(0)}{" "}
                    لتر/رأس/يوم
                    {analysisResult.dryCowWaterLitersPerHead != null && (
                      <>
                        {" "}— وللجافة بمعادلة Holter &amp; Urban 1992
                        للمقارنة:{" "}
                        {analysisResult.dryCowWaterLitersPerHead.toFixed(0)}{" "}
                        لتر/رأس/يوم
                      </>
                    )}
                  </p>
                )}

                {/* التنبيهات */}
                {analysisResult.warnings.length >
                  0 && (
                  <div className="space-y-2">
                    <p className="font-medium text-orange-900">
                      التنبيهات
                    </p>

                    {analysisResult.warnings.map(
                      (
                        warning: string,
                        index: number
                      ) => (
                        <p
                          key={`warning-${index}`}
                          className="rounded bg-orange-50 p-2 text-sm text-orange-800"
                        >
                          {warning}
                        </p>
                      )
                    )}
                  </div>
                )}

                {/* جودة بيانات المكتبة: إشعار هادئ قابل للطي
                    منفصل عن التنبيهات السريرية */}
                {(analysisResult.dataQualityNotices?.length ?? 0) > 0 && (
                  <details className="rounded bg-gray-50 p-2 text-sm text-gray-600">
                    <summary className="cursor-pointer font-medium">
                      ℹ️ جودة بيانات المكتبة ({analysisResult.dataQualityNotices.length} فحص ناقص — اضغط للتفاصيل)
                    </summary>
                    <div className="mt-2 space-y-1">
                      {analysisResult.dataQualityNotices.map(
                        (notice: string, index: number) => (
                          <p key={`data-quality-${index}`}>{notice}</p>
                        )
                      )}
                    </div>
                  </details>
                )}

                {/* التوصيات */}
                {analysisResult.recommendations.length >
                  0 && (
                  <div className="space-y-2">
                    <p className="font-medium text-blue-900">
                      التوصيات
                    </p>

                    {analysisResult.recommendations.map(
                      (
                        recommendation: string,
                        index: number
                      ) => (
                        <p
                          key={`recommendation-${index}`}
                          className="rounded bg-blue-50 p-2 text-sm text-blue-800"
                        >
                          {recommendation}
                        </p>
                      )
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

    </>
  )
}
