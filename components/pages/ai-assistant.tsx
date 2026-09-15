import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { convertToModelMessages, streamText } from "ai"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const SYSTEM_PROMPT = `
أنت اختصاصي تغذية أبقار وطبيب بيطري خبير بمعايير INRA 2018.

التعليمات:
- حلل بيانات المزرعة المرفقة قبل الإجابة.
- أجب بالعربية أو الفرنسية حسب لغة المستخدم.
- لا تخترع قيماً أو معلومات غير موجودة.
- قدم إجابات عملية ومباشرة.
- وضح المخاطر الصحية المحتملة.
- اذكر متى تتطلب الحالة طبيباً بيطرياً أو تحليلاً مخبرياً.
- لا تعتبر الإجابة بديلاً عن الفحص البيطري المباشر.
`

type ChatRequestBody = {
  messages?: unknown
  farmContext?: unknown
  apiKey?: unknown
  validateOnly?: unknown
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }

  if (typeof error === "string") {
    return error
  }

  return "Unknown Gemini error"
}

function createErrorResponse(
  error: unknown
): Response {
  const originalMessage =
    getErrorMessage(error)

  const normalizedMessage =
    originalMessage.toLowerCase()

  if (
    normalizedMessage.includes("api key") ||
    normalizedMessage.includes("api_key") ||
    normalizedMessage.includes("unauthenticated") ||
    normalizedMessage.includes("permission_denied") ||
    normalizedMessage.includes("permission denied") ||
    normalizedMessage.includes("invalid key")
  ) {
    return Response.json(
      {
        error:
          "مفتاح Gemini غير صالح أو لا يملك الصلاحية المطلوبة.",
        details: originalMessage,
      },
      {
        status: 401,
      }
    )
  }

  if (
    normalizedMessage.includes("quota") ||
    normalizedMessage.includes("resource_exhausted") ||
    normalizedMessage.includes("rate limit") ||
    normalizedMessage.includes("too many requests")
  ) {
    return Response.json(
      {
        error:
          "تم تجاوز حصة Gemini أو عدد الطلبات المسموح بها.",
        details: originalMessage,
      },
      {
        status: 429,
      }
    )
  }

  if (
    normalizedMessage.includes("model") &&
    (
      normalizedMessage.includes("not found") ||
      normalizedMessage.includes("not supported")
    )
  ) {
    return Response.json(
      {
        error:
          "نموذج Gemini المطلوب غير متاح لهذا المفتاح.",
        details: originalMessage,
      },
      {
        status: 400,
      }
    )
  }

  return Response.json(
    {
      error:
        "تعذر الاتصال بـ Gemini حالياً.",
      details: originalMessage,
    },
    {
      status: 500,
    }
  )
}

export async function POST(
  request: Request
) {
  try {
    const rawBody: unknown =
      await request.json()

    if (
      typeof rawBody !== "object" ||
      rawBody === null
    ) {
      return Response.json(
        {
          error:
            "بيانات الطلب غير صحيحة / Requête invalide.",
        },
        {
          status: 400,
        }
      )
    }

    const body =
      rawBody as ChatRequestBody

    const apiKey =
      typeof body.apiKey === "string"
        ? body.apiKey.trim()
        : ""

    if (!apiKey) {
      return Response.json(
        {
          error:
            "أدخل مفتاح Gemini أولاً / Entrez votre clé Gemini.",
        },
        {
          status: 400,
        }
      )
    }

    const google =
      createGoogleGenerativeAI({
        apiKey,
      })

    if (body.validateOnly === true) {
      try {
        const validationResult =
          streamText({
            model: google(
              "gemini-2.5-flash"
            ),
            prompt:
              "Reply with exactly: OK",
            temperature: 0,
          })

        await validationResult.text

        return Response.json(
          {
            success: true,
            message:
              "تم تأكيد مفتاح Gemini بنجاح.",
          },
          {
            status: 200,
          }
        )
      } catch (validationError) {
        console.error(
          "Gemini key validation error:",
          validationError
        )

        return createErrorResponse(
          validationError
        )
      }
    }

    const messages =
      Array.isArray(body.messages)
        ? body.messages
        : []

    if (messages.length === 0) {
      return Response.json(
        {
          error:
            "لا توجد رسالة لإرسالها / Aucun message à envoyer.",
        },
        {
          status: 400,
        }
      )
    }

    const farmContext =
      typeof body.farmContext ===
      "string"
        ? body.farmContext
        : "{}"

    const modelMessages =
      await convertToModelMessages(
        messages
      )

    const result = streamText({
      model: google(
        "gemini-2.5-flash"
      ),

      system: `${SYSTEM_PROMPT}

بيانات المزرعة الحالية بصيغة JSON:
${farmContext}`,

      messages: modelMessages,

      temperature: 0.3,
    })

    return result
      .toUIMessageStreamResponse({
        onError: (
          streamingError: unknown
        ) => {
          console.error(
            "Gemini streaming error:",
            streamingError
          )

          return getErrorMessage(
            streamingError
          )
        },
      })
  } catch (error) {
    console.error(
      "Gemini route error:",
      error
    )

    return createErrorResponse(error)
  }
}
