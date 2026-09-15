import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { convertToModelMessages, streamText } from "ai"

export const runtime = "nodejs"

const SYSTEM_PROMPT = `
أنت اختصاصي تغذية أبقار وطبيب بيطري خبير بمعايير INRA 2018.

القواعد:
- حلل بيانات المزرعة قبل الإجابة.
- أجب بالعربية أو الفرنسية حسب لغة المستخدم.
- لا تخترع أي بيانات غير موجودة.
- اذكر بوضوح أي مخاطر صحية.
- اذكر متى يجب استدعاء طبيب بيطري.
- اجعل الإجابات عملية ومباشرة.
`

export async function POST(request: Request) {
  try {
    const body = await request.json()

    const apiKey =
      typeof body.apiKey === "string"
        ? body.apiKey.trim()
        : ""

    if (!apiKey) {
      return Response.json(
        {
          error: "Gemini API key is missing",
        },
        {
          status: 400,
        }
      )
    }

    const messages = Array.isArray(body.messages)
      ? body.messages
      : []

    const farmContext =
      typeof body.farmContext === "string"
        ? body.farmContext
        : "{}"

    const google = createGoogleGenerativeAI({
      apiKey,
    })

    const modelMessages =
      await convertToModelMessages(messages)

    const result = streamText({
      model: google("gemini-1.5-flash"),

      system: `
${SYSTEM_PROMPT}

بيانات المزرعة:

${farmContext}
      `,

      messages: modelMessages,

      temperature: 0.3,

      maxTokens: 2048,
    })

    return result.toUIMessageStreamResponse()
  } catch (error) {
    console.error("Gemini Error:", error)

    if (error instanceof Error) {
      return Response.json(
        {
          error: error.message,
        },
        {
          status: 500,
        }
      )
    }

    return Response.json(
      {
        error: "Unknown Gemini Error",
      },
      {
        status: 500,
      }
    )
  }
}
