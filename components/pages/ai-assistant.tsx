"use client"

import {
  type FormEvent,
  useMemo,
  useState,
} from "react"
import { useChat } from "@ai-sdk/react"
import { DefaultChatTransport } from "ai"
import { motion } from "framer-motion"
import {
  Activity,
  Brain,
  CheckCircle2,
  KeyRound,
  Loader2,
  Send,
  Sparkles,
  UserRound,
} from "lucide-react"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { AIRationProposalCard } from "@/components/pages/ai-ration-proposal-card"
import { AIRationReviewDialog } from "@/components/pages/ai-ration-review-dialog"

import type {
  Cow,
  FeedIngredient,
  Ration,
} from "@/types"

import {
  getLactationStage,
} from "@/lib/advanced-calculations"
import {
  INRA_STANDARDS,
} from "@/lib/constants"
import {
  calculateEnergyNeeds,
  calculateProteinNeeds,
} from "@/lib/nutrition"
import {
  extractRationAction,
  type RationActionProposal,
} from "@/lib/ai/ration-action"
import {
  parseRationReviewResponse,
  type RationReviewResult,
} from "@/lib/ai/ration-review"
import { toast } from "@/hooks/use-toast"

interface AIAssistantProps {
  cows: Cow[]
  rations: Ration[]
  setRations: (rations: Ration[]) => void
  feedLibrary: FeedIngredient[]
}

interface HerdAnalysis {
  totalCows: number
  avgMilk: number
  avgBCS: number
  earlyLactation: number
  midLactation: number
  lateLactation: number
  dry: number
  highProducers: number
  lowProducers: number
  criticalBCS: number
}

const chatTransport = new DefaultChatTransport({
  api: "/api/chat",
})

export function AIAssistant({
  cows,
  rations,
  setRations,
  feedLibrary,
}: AIAssistantProps) {
  const [input, setInput] = useState("")
  const [geminiApiKey, setGeminiApiKey] =
    useState("")

  const [
    apiKeyConfirmed,
    setApiKeyConfirmed,
  ] = useState(false)

  const [
    isCheckingKey,
    setIsCheckingKey,
  ] = useState(false)

  const [
    keyMessage,
    setKeyMessage,
  ] = useState("")

  const [
    localError,
    setLocalError,
  ] = useState("")

  // ==========================================
  // حالة شاشة المراجعة والتأكيد لاقتراحات العليقة
  // هذي الحالة لا تحفظ أي شيء بحد ذاتها - فقط تُظهر معاينة وتنتظر تأكيد المستخدم
  // ==========================================

  const [
    reviewingKey,
    setReviewingKey,
  ] = useState<string | null>(null)

  const [
    reviewResult,
    setReviewResult,
  ] = useState<RationReviewResult | null>(
    null
  )

  const [
    isReviewDialogOpen,
    setIsReviewDialogOpen,
  ] = useState(false)

  const [
    isSavingRation,
    setIsSavingRation,
  ] = useState(false)

  const farmContext = useMemo(
    () =>
      JSON.stringify({
        cows,
        rations,
        feedLibrary,
      }),
    [cows, rations, feedLibrary]
  )

  const {
    messages,
    sendMessage,
    status,
    error,
  } = useChat({
    transport: chatTransport,

    onError: (chatError) => {
      console.error(
        "Gemini chat error:",
        chatError
      )

      setLocalError(
        chatError.message ||
          "تعذر الاتصال بـ Gemini."
      )
    },
  })

  const isSending =
    status === "submitted" ||
    status === "streaming"

  const herdAnalysis =
    useMemo<HerdAnalysis>(() => {
      const stats: HerdAnalysis = {
        totalCows: cows.length,
        avgMilk: 0,
        avgBCS: 0,
        earlyLactation: 0,
        midLactation: 0,
        lateLactation: 0,
        dry: 0,
        highProducers: 0,
        lowProducers: 0,
        criticalBCS: 0,
      }

      cows.forEach((cow) => {
        const milk =
          Number(
            cow.dailyMilkProduction
          ) || 0

        const bcs =
          Number(
            cow.bodyConditionScore
          ) || 0

        const daysInMilk =
          Number(cow.daysInMilk) || 0

        stats.avgMilk += milk
        stats.avgBCS += bcs

        const stage =
          getLactationStage(cow)

        if (stage === "EARLY") {
          stats.earlyLactation++
        } else if (stage === "MID") {
          stats.midLactation++
        } else if (stage === "LATE") {
          stats.lateLactation++
        } else if (stage === "DRY") {
          stats.dry++
        }

        if (milk > 35) {
          stats.highProducers++
        }

        if (
          milk < 20 &&
          daysInMilk < 200
        ) {
          stats.lowProducers++
        }

        if (
          bcs <
            INRA_STANDARDS
              .BODY_CONDITION
              .CRITICAL_LOW ||
          bcs >
            INRA_STANDARDS
              .BODY_CONDITION
              .CRITICAL_HIGH
        ) {
          stats.criticalBCS++
        }
      })

      if (cows.length > 0) {
        stats.avgMilk /=
          cows.length

        stats.avgBCS /=
          cows.length
      }

      return stats
    }, [cows])

  const confirmApiKey = async () => {
    const apiKey =
      geminiApiKey.trim()

    setApiKeyConfirmed(false)
    setKeyMessage("")
    setLocalError("")

    if (!apiKey) {
      setLocalError(
        "أدخل مفتاح Gemini أولاً."
      )
      return
    }

    setIsCheckingKey(true)

    try {
      const response = await fetch(
        "/api/chat",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            apiKey,
            validateOnly: true,
          }),
        }
      )

      const data = await response
        .json()
        .catch(() => null)

      if (!response.ok) {
        const serverError =
          typeof data?.error ===
          "string"
            ? data.error
            : "فشل تأكيد مفتاح Gemini."

        const serverDetails =
          typeof data?.details ===
          "string"
            ? data.details
            : ""

        throw new Error(
          serverDetails
            ? `${serverError} ${serverDetails}`
            : serverError
        )
      }

      setApiKeyConfirmed(true)

      setKeyMessage(
        "تم تأكيد المفتاح بنجاح. يمكنك الآن إرسال رسالتك."
      )
    } catch (keyError) {
      console.error(
        "Gemini key validation error:",
        keyError
      )

      setApiKeyConfirmed(false)

      setLocalError(
        keyError instanceof Error
          ? keyError.message
          : "مفتاح Gemini غير صالح."
      )
    } finally {
      setIsCheckingKey(false)
    }
  }

  const submitMessage = async (
    event:
      FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()

    if (isSending) {
      return
    }

    const text = input.trim()
    const apiKey =
      geminiApiKey.trim()

    setLocalError("")

    if (!apiKeyConfirmed) {
      setLocalError(
        "اضغط على زر تأكيد المفتاح أولاً."
      )
      return
    }

    if (!text) {
      setLocalError(
        "اكتب رسالة أولاً."
      )
      return
    }

    setInput("")

    try {
      await sendMessage(
        {
          text,
        },
        {
          body: {
            apiKey,
            farmContext,
          },
        }
      )
    } catch (sendError) {
      console.error(
        "Gemini send error:",
        sendError
      )

      setInput(text)

      setLocalError(
        sendError instanceof Error
          ? sendError.message
          : "تعذر إرسال الرسالة إلى Gemini."
      )
    }
  }

  const getMessageText = (
    message:
      (typeof messages)[number]
  ) =>
    message.parts
      .filter(
        (part) =>
          part.type === "text"
      )
      .map((part) =>
        part.type === "text"
          ? part.text
          : ""
      )
      .join("")

  // ==========================================
  // منطق المراجعة والتأكيد - هذا المكان الوحيد اللي يتصل بالخادم لتجهيز معاينة
  // ولا يحفظ أي شيء هنا؛ الحفظ الفعلي يصير فقط داخل handleConfirmSaveRation
  // ==========================================

  const findBestCowMatch = (
    target: string
  ): Cow | undefined => {
    const normalized = target
      .trim()
      .toLowerCase()

    if (!normalized) {
      return undefined
    }

    return cows.find((cow) => {
      const name = cow.name
        .trim()
        .toLowerCase()
      const earTag = cow.earTag
        .trim()
        .toLowerCase()

      return (
        name === normalized ||
        earTag === normalized ||
        normalized.includes(name) ||
        (name.length > 0 &&
          name.includes(normalized)) ||
        normalized.includes(earTag)
      )
    })
  }

  const resolveRationId = (
    proposal: RationActionProposal
  ): string | undefined => {
    if (proposal.rationId) {
      const exists = rations.some(
        (ration) =>
          ration.id === proposal.rationId
      )

      if (exists) {
        return proposal.rationId
      }
    }

    const byName = rations.find(
      (ration) =>
        ration.name === proposal.name ||
        ration.name ===
          proposal.targetGroup ||
        ration.targetGroup ===
          proposal.targetGroup
    )

    return byName?.id
  }

  const handleReviewProposal = async (
    proposal: RationActionProposal,
    proposalKey: string
  ) => {
    setReviewingKey(proposalKey)
    setLocalError("")

    try {
      const targetCow = findBestCowMatch(
        proposal.targetGroup
      )

      const energyNeeds = targetCow
        ? calculateEnergyNeeds(targetCow)
        : undefined

      const proteinNeeds = targetCow
        ? calculateProteinNeeds(targetCow)
        : undefined

      const rationId = resolveRationId(
        proposal
      )

      if (
        proposal.action !==
          "create_ration" &&
        !rationId
      ) {
        toast({
          title:
            "تعذر تحديد العليقة المستهدفة",
          description:
            "ما لقيت عليقة محفوظة تطابق هذا الاقتراح. جرّب تحدد اسمها بوضوح للمساعد.",
          type: "error",
        })

        return
      }

      const response = await fetch(
        "/api/ration/update",
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify({
            action: proposal.action,
            rationId,
            name: proposal.name,
            targetGroup:
              proposal.targetGroup,
            components:
              proposal.components,
            feedLibrary,
            currentRations: rations,
            energyNeeds,
            proteinNeeds,
            milkProduction:
              targetCow?.dailyMilkProduction ??
              0,
            warnings: proposal.warnings,
            recommendations:
              proposal.recommendations,
          }),
        }
      )

      const data =
        await response.json()

      if (!response.ok) {
        const message =
          typeof data?.error ===
          "string"
            ? data.error
            : "تعذر تجهيز معاينة العليقة."

        toast({
          title: "تعذر تجهيز المعاينة",
          description: message,
          type: "error",
        })

        return
      }

      const parsed =
        parseRationReviewResponse(data)

      if (!parsed) {
        toast({
          title: "استجابة غير متوقعة",
          description:
            "تعذر فهم استجابة الخادم لمعاينة العليقة.",
          type: "error",
        })

        return
      }

      setReviewResult(parsed)
      setIsReviewDialogOpen(true)
    } catch (reviewError) {
      console.error(
        "Ration review error:",
        reviewError
      )

      toast({
        title: "خطأ بالاتصال",
        description:
          "تعذر الاتصال بالخادم لتجهيز معاينة العليقة.",
        type: "error",
      })
    } finally {
      setReviewingKey(null)
    }
  }

  // هذي الدالة الوحيدة بكل الملف اللي تستدعي setRations لحفظ نتيجة مرتبطة بالمساعد
  // وما تُستدعى إلا من زر "تأكيد الحفظ" بشاشة المراجعة، بعد ضغطة صريحة من المستخدم
  const handleConfirmSaveRation = () => {
    if (!reviewResult) {
      return
    }

    setIsSavingRation(true)

    try {
      setRations(reviewResult.rations)

      toast({
        title:
          reviewResult.action ===
          "delete_ration"
            ? "✅ تم حذف العليقة"
            : "✅ تم حفظ العليقة",
        description:
          reviewResult.ration?.name ||
          "تم تنفيذ الإجراء بنجاح بعد تأكيدك.",
        type: "success",
      })

      setIsReviewDialogOpen(false)
      setReviewResult(null)
    } finally {
      setIsSavingRation(false)
    }
  }

  const handleCancelReview = () => {
    setIsReviewDialogOpen(false)
    setReviewResult(null)
  }

  const displayedError =
    localError ||
    error?.message ||
    ""

  return (
    <div className="space-y-6 pb-20">
      <motion.div
        initial={{
          opacity: 0,
          y: 20,
        }}
        animate={{
          opacity: 1,
          y: 0,
        }}
        className="flex flex-col gap-2"
      >
        <h1 className="flex items-center gap-3 text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl">
          <Brain className="h-8 w-8 text-purple-600" />

          <span>
            مساعد الذكاء الاصطناعي
            {" / "}
            Assistant IA
          </span>
        </h1>

        <p className="text-gray-600">
          استشارة مباشرة مع خبير
          تغذية الأبقار والطب البيطري
          وفق INRA 2018
        </p>
      </motion.div>

      <Card className="border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-blue-600" />

            إحصائيات القطيع
            {" / "}
            Statistiques du troupeau
          </CardTitle>
        </CardHeader>

        <CardContent>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-6">
            <Stat
              label="العدد / Total"
              value={
                herdAnalysis.totalCows
              }
              color="text-blue-900"
            />

            <Stat
              label="متوسط الإنتاج"
              value={`${herdAnalysis.avgMilk.toFixed(
                1
              )} L`}
              color="text-green-900"
            />

            <Stat
              label="متوسط BCS"
              value={herdAnalysis.avgBCS.toFixed(
                2
              )}
              color="text-purple-900"
            />

            <Stat
              label="بداية حلابة"
              value={
                herdAnalysis.earlyLactation
              }
              color="text-red-900"
            />

            <Stat
              label="إنتاج عالي"
              value={
                herdAnalysis.highProducers
              }
              color="text-yellow-900"
            />

            <Stat
              label="BCS حرج"
              value={
                herdAnalysis.criticalBCS
              }
              color="text-orange-900"
            />
          </div>
        </CardContent>
      </Card>

      {cows.length === 0 && (
        <Card className="border-purple-200 bg-gradient-to-r from-purple-50 to-indigo-50">
          <CardContent className="p-6 text-center">
            <Brain className="mx-auto mb-4 h-12 w-12 text-purple-600" />

            <p className="mb-2 font-medium text-purple-900">
              ابدأ بإضافة أبقار لقطيعك
            </p>

            <p className="text-sm text-purple-700">
              يمكنك طرح أسئلة عامة،
              وستستخدم المحادثة بيانات
              المزرعة عند توفرها.
            </p>
          </CardContent>
        </Card>
      )}

      <Card className="border-amber-200 bg-amber-50">
        <CardContent className="space-y-4 p-4">
          <label
            htmlFor="gemini-api-key"
            className="flex items-center gap-2 text-sm font-medium text-amber-950"
          >
            <KeyRound className="h-4 w-4" />

            مفتاح Gemini الخاص بك
            {" / "}
            Votre clé Gemini
          </label>

          <input
            id="gemini-api-key"
            type="password"
            value={geminiApiKey}
            onChange={(event) => {
              setGeminiApiKey(
                event.target.value
              )

              setApiKeyConfirmed(false)
              setKeyMessage("")
              setLocalError("")
            }}
            placeholder="الصق مفتاح Gemini هنا"
            autoComplete="off"
            spellCheck={false}
            disabled={isCheckingKey}
            className="w-full rounded-xl border border-amber-300 bg-white px-3 py-3 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
          />

          <Button
            type="button"
            onClick={confirmApiKey}
            disabled={
              !geminiApiKey.trim() ||
              isCheckingKey
            }
            className="w-full bg-amber-600 hover:bg-amber-700"
          >
            {isCheckingKey ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                جاري فحص المفتاح...
              </>
            ) : apiKeyConfirmed ? (
              <>
                <CheckCircle2 className="mr-2 h-4 w-4" />
                المفتاح مؤكد
              </>
            ) : (
              <>
                <KeyRound className="mr-2 h-4 w-4" />
                تأكيد المفتاح
              </>
            )}
          </Button>

          {keyMessage && (
            <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              {keyMessage}
            </div>
          )}

          <p className="text-xs text-amber-800">
            لا يتم حفظ المفتاح في
            المتصفح أو قاعدة البيانات.
            يُرسل فقط إلى خادم المحادثة.
          </p>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-purple-200 shadow-sm">
        <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-indigo-50">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-purple-600" />

              محادثة المزرعة
              {" / "}
              Discussion de la ferme
            </CardTitle>

            <Badge variant="outline">
              INRA 2018
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div
            className="min-h-[340px] max-h-[560px] space-y-4 overflow-y-auto bg-white p-4"
            aria-live="polite"
          >
            {messages.length === 0 && (
              <div className="flex min-h-[280px] items-center justify-center text-center text-gray-500">
                <div className="max-w-md space-y-2">
                  <Brain className="mx-auto h-10 w-10 text-purple-300" />

                  <p className="font-medium text-gray-700">
                    كيف يمكنني مساعدتك؟
                  </p>

                  <p className="text-sm">
                    أكد مفتاح Gemini ثم
                    اسأل عن العليقة أو
                    الإنتاج أو صحة الأبقار.
                  </p>
                </div>
              </div>
            )}

            {messages.map(
              (message) => {
                const text =
                  getMessageText(
                    message
                  )

                if (!text) {
                  return null
                }

                const isUser =
                  message.role ===
                  "user"

                const {
                  displayText,
                  proposal,
                  parseError,
                } = isUser
                  ? {
                      displayText: text,
                      proposal: null,
                      parseError: null,
                    }
                  : extractRationAction(
                      text
                    )

                return (
                  <div
                    key={message.id}
                    className={`flex gap-3 ${
                      isUser
                        ? "justify-end"
                        : "justify-start"
                    }`}
                  >
                    {!isUser && (
                      <Brain className="h-7 w-7 shrink-0 rounded-full bg-purple-100 p-1.5 text-purple-600" />
                    )}

                    <div
                      className={`max-w-[85%] space-y-3 ${
                        isUser
                          ? ""
                          : "w-full"
                      }`}
                    >
                      {displayText && (
                        <div
                          className={`whitespace-pre-wrap rounded-2xl px-4 py-3 ${
                            isUser
                              ? "bg-purple-600 text-white"
                              : "bg-gray-100 text-gray-800"
                          }`}
                        >
                          <div className="mb-1 flex items-center gap-2 text-xs opacity-70">
                            {isUser ? (
                              <UserRound className="h-3.5 w-3.5" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}

                            <span>
                              {isUser
                                ? "أنت"
                                : "مساعد INRA"}
                            </span>
                          </div>

                          {displayText}
                        </div>
                      )}

                      {parseError && (
                        <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                          ⚠️ {parseError}
                        </div>
                      )}

                      {proposal && (
                        <AIRationProposalCard
                          proposal={
                            proposal
                          }
                          feedLibrary={
                            feedLibrary
                          }
                          isReviewing={
                            reviewingKey ===
                            message.id
                          }
                          onReview={() =>
                            handleReviewProposal(
                              proposal,
                              message.id
                            )
                          }
                        />
                      )}
                    </div>
                  </div>
                )
              }
            )}

            {isSending && (
              <div className="flex items-center gap-2 text-sm text-purple-600">
                <Loader2 className="h-4 w-4 animate-spin" />
                جاري إعداد الإجابة...
              </div>
            )}
          </div>

          <form
            onSubmit={submitMessage}
            className="border-t bg-gray-50 p-3"
          >
            {displayedError && (
              <div
                role="alert"
                className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3"
              >
                <p className="font-medium text-red-700">
                  تعذر تنفيذ العملية
                </p>

                <p className="mt-1 break-words text-sm text-red-600">
                  {displayedError}
                </p>
              </div>
            )}

            {!apiKeyConfirmed && (
              <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                الصق مفتاح Gemini ثم
                اضغط زر تأكيد المفتاح
                قبل إرسال الرسائل.
              </p>
            )}

            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(event) => {
                  setInput(
                    event.target.value
                  )

                  setLocalError("")
                }}
                onKeyDown={(event) => {
                  if (
                    event.key ===
                      "Enter" &&
                    !event.shiftKey
                  ) {
                    event.preventDefault()

                    event.currentTarget
                      .form
                      ?.requestSubmit()
                  }
                }}
                placeholder={
                  apiKeyConfirmed
                    ? "اكتب سؤالك بالعربية أو الفرنسية..."
                    : "أكد مفتاح Gemini أولاً..."
                }
                disabled={
                  !apiKeyConfirmed ||
                  isSending
                }
                className="min-h-[52px] flex-1 resize-none rounded-xl border border-gray-200 bg-white px-3 py-3 text-sm outline-none transition disabled:cursor-not-allowed disabled:bg-gray-100 focus:border-purple-400 focus:ring-2 focus:ring-purple-100"
                aria-label="رسالة المساعد"
              />

              <Button
                type="submit"
                disabled={
                  !input.trim() ||
                  !apiKeyConfirmed ||
                  isSending
                }
                className="h-[52px] bg-purple-600 px-5 hover:bg-purple-700"
              >
                {isSending ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className="h-5 w-5" />
                )}

                <span className="sr-only">
                  إرسال
                </span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <AIRationReviewDialog
        open={isReviewDialogOpen}
        onOpenChange={
          setIsReviewDialogOpen
        }
        reviewResult={reviewResult}
        feedLibrary={feedLibrary}
        onConfirm={
          handleConfirmSaveRation
        }
        onCancel={handleCancelReview}
        isSaving={isSavingRation}
      />
    </div>
  )
}

function Stat({
  label,
  value,
  color,
}: {
  label: string
  value: string | number
  color: string
}) {
  return (
    <div className="rounded-lg bg-white p-3 text-center">
      <p className="text-sm text-gray-600">
        {label}
      </p>

      <p
        className={`text-2xl font-bold ${color}`}
      >
        {value}
      </p>
    </div>
  )
}
