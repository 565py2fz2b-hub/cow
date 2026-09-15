"use client"

import {
  type FormEvent,
  useCallback,
  useMemo,
  useState,
} from "react"
import { useChat } from "@ai-sdk/react"
import { DefaultChatTransport } from "ai"
import { motion } from "framer-motion"
import {
  Activity,
  Brain,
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

import type {
  Cow,
  FeedIngredient,
  Ration,
} from "@/types"

import { getLactationStage } from "@/lib/advanced-calculations"
import { INRA_STANDARDS } from "@/lib/constants"

interface AIAssistantProps {
  cows: Cow[]
  rations: Ration[]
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
  feedLibrary,
}: AIAssistantProps) {
  const [input, setInput] = useState("")
  const [geminiApiKey, setGeminiApiKey] = useState("")
  const [validationError, setValidationError] = useState("")
  const [requestError, setRequestError] = useState("")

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
    clearError,
  } = useChat({
    transport: chatTransport,
    onError: (chatError) => {
      console.error("Gemini chat error:", chatError)

      setRequestError(
        chatError.message ||
          "تعذر الاتصال بـ Gemini. تحقق من صحة المفتاح وحاول مجددًا."
      )
    },
  })

  const isSending =
    status === "submitted" ||
    status === "streaming"

  const herdAnalysis = useMemo<HerdAnalysis>(() => {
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
      const dailyMilkProduction =
        Number(cow.dailyMilkProduction) || 0

      const bodyConditionScore =
        Number(cow.bodyConditionScore) || 0

      const daysInMilk =
        Number(cow.daysInMilk) || 0

      stats.avgMilk += dailyMilkProduction
      stats.avgBCS += bodyConditionScore

      const stage = getLactationStage(cow)

      if (stage === "EARLY") {
        stats.earlyLactation++
      } else if (stage === "MID") {
        stats.midLactation++
      } else if (stage === "LATE") {
        stats.lateLactation++
      } else if (stage === "DRY") {
        stats.dry++
      }

      if (dailyMilkProduction > 35) {
        stats.highProducers++
      }

      if (
        dailyMilkProduction < 20 &&
        daysInMilk < 200
      ) {
        stats.lowProducers++
      }

      if (
        bodyConditionScore <
          INRA_STANDARDS.BODY_CONDITION.CRITICAL_LOW ||
        bodyConditionScore >
          INRA_STANDARDS.BODY_CONDITION.CRITICAL_HIGH
      ) {
        stats.criticalBCS++
      }
    })

    if (cows.length > 0) {
      stats.avgMilk /= cows.length
      stats.avgBCS /= cows.length
    }

    return stats
  }, [cows])

  const resetErrors = useCallback(() => {
    setValidationError("")
    setRequestError("")

    if (error) {
      clearError()
    }
  }, [clearError, error])

  const submitMessage = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()

    if (isSending) {
      return
    }

    const text = input.trim()
    const apiKey = geminiApiKey.trim()

    if (!text) {
      setValidationError(
        "اكتب رسالة أولاً / Écrivez d'abord un message."
      )
      return
    }

    if (!apiKey) {
      setValidationError(
        "أدخل مفتاح Gemini أولاً / Entrez d'abord votre clé Gemini."
      )
      return
    }

    resetErrors()
    setInput("")

    try {
      await sendMessage(
        { text },
        {
          body: {
            apiKey,
            farmContext,
          },
        }
      )
    } catch (sendError) {
      console.error(
        "Failed to send Gemini message:",
        sendError
      )

      setInput(text)

      setRequestError(
        sendError instanceof Error
          ? sendError.message
          : "تعذر إرسال الرسالة إلى Gemini. تحقق من المفتاح وحاول مجددًا."
      )
    }
  }

  const getMessageText = (
    message: (typeof messages)[number]
  ) =>
    message.parts
      .filter(
        (
          part
        ): part is Extract<
          (typeof message.parts)[number],
          { type: "text" }
        > => part.type === "text"
      )
      .map((part) => part.text)
      .join("")

  const displayedError =
    validationError ||
    requestError ||
    error?.message ||
    ""

  return (
    <div className="space-y-6 pb-20">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-2"
      >
        <h1 className="flex items-center gap-3 text-3xl font-bold text-gray-900">
          <Brain className="h-8 w-8 text-purple-600" />

          <span>
            مساعد الذكاء الاصطناعي / Assistant IA
          </span>
        </h1>

        <p className="text-gray-600">
          استشارة مباشرة مع خبير تغذية الأبقار
          والطب البيطري وفق INRA 2018
        </p>
      </motion.div>

      <Card className="border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-blue-600" />
            إحصائيات القطيع / Statistiques du troupeau
          </CardTitle>
        </CardHeader>

        <CardContent>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-6">
            <Stat
              label="العدد / Total"
              value={herdAnalysis.totalCows}
              color="text-blue-900"
            />

            <Stat
              label="متوسط الإنتاج"
              value={`${herdAnalysis.avgMilk.toFixed(1)} L`}
              color="text-green-900"
            />

            <Stat
              label="متوسط BCS"
              value={herdAnalysis.avgBCS.toFixed(2)}
              color="text-purple-900"
            />

            <Stat
              label="بداية حلابة"
              value={herdAnalysis.earlyLactation}
              color="text-red-900"
            />

            <Stat
              label="إنتاج عالي"
              value={herdAnalysis.highProducers}
              color="text-yellow-900"
            />

            <Stat
              label="BCS حرج"
              value={herdAnalysis.criticalBCS}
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
              يمكنك طرح أسئلة عامة، وستستخدم المحادثة
              بيانات المزرعة عند توفرها.
            </p>
          </CardContent>
        </Card>
      )}

      <Card className="border-amber-200 bg-amber-50">
        <CardContent className="space-y-3 p-4">
          <label
            htmlFor="gemini-api-key"
            className="flex items-center gap-2 text-sm font-medium text-amber-950"
          >
            <KeyRound className="h-4 w-4" />
            مفتاح Gemini الخاص بك / Votre clé Gemini
          </label>

          <input
            id="gemini-api-key"
            type="password"
            value={geminiApiKey}
            onChange={(event) => {
              setGeminiApiKey(event.target.value)

              if (event.target.value.trim()) {
                resetErrors()
              }
            }}
            placeholder="أدخل مفتاح Gemini قبل إرسال الرسالة"
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
            aria-describedby="gemini-api-key-help"
          />

          <p
            id="gemini-api-key-help"
            className="text-xs text-amber-800"
          >
            لا يتم حفظ المفتاح في المتصفح أو قاعدة
            البيانات. يُرسل فقط مع طلب المحادثة الحالي.
          </p>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-purple-200 shadow-sm">
        <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-indigo-50">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-purple-600" />
              محادثة المزرعة / Discussion de la ferme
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
                    اسأل عن العليقة، الطاقة، البروتين،
                    إنتاج الحليب أو صحة أي بقرة.
                  </p>
                </div>
              </div>
            )}

            {messages.map((message) => {
              const text = getMessageText(message)

              if (!text) {
                return null
              }

              const isUser =
                message.role === "user"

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
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 ${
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

                    {text}
                  </div>
                </div>
              )
            })}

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
                <p className="text-sm font-medium text-red-700">
                  تعذر إرسال الرسالة
                </p>

                <p className="mt-1 break-words text-sm text-red-600">
                  {displayedError}
                </p>
              </div>
            )}

            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(event) => {
                  setInput(event.target.value)

                  if (displayedError) {
                    resetErrors()
                  }
                }}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey
                  ) {
                    event.preventDefault()
                    event.currentTarget.form?.requestSubmit()
                  }
                }}
                placeholder="اكتب سؤالك بالعربية أو الفرنسية..."
                className="min-h-[48px] flex-1 resize-none rounded-xl border border-gray-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-purple-400 focus:ring-2 focus:ring-purple-100"
                aria-label="رسالة المساعد"
                disabled={isSending}
              />

              <Button
                type="submit"
                disabled={
                  !input.trim() ||
                  !geminiApiKey.trim() ||
                  isSending
                }
                className="self-end bg-purple-600 hover:bg-purple-700"
              >
                {isSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}

                <span className="sr-only">
                  إرسال
                </span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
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

      <p className={`text-2xl font-bold ${color}`}>
        {value}
      </p>
    </div>
  )
}
