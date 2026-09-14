"use client"

import { AnimatePresence, motion } from "framer-motion"
import { AlertCircle, Brain, CheckCircle, ChevronDown, ChevronUp, Download, Info, Plus, Save, Sparkles, Trash2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { QuantityUnitInput } from "./quantity-unit-input"
import type { Cow, ProductionGroup } from "@/types"
import { isLactatingCowAnimal } from "@/lib/calculations"

export function TargetSelector(props: any) {
  const { activeCows, selectionMode, setSelectionMode, selectedCow, setSelectedCow, selectedGroup, setSelectedGroup, cows, groups, headCount, selectedTargetLabel, selectedTargetType, handleChangeTarget, getAnimalCategoryLabel, getGroupCategoryLabel, toast } = props

  return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-3">
            <span>
              1️⃣ اختر الهدف / Sélectionner la cible
            </span>

            {activeCows.length > 0 && (
              <Badge className="bg-green-100 text-green-800">
                {selectionMode === "group"
                  ? `👥 مجموعة (${headCount} رأس)`
                  : `🐄 ${selectedCow?.name}`}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>

        <CardContent>
          {activeCows.length === 0 && (
            <div className="mb-4 flex w-fit gap-2 rounded-lg bg-gray-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setSelectionMode("cow")
                  setSelectedGroup(null)
                }}
                className={`rounded-md px-4 py-1.5 text-sm font-medium ${
                  selectionMode === "cow"
                    ? "bg-white text-blue-700 shadow"
                    : "text-gray-600"
                }`}
              >
                🐄 حيوان فردي
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectionMode("group")
                  setSelectedCow(null)
                }}
                className={`rounded-md px-4 py-1.5 text-sm font-medium ${
                  selectionMode === "group"
                    ? "bg-white text-blue-700 shadow"
                    : "text-gray-600"
                }`}
              >
                👥 مجموعة إنتاج
              </button>
            </div>
          )}

          {activeCows.length === 0 ? (
            selectionMode === "cow" ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {cows.map((cow: Cow) => (
                  <Card
                    key={cow.id}
                    className="cursor-pointer transition-colors hover:border-blue-500"
                    onClick={() =>
                      setSelectedCow(cow)
                    }
                  >
                    <CardContent className="p-4">
                      <h3 className="text-lg font-bold">
                        {cow.name}{" "}

                        <span className="text-sm font-normal text-gray-600">
                          {cow.earTag}
                        </span>
                      </h3>

                      <p className="mt-1 text-sm text-gray-600">
                        {getAnimalCategoryLabel(cow)}
                      </p>

                      {isLactatingCowAnimal(cow) && (
                        <p className="mt-1 text-sm text-blue-700">
                          {Math.max(
                            0,
                            cow.dailyMilkProduction
                          )}{" "}
                          L/j
                        </p>
                      )}
                    </CardContent>
                  </Card>
                ))}

                {cows.length === 0 && (
                  <div className="col-span-full rounded-lg border border-dashed p-8 text-center text-gray-500">
                    لا توجد حيوانات مسجلة
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {groups.map((group: ProductionGroup) => {
                  const groupCows =
                    cows.filter(
                      (cow: Cow) =>
                        cow.groupId ===
                        group.id
                    )

                  return (
                    <Card
                      key={group.id}
                      className="cursor-pointer transition-colors hover:border-blue-500"
                      style={{
                        borderTopWidth: "4px",
                        borderTopColor:
                          group.color,
                      }}
                      onClick={() => {
                        if (
                          groupCows.length ===
                          0
                        ) {
                          toast({
                            title:
                              "هذه المجموعة فارغة",
                            description:
                              "أضف حيوانات إلى المجموعة أولًا",
                            type: "error",
                          })

                          return
                        }

                        setSelectedGroup(
                          group
                        )
                      }}
                    >
                      <CardContent className="p-4">
                        <h3 className="text-lg font-bold">
                          {group.name}
                        </h3>

                        <p className="mt-1 text-sm text-gray-600">
                          {groupCows.length}{" "}
                          حيوان
                        </p>

                        <p className="mt-1 text-xs text-blue-700">
                          {getGroupCategoryLabel(
                            groupCows
                          )}
                        </p>
                      </CardContent>
                    </Card>
                  )
                })}

                {groups.length === 0 && (
                  <div className="col-span-full rounded-lg border border-dashed p-8 text-center text-gray-500">
                    لا توجد مجموعات إنتاج
                  </div>
                )}
              </div>
            )
          ) : (
            <div className="flex flex-col justify-between gap-4 rounded-lg bg-blue-50 p-4 md:flex-row md:items-center">
              <div className="space-y-2">
                <h3 className="text-lg font-bold">
                  {selectedTargetLabel}
                </h3>

                <div className="flex flex-wrap gap-2">
                  <Badge className="bg-teal-100 text-teal-800">
                    {selectedTargetType}
                  </Badge>

                  <Badge variant="outline">
                    {selectionMode ===
                    "group"
                      ? `${headCount} رأس`
                      : "احتياجات فردية"}
                  </Badge>
                </div>
              </div>

              <Button
                variant="outline"
                onClick={
                  handleChangeTarget
                }
              >
                تغيير / Changer
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

  )
}
