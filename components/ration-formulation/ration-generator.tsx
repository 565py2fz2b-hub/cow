"use client"

import { AnimatePresence, motion } from "framer-motion"
import { AlertCircle, Brain, Calculator, CheckCircle, ChevronDown, ChevronUp, Download, Info, Plus, Save, Sparkles, Trash2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { QuantityUnitInput } from "./quantity-unit-input"

export function RationGenerator(props: any) {
  const { setGenerationMode, generationMode, handleAutoGenerate, analyzing, targetIsMixed, targetIsLactating, selectedTemplateId, setSelectedTemplateId, formulaTemplates, templateTotalKg, setTemplateTotalKg, handleApplyTemplate, feedLibrary, setShowAddIngredient, geminiApiKey, setGeminiApiKey, isGeminiGenerating, handleGenerateWithGemini } = props

  return (
    <>
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="border-purple-200 bg-gradient-to-r from-purple-50 to-indigo-50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Brain className="h-5 w-5 text-purple-600" />

                  إنشاء تلقائي / Génération
                </CardTitle>
              </CardHeader>

              <CardContent>
                <div className="mb-4 flex gap-2 rounded-lg border border-purple-200 bg-white/60 p-1">
                  <button
                    type="button"
                    onClick={() =>
                      setGenerationMode(
                        "ai"
                      )
                    }
                    className={`flex-1 rounded-md py-1.5 text-sm font-medium ${
                      generationMode ===
                      "ai"
                        ? "bg-purple-600 text-white"
                        : "text-purple-700 hover:bg-purple-100"
                    }`}
                  >
                    🤖 محلي
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setGenerationMode(
                        "gemini"
                      )
                    }
                    className={`flex-1 rounded-md py-1.5 text-sm font-medium ${
                      generationMode ===
                      "gemini"
                        ? "bg-purple-600 text-white"
                        : "text-purple-700 hover:bg-purple-100"
                    }`}
                  >
                    🧠 Gemini
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setGenerationMode(
                        "template"
                      )
                    }
                    className={`flex-1 rounded-md py-1.5 text-sm font-medium ${
                      generationMode ===
                      "template"
                        ? "bg-purple-600 text-white"
                        : "text-purple-700 hover:bg-purple-100"
                    }`}
                  >
                    📋 قالب جاهز
                  </button>
                </div>

                {generationMode ===
                "ai" ? (
                  <Button
                    onClick={
                      handleAutoGenerate
                    }
                    disabled={
                      analyzing ||
                      targetIsMixed
                    }
                    className="w-full bg-gradient-to-r from-purple-500 to-indigo-600"
                  >
                    <Sparkles className="mr-2 h-4 w-4" />

                    {analyzing
                      ? "جاري الإنشاء..."
                      : "إنشاء تلقائي / Générer"}
                  </Button>
                ) : generationMode === "gemini" ? (
                  <div className="space-y-3">
                    <div className="rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
                      المفتاح يُستخدم بهذا الطلب فقط ولا يُحفظ بالمتصفح أو أي
                      مكان آخر. Gemini يقترح كميات بس - العليقة ما تُحفظ إلا
                      بعد ضغطك على "حفظ العليقة" بالأسفل.
                    </div>

                    <Input
                      type="password"
                      value={geminiApiKey}
                      onChange={(event) =>
                        setGeminiApiKey(event.target.value)
                      }
                      placeholder="مفتاح Gemini API"
                      className="bg-white"
                    />

                    <Button
                      onClick={handleGenerateWithGemini}
                      disabled={
                        isGeminiGenerating ||
                        targetIsMixed ||
                        !geminiApiKey?.trim()
                      }
                      className="w-full bg-gradient-to-r from-purple-500 to-indigo-600"
                    >
                      <Sparkles className="mr-2 h-4 w-4" />

                      {isGeminiGenerating
                        ? "جاري السؤال عن Gemini..."
                        : "إنشاء بواسطة Gemini"}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {!targetIsLactating && (
                      <div className="rounded-md border border-orange-200 bg-orange-50 p-2 text-xs text-orange-800">
                        القوالب الجاهزة مخصصة للأبقار الحلوب فقط.
                        استخدم الإنشاء التلقائي للعجلات أو الأبقار
                        الجافة.
                      </div>
                    )}

                    <select
                      value={
                        selectedTemplateId
                      }
                      onChange={(event) =>
                        setSelectedTemplateId(
                          event.target.value
                        )
                      }
                      disabled={
                        !targetIsLactating
                      }
                      className="w-full rounded-md border bg-white px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {formulaTemplates.map(
                        (template: any) => (
                          <option
                            key={
                              template.id
                            }
                            value={
                              template.id
                            }
                          >
                            {template.code} -{" "}
                            {template.nameAr}
                          </option>
                        )
                      )}
                    </select>

                    <div className="flex items-center gap-2">
                      <label className="text-sm">
                        الكمية الإجمالية:
                      </label>

                      <Input
                        type="number"
                        value={
                          templateTotalKg
                        }
                        min="0"
                        step="1"
                        disabled={
                          !targetIsLactating
                        }
                        onChange={(event) => {
                          const value =
                            Number.parseFloat(
                              event.target.value
                            )

                          setTemplateTotalKg(
                            Number.isFinite(
                              value
                            )
                              ? Math.max(
                                  0,
                                  value
                                )
                              : 0
                          )
                        }}
                        className="w-28 text-center"
                      />

                      <span className="text-sm">
                        كغ
                      </span>
                    </div>

                    <Button
                      onClick={
                        handleApplyTemplate
                      }
                      disabled={
                        !targetIsLactating ||
                        templateTotalKg <= 0
                      }
                      className="w-full bg-gradient-to-r from-purple-500 to-indigo-600"
                    >
                      <Sparkles className="mr-2 h-4 w-4" />

                      تطبيق القالب
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-green-200 bg-gradient-to-r from-green-50 to-emerald-50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="h-5 w-5 text-green-600" />

                  إضافة يدوية
                </CardTitle>
              </CardHeader>

              <CardContent>
                <p className="mb-4 text-sm text-gray-600">
                  اختر الأعلاف والكميات يدويًا، ثم راقب نتيجة
                  التحليل والتوازن.
                </p>

                <Button
                  onClick={() =>
                    setShowAddIngredient(
                      true
                    )
                  }
                  variant="outline"
                  className="w-full border-green-300"
                  disabled={
                    feedLibrary.length ===
                    0
                  }
                >
                  <Plus className="mr-2 h-4 w-4" />

                  إضافة علف
                </Button>
              </CardContent>
            </Card>
          </div>

    </>
  )
}
