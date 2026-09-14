"use client"

import { AnimatePresence, motion } from "framer-motion"
import { AlertCircle, Brain, Calculator, CheckCircle, ChevronDown, ChevronUp, Download, Info, Plus, Save, Sparkles, Trash2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { QuantityUnitInput } from "./quantity-unit-input"

export function CurrentRation(props: any) {
  const { currentRation, feedLibrary, formatFreshWeight, getComponentUnit, setComponentUnits, handleUpdateQuantity, handleRemoveIngredient } = props

  return (
    <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-3">
                <span>
                  3️⃣ العليقة الحالية / Ration actuelle
                </span>

                {currentRation.length > 0 && (
                  <Badge variant="outline">
                    {currentRation.length} مكونات
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>

            <CardContent>
              {currentRation.length === 0 ? (
                <div className="py-12 text-center text-gray-500">
                  <Calculator className="mx-auto mb-4 h-16 w-16 text-gray-300" />

                  <p>
                    لا توجد مكونات في العليقة
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence>
                    {currentRation.map(
                      (component: any) => {
                        const ingredient =
                          feedLibrary.find(
                            (feed: any) =>
                              feed.id ===
                              component.ingredientId
                          )

                        if (!ingredient) {
                          return null
                        }

                        return (
                          <motion.div
                            key={
                              component.ingredientId
                            }
                            initial={{
                              opacity: 0,
                              x: -20,
                            }}
                            animate={{
                              opacity: 1,
                              x: 0,
                            }}
                            exit={{
                              opacity: 0,
                              x: 20,
                            }}
                            className="flex flex-col gap-4 rounded-lg bg-gray-50 p-4 md:flex-row md:items-center"
                          >
                            <div className="flex-1">
                              <h4 className="font-medium">
                                {ingredient.name}
                              </h4>

                              <p className="mt-1 text-xs text-gray-600">
                                المادة الجافة:{" "}
                                {Number.isFinite(
                                  ingredient.dryMatter
                                )
                                  ? ingredient.dryMatter.toFixed(
                                      1
                                    )
                                  : "0"}{" "}
                                %
                              </p>

                              <p className="mt-1 text-xs text-blue-700">
                                ⚖️ الوزن الطازج:{" "}
                                {formatFreshWeight(
                                  component.quantity,
                                  ingredient.dryMatter
                                )}
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              <QuantityUnitInput
                                quantityKg={
                                  component.quantity
                                }
                                unit={getComponentUnit(
                                  component.ingredientId,
                                  component.quantity,
                                  ingredient.type
                                )}
                                onUnitChange={(
                                  unit
                                ) =>
                                  setComponentUnits(
                                    (
                                      previousUnits: any
                                    ) => ({
                                      ...previousUnits,

                                      [component.ingredientId]:
                                        unit,
                                    })
                                  )
                                }
                                onQuantityChangeKg={(
                                  quantityKg
                                ) =>
                                  handleUpdateQuantity(
                                    component.ingredientId,
                                    quantityKg
                                  )
                                }
                              />

                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  handleRemoveIngredient(
                                    component.ingredientId
                                  )
                                }
                                title="حذف المكون"
                              >
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </Button>
                            </div>
                          </motion.div>
                        )
                      }
                    )}
                  </AnimatePresence>
                </div>
              )}
            </CardContent>
          </Card>

    </>
  )
}
