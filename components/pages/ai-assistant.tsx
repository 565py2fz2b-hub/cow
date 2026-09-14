"use client"

import { FormEvent, useMemo, useState } from "react"
import { useChat } from "@ai-sdk/react"
import { DefaultChatTransport } from "ai"
import { motion } from "framer-motion"
import { Activity, Brain, Loader2, Send, Sparkles, UserRound } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { Cow, FeedIngredient, Ration } from "@/types"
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

export function AIAssistant({ cows, rations, feedLibrary }: AIAssistantProps) {
  const [input, setInput] = useState("")
  const [geminiApiKey, setGeminiApiKey] = useState("")
  const [keyError, setKeyError] = useState("")
  const farmContext = useMemo(
    () => JSON.stringify({ cows, rations, feedLibrary }),
    [cows, rations, feedLibrary]
  )
  const { messages, sendMessage, status, error } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/chat",
    }),
  })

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
      stats.avgMilk += cow.dailyMilkProduction
      stats.avgBCS += cow.bodyConditionScore
      const stage = getLactationStage(cow)
      if (stage === "EARLY") stats.earlyLactation++
      else if (stage === "MID") stats.midLactation++
      else if (stage === "LATE") stats.lateLactation++
      else if (stage === "DRY") stats.dry++
      if (cow.dailyMilkProduction > 35) stats.highProducers++
      if (cow.dailyMilkProduction < 20 && cow.daysInMilk < 200) stats.lowProducers++
      if (
        cow.bodyConditionScore < INRA_STANDARDS.BODY_CONDITION.CRITICAL_LOW ||
        cow.bodyConditionScore > INRA_STANDARDS.BODY_CONDITION.CRITICAL_HIGH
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

  const submitMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = input.trim()
    if (!text || status === "submitted" || status === "streaming") return
    const apiKey = geminiApiKey.trim()
    if (!apiKey) {
      setKeyError("أدخل مفتاح Gemini أولاً / Entrez d'abord votre clé Gemini.")
      return
    }
    setKeyError("")
    setInput("")
    await sendMessage({ text }, { body: { farmContext, apiKey } })
  }

  const getMessageText = (message: (typeof messages)[number]) =>
    message.parts
      .filter((part) => part.type === "text")
      .map((part) => part.text)
      .join("")

  return (
    <div className="space-y-6 pb-20">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-2"
      >
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
          <Brain className="h-8 w-8 text-purple-600" />
          مساعد الذكاء الاصطناعي / Assistant IA
        </h1>
        <p className="text-gray-600">
          استشارة مباشرة مع خبير تغذية الأبقار والطب البيطري وفق INRA 2018
        </p>
      </motion.div>

      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-blue-600" />
            إحصائيات القطيع / Statistiques du troupeau
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            <Stat label="العدد / Total" value={herdAnalysis.totalCows} color="text-blue-900" />
            <Stat label="متوسط الإنتاج" value={`${herdAnalysis.avgMilk.toFixed(1)} L`} color="text-green-900" />
            <Stat label="متوسط BCS" value={herdAnalysis.avgBCS.toFixed(2)} color="text-purple-900" />
            <Stat label="بداية حلابة" value={herdAnalysis.earlyLactation} color="text-red-900" />
            <Stat label="إنتاج عالي" value={herdAnalysis.highProducers} color="text-yellow-900" />
            <Stat label="BCS حرج" value={herdAnalysis.criticalBCS} color="text-orange-900" />
          </div>
        </CardContent>
      </Card>

      {cows.length === 0 && (
        <Card className="bg-gradient-to-r from-purple-50 to-indigo-50 border-purple-200">
          <CardContent className="p-6 text-center">
            <Brain className="h-12 w-12 text-purple-600 mx-auto mb-4" />
            <p className="text-purple-900 font-medium mb-2">ابدأ بإضافة أبقار لقطيعك</p>
            <p className="text-purple-700 text-sm">يمكنك طرح أسئلة عامة، وستستخدم المحادثة بيانات المزرعة عند توفرها.</p>
          </CardContent>
        </Card>
      )}

      <Card className="border-amber-200 bg-amber-50">
        <CardContent className="space-y-2 p-4">
          <label htmlFor="gemini-api-key" className="block text-sm font-medium text-amber-950">
            مفتاح Gemini الخاص بك / Votre clé Gemini
          </label>
          <input
            id="gemini-api-key"
            type="password"
            value={geminiApiKey}
            onChange={(event) => {
              setGeminiApiKey(event.target.value)
              if (event.target.value.trim()) setKeyError("")
            }}
            placeholder="أدخل مفتاح Gemini قبل إرسال الرسالة"
            autoComplete="off"
            className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
            aria-describedby="gemini-api-key-help"
          />
          <p id="gemini-api-key-help" className="text-xs text-amber-800">
            لا يتم حفظ المفتاح في المتصفح أو قاعدة البيانات؛ يُرسل فقط مع طلب المحادثة الحالي.
          </p>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-purple-200 shadow-sm">
        <CardHeader className="bg-gradient-to-r from-purple-50 to-indigo-50 border-b">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-purple-600" />
              محادثة المزرعة / Discussion de la ferme
            </CardTitle>
            <Badge variant="outline">INRA 2018</Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="min-h-[340px] max-h-[560px] overflow-y-auto space-y-4 p-4 bg-white">
            {messages.length === 0 && (
              <div className="flex min-h-[280px] items-center justify-center text-center text-gray-500">
                <div className="max-w-md space-y-2">
                  <Brain className="h-10 w-10 mx-auto text-purple-300" />
                  <p className="font-medium text-gray-700">كيف يمكنني مساعدتك؟</p>
                  <p className="text-sm">اسأل عن العليقة، الطاقة، البروتين، إنتاج الحليب أو صحة أي بقرة.</p>
                </div>
              </div>
            )}
            {messages.map((message) => {
              const text = getMessageText(message)
              if (!text) return null
              const isUser = message.role === "user"
              return (
                <div key={message.id} className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}>
                  {!isUser && <Brain className="h-7 w-7 shrink-0 rounded-full bg-purple-100 p-1.5 text-purple-600" />}
                  <div className={`max-w-[85%] rounded-2xl px-4 py-3 whitespace-pre-wrap ${isUser ? "bg-purple-600 text-white" : "bg-gray-100 text-gray-800"}`}>
                    <div className="mb-1 flex items-center gap-2 text-xs opacity-70">
                      {isUser ? <UserRound className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                      {isUser ? "أنت" : "مساعد INRA"}
                    </div>
                    {text}
                  </div>
                </div>
              )
            })}
            {status === "submitted" || status === "streaming" ? (
              <div className="flex items-center gap-2 text-sm text-purple-600">
                <Loader2 className="h-4 w-4 animate-spin" /> جاري إعداد الإجابة...
              </div>
            ) : null}
            {error && <p className="text-sm text-red-600">تعذر إرسال الرسالة. تحقق من إعداد Gemini وحاول مجددًا.</p>}
          </div>
          <form onSubmit={submitMessage} className="flex gap-2 border-t bg-gray-50 p-3">
            {(keyError || error) && (
              <p className="mb-2 text-sm text-red-600">
                {keyError || "تعذر الاتصال بـ Gemini. تحقق من صحة المفتاح وحاول مجددًا."}
              </p>
            )}
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault()
                  event.currentTarget.form?.requestSubmit()
                }
              }}
              placeholder="اكتب سؤالك بالعربية أو الفرنسية..."
              className="min-h-[48px] flex-1 resize-none rounded-xl border border-gray-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-purple-400 focus:ring-2 focus:ring-purple-100"
              aria-label="رسالة المساعد"
            />
            <Button type="submit" disabled={!input.trim() || status === "submitted" || status === "streaming"} className="self-end bg-purple-600 hover:bg-purple-700">
              <Send className="h-4 w-4" />
              <span className="sr-only">إرسال</span>
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

function Stat({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="text-center p-3 bg-white rounded-lg">
      <p className="text-sm text-gray-600">{label}</p>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
    </div>
  )
}
