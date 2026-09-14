"use client"

import { AnimatePresence, motion } from "framer-motion"
import { AlertCircle, Brain, CheckCircle, ChevronDown, ChevronUp, Download, Info, Plus, Save, Sparkles, Trash2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { QuantityUnitInput } from "./quantity-unit-input"
import type { Ration } from "@/types"

export function SavedRations(props: any) {
  const { rations, expandedRationId, setExpandedRationId, setPrintRationId, setRations, feedLibrary, getRationFormulaRows, formatQuantity, formatFreshWeight, getFreshWeight } = props

  return (
    <>
      {rations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-3">
                  <span>
                    الوجبات المحفوظة / Rations sauvegardées
                  </span>

                  <Badge variant="outline">
                    {rations.length} وجبة
                  </Badge>
                </CardTitle>
              </CardHeader>

              <CardContent>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {rations.map(
                    (ration: Ration) => {
                      const isExpanded =
                        expandedRationId ===
                        ration.id

                      const formulaRows =
                        getRationFormulaRows(
                          ration
                        )

                      const savedHeadCount =
                        Number.isFinite(
                          ration.headCount
                        ) &&
                        (
                          ration.headCount ??
                          0
                        ) > 1
                          ? (ration.headCount as number)
                          : 1

                      const savedEnergyDensity =
                        ration.totalDryMatter >
                        0
                          ? ration.totalUFL /
                            ration.totalDryMatter
                          : 0

                      const savedProteinDensity =
                        ration.totalDryMatter >
                        0
                          ? ration.totalPDI /
                            ration.totalDryMatter
                          : 0

                      return (
                        <motion.div
                          key={
                            ration.id
                          }
                          initial={{
                            opacity: 0,
                            scale: 0.97,
                          }}
                          animate={{
                            opacity: 1,
                            scale: 1,
                          }}
                        >
                          <Card
                            className={
                              ration.isBalanced
                                ? "border-green-300"
                                : "border-orange-300"
                            }
                          >
                            <CardContent className="p-4">
                              <div className="mb-3 flex items-start justify-between gap-3">
                                <div>
                                  <h4 className="font-bold">
                                    {
                                      ration.name
                                    }
                                  </h4>

                                  <p className="text-sm text-gray-600">
                                    {
                                      ration.targetGroup
                                    }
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

                                    تحتاج تحسين
                                  </Badge>
                                )}
                              </div>

                              {/* إجماليات الوجبة المحفوظة */}
                              <div className="grid grid-cols-3 gap-2 text-xs">
                                <div>
                                  <span className="text-gray-600">
                                    MS{" "}
                                    {savedHeadCount >
                                    1
                                      ? "إجمالي"
                                      : ""}
                                    :
                                  </span>

                                  <p className="font-medium">
                                    {ration.totalDryMatter.toFixed(
                                      1
                                    )}{" "}
                                    kg
                                  </p>
                                </div>

                                <div>
                                  <span className="text-gray-600">
                                    UFL:
                                  </span>

                                  <p className="font-medium">
                                    {ration.totalUFL.toFixed(
                                      1
                                    )}
                                  </p>
                                </div>

                                <div>
                                  <span className="text-gray-600">
                                    Coût/يوم:
                                  </span>

                                  <p className="font-medium">
                                    {ration.costPerDay.toFixed(
                                      2
                                    )}
                                    €
                                  </p>
                                </div>
                              </div>

                              {/* متوسط الرأس للوجبة المحفوظة */}
                              <div className="mt-3 rounded-lg border border-cyan-200 bg-cyan-50 p-3">
                                <div className="mb-2 flex items-center justify-between gap-2">
                                  <p className="text-xs font-semibold text-cyan-900">
                                    📊 متوسط الرأس الواحد
                                  </p>

                                  <span className="text-xs text-cyan-700">
                                    Moyenne par tête
                                  </span>
                                </div>

                                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                                  <div className="rounded bg-white p-2">
                                    <span className="text-gray-600">
                                      MS/رأس:
                                    </span>

                                    <p className="font-medium text-cyan-900">
                                      {(
                                        ration.totalDryMatter /
                                        savedHeadCount
                                      ).toFixed(
                                        2
                                      )}{" "}
                                      kg
                                    </p>
                                  </div>

                                  <div className="rounded bg-white p-2">
                                    <span className="text-gray-600">
                                      UFL/رأس:
                                    </span>

                                    <p className="font-medium text-green-800">
                                      {(
                                        ration.totalUFL /
                                        savedHeadCount
                                      ).toFixed(
                                        2
                                      )}
                                    </p>
                                  </div>

                                  <div className="rounded bg-white p-2">
                                    <span className="text-gray-600">
                                      PDI/رأس:
                                    </span>

                                    <p className="font-medium text-purple-800">
                                      {(
                                        ration.totalPDI /
                                        savedHeadCount
                                      ).toFixed(
                                        0
                                      )}{" "}
                                      g
                                    </p>
                                  </div>

                                  <div className="rounded bg-white p-2">
                                    <span className="text-gray-600">
                                      Ca/رأس:
                                    </span>

                                    <p className="font-medium text-blue-800">
                                      {(
                                        ration.totalCalcium /
                                        savedHeadCount
                                      ).toFixed(
                                        1
                                      )}{" "}
                                      g
                                    </p>
                                  </div>

                                  <div className="rounded bg-white p-2">
                                    <span className="text-gray-600">
                                      P/رأس:
                                    </span>

                                    <p className="font-medium text-indigo-800">
                                      {(
                                        ration.totalPhosphorus /
                                        savedHeadCount
                                      ).toFixed(
                                        1
                                      )}{" "}
                                      g
                                    </p>
                                  </div>

                                  <div className="rounded bg-white p-2">
                                    <span className="text-gray-600">
                                      تكلفة/رأس:
                                    </span>

                                    <p className="font-medium text-emerald-800">
                                      {(
                                        ration.costPerDay /
                                        savedHeadCount
                                      ).toFixed(
                                        2
                                      )}
                                      €
                                    </p>
                                  </div>
                                </div>

                                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                                  <div className="rounded border border-blue-100 bg-blue-50 p-2">
                                    <span className="text-blue-700">
                                      كثافة الطاقة:
                                    </span>

                                    <p className="font-bold text-blue-950">
                                      {savedEnergyDensity.toFixed(
                                        2
                                      )}{" "}
                                      UFL/kg MS
                                    </p>
                                  </div>

                                  <div className="rounded border border-purple-100 bg-purple-50 p-2">
                                    <span className="text-purple-700">
                                      كثافة البروتين:
                                    </span>

                                    <p className="font-bold text-purple-950">
                                      {savedProteinDensity.toFixed(
                                        0
                                      )}{" "}
                                      g PDI/kg MS
                                    </p>
                                  </div>
                                </div>
                              </div>

                              {/* أزرار الوجبة المحفوظة */}
                              <div className="mt-3 flex gap-2 border-t pt-3">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="flex-1 text-xs"
                                  onClick={() =>
                                    setExpandedRationId(
                                      isExpanded
                                        ? null
                                        : ration.id
                                    )
                                  }
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="mr-1 h-3.5 w-3.5" />
                                  ) : (
                                    <ChevronDown className="mr-1 h-3.5 w-3.5" />
                                  )}

                                  التركيبة / Formule
                                </Button>

                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="flex-1 text-xs"
                                  onClick={() =>
                                    setPrintRationId(
                                      ration.id
                                    )
                                  }
                                >
                                  <Download className="mr-1 h-3.5 w-3.5" />

                                  تحميل PDF
                                </Button>

                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    setRations(
                                      rations.filter(
                                        (
                                          savedRation: Ration
                                        ) =>
                                          savedRation.id !==
                                          ration.id
                                      )
                                    )
                                  }
                                  title="حذف الوجبة"
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                                </Button>
                              </div>

                              {/* تركيبة الوجبة المحفوظة */}
                              <AnimatePresence>
                                {isExpanded && (
                                  <motion.div
                                    initial={{
                                      opacity: 0,
                                      height: 0,
                                    }}
                                    animate={{
                                      opacity: 1,
                                      height:
                                        "auto",
                                    }}
                                    exit={{
                                      opacity: 0,
                                      height: 0,
                                    }}
                                    className="overflow-hidden"
                                  >
                                    <div className="mt-2 overflow-x-auto border-t pt-2">
                                      <table className="w-full min-w-[480px] text-xs">
                                        <thead>
                                          <tr className="border-b text-gray-500">
                                            <th className="py-1 text-right font-medium">
                                              المكوّن
                                            </th>

                                            <th className="py-1 text-left font-medium">
                                              MS
                                            </th>

                                            <th className="py-1 text-left font-medium">
                                              طازج/as-fed
                                            </th>

                                            {savedHeadCount >
                                              1 && (
                                              <th className="py-1 text-left font-medium">
                                                MS/رأس
                                              </th>
                                            )}

                                            <th className="py-1 text-left font-medium">
                                              %
                                            </th>
                                          </tr>
                                        </thead>

                                        <tbody>
                                          {formulaRows.map(
                                            (
                                              row: { name: string; quantity: number; percent: number; dryMatter: number },
                                              index: number
                                            ) => (
                                              <tr
                                                key={`${ration.id}-${index}`}
                                                className="border-b border-gray-100 last:border-0"
                                              >
                                                <td className="py-1 text-gray-800">
                                                  {
                                                    row.name
                                                  }
                                                </td>

                                                <td className="py-1 text-left text-gray-600">
                                                  {formatQuantity(
                                                    row.quantity
                                                  )}
                                                </td>

                                                <td className="py-1 text-left text-blue-700">
                                                  {formatFreshWeight(
                                                    row.quantity,
                                                    row.dryMatter
                                                  )}
                                                </td>

                                                {savedHeadCount >
                                                  1 && (
                                                  <td className="py-1 text-left text-cyan-700">
                                                    {formatQuantity(
                                                      row.quantity /
                                                        savedHeadCount
                                                    )}
                                                  </td>
                                                )}

                                                <td className="py-1 text-left text-gray-600">
                                                  {row.percent.toFixed(
                                                    1
                                                  )}
                                                  %
                                                </td>
                                              </tr>
                                            )
                                          )}
                                        </tbody>
                                      </table>
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </CardContent>
                          </Card>
                        </motion.div>
                      )
                    }
                  )}
                </div>
              </CardContent>
            </Card>
      )}
    </>
  )
}
