"use client"

import { AnimatePresence, motion } from "framer-motion"
import { AlertCircle, Brain, CheckCircle, ChevronDown, ChevronUp, Download, Info, Plus, Save, Sparkles, Trash2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { QuantityUnitInput } from "./quantity-unit-input"
import type { FeedIngredient } from "@/types"

type IngredientUnits = Record<string, "kg" | "g">
type IngredientQuantities = Record<string, number>

export function IngredientDialog(props: any) {
  const { showAddIngredient, setShowAddIngredient, searchQuery, setSearchQuery, filteredFeeds, ingredientQuantities, ingredientUnits, setIngredientQuantities, setIngredientUnits, handleAddIngredient } = props

  return (
    <>
      {showAddIngredient && (
          <Dialog
            open={
              showAddIngredient
            }
            onOpenChange={
              setShowAddIngredient
            }
          >
            <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  إضافة علف / Ajouter un aliment
                </DialogTitle>

                <DialogDescription>
                  أدخل كمية المادة الجافة الإجمالية للهدف المحدد
                </DialogDescription>
              </DialogHeader>

              <Input
                value={searchQuery}
                onChange={(event) =>
                  setSearchQuery(
                    event.target.value
                  )
                }
                placeholder="ابحث عن علف..."
              />

              <div className="max-h-96 space-y-2 overflow-y-auto">
                {filteredFeeds.map(
                  (feed: FeedIngredient) => (
                    <div
                      key={feed.id}
                      className="flex flex-col justify-between gap-3 rounded-lg border p-3 md:flex-row md:items-center"
                    >
                      <div>
                        <p className="font-medium">
                          {feed.name}
                        </p>

                        <p className="text-xs text-gray-500">
                          {feed.type} • UFL{" "}

                          {Number.isFinite(
                            feed.ufl
                          )
                            ? feed.ufl.toFixed(
                                2
                              )
                            : "0.00"}{" "}

                          • PDI{" "}

                          {Number.isFinite(
                            feed.digestibleProtein
                          )
                            ? feed.digestibleProtein.toFixed(
                                0
                              )
                            : "0"}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <QuantityUnitInput
                          quantityKg={
                            ingredientQuantities[
                              feed.id
                            ] ?? 1
                          }
                          unit={
                            ingredientUnits[
                              feed.id
                            ] ?? "kg"
                          }
                          onUnitChange={(
                            unit
                          ) =>
                            setIngredientUnits(
                              (
                                previousUnits: IngredientUnits
                              ) => ({
                                ...previousUnits,

                                [feed.id]:
                                  unit,
                              })
                            )
                          }
                          onQuantityChangeKg={(
                            quantityKg
                          ) =>
                            setIngredientQuantities(
                              (
                                previousQuantities: IngredientQuantities
                              ) => ({
                                ...previousQuantities,

                                [feed.id]:
                                  quantityKg,
                              })
                            )
                          }
                        />

                        <Button
                          size="sm"
                          onClick={() =>
                            handleAddIngredient(
                              feed,
                              ingredientQuantities[
                                feed.id
                              ] ?? 1
                            )
                          }
                          disabled={
                            (
                              ingredientQuantities[
                                feed.id
                              ] ?? 1
                            ) <= 0
                          }
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )
                )}

                {filteredFeeds.length ===
                  0 && (
                  <div className="rounded-lg border border-dashed p-8 text-center text-gray-500">
                    لا توجد أعلاف مطابقة للبحث
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
      )}
    </>
  )
}
