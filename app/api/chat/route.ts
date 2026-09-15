import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { convertToModelMessages, streamText } from "ai"

export const runtime = "nodejs"

const SYSTEM_PROMPT = `
أنت اختصاصي تغذية أبقار وطبيب بيطري خبير بمعايير INRA 2018.
حلّل بيانات المزرعة المرفقة قبل الإجابة.
أجب بالعربية أو الفرنسية حسب لغة المستخدم.
لا تخترع قيماً غير موجودة في البيانات.
اذكر بوضوح متى تتطلب الحالة تدخلاً بيطرياً.
`

export async function POST(request: Request) {
  try {
    const body = await request.json()

    const messages = Array.isArray(body.messages)
      ? body.messages
      : []

    const farmContext =
      typeof body.farmContext === "string"
        ? body.farmContext
        : "{}"

    const apiKey =
      typeof body.apiKey === "string"
        ? body.apiKey.trim()
        : ""

    if (!apiKey) {
      return Response.json(
        {
          error:
            "أدخل مفتاح Gemini أولاً / Entrez votre clé Gemini."
        },
        { status: 400 }
      )
    }

    const google = createGoogleGenerativeAI({
      apiKey,
    })

    const modelMessages =
      await convertToModelMessages(messages)

    const result = streamText({
      model: google("gemini-2.5-flash"),
      system: `
${SYSTEM_PROMPT}

بيانات المزرعة الحالية:
${farmContext}
      `,
      messages: modelMessages,
      temperature: 0.3,
    })

    return result.toUIMessageStreamResponse()
  } catch (error) {
    console.error("Gemini Error:", error)

    let errorMessage = "خطأ غير معروف"

    if (error instanceof Error) {
      errorMessage = error.message
    }

    return Response.json(
      {
        error: "Gemini request failed",
        details: errorMessage,
      },
      {
        status: 500,
      }
    )
  }
}
