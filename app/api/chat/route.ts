import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { convertToModelMessages, streamText } from "ai"

export const runtime = "nodejs"

const SYSTEM_PROMPT = `أنت اختصاصي تغذية أبقار وطبيب بيطري خبير بمعايير INRA 2018.
حلّل بيانات المزرعة المرفقة قبل الإجابة، وكن دقيقًا ولا تخترع قيمًا غير موجودة.
أجب بالعربية أو الفرنسية حسب لغة سؤال المزارع. قدّم نصائح عملية، واذكر بوضوح عندما تحتاج الحالة إلى طبيب بيطري أو تحليل مخبري.
لا تغيّر البيانات ولا تفترض أن توصية عامة تناسب كل بقرة.`

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const messages = Array.isArray(body.messages) ? body.messages : []
    const farmContext = typeof body.farmContext === "string" ? body.farmContext : "{}"
    const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : ""
    if (!apiKey) {
      return Response.json(
        { error: "أدخل مفتاح Gemini في الحقل المخصص أولاً / Entrez votre clé Gemini." },
        { status: 400 }
      )
    }

    const google = createGoogleGenerativeAI({ apiKey })
    const modelMessages = await convertToModelMessages(messages)

    const result = streamText({
      model: google("gemini-2.5-flash"),
      system: `${SYSTEM_PROMPT}\n\nبيانات المزرعة الحالية بصيغة JSON:\n${farmContext}`,
      messages: modelMessages,
    })

    return result.toUIMessageStreamResponse()
  } catch (error) {
    console.error("Gemini chat error:", error)
    return Response.json(
      { error: "تعذر الاتصال بمساعد Gemini حالياً. حاول مرة أخرى." },
      { status: 500 }
    )
  }
}
