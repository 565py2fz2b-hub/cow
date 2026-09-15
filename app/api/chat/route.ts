import { createGoogleGenerativeAI } from "@ai-sdk/google"
import {
  generateText,
  streamText,
} from "ai"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const MODEL_NAME = "gemini-3.6-flash"

const SYSTEM_PROMPT = `
أنت مساعد متخصص في تغذية الأبقار وصحة القطيع وفق معايير.

التعليمات:
- أجب بالعربية أو الفرنسية حسب لغة المستخدم.
- أجب مباشرة عن السؤال الذي أرسله المستخدم.
- لا تحلل بيانات المزرعة تلقائياً عند التحية.
- إذا كانت الرسالة مجرد تحية، فرد بتحية قصيرة فقط.
- استخدم بيانات المزرعة عندما يطلب المستخدم تحليلاً أو توصية.
- لا تخترع قيماً أو معلومات غير موجودة في البيانات.
- إذا كان السؤال غير واضح، اطلب من المستخدم توضيح المطلوب.
- قدم إجابات عملية وواضحة ومختصرة.
- وضح المخاطر الصحية المحتملة عند الحاجة.
- اذكر متى تتطلب الحالة تدخلاً بيطرياً أو تحليلاً مخبرياً.
- لا تعتبر الإجابة بديلاً عن الفحص البيطري المباشر.
`

type ChatRequestBody = {
  apiKey?: unknown
  messages?: unknown
  farmContext?: unknown
  validateOnly?: unknown
}

type MessagePart = {
  type?: unknown
  text?: unknown
}

type ChatMessage = {
  role?: unknown
  parts?: unknown
}

function getErrorMessage(
  error: unknown
): string {
  if (error instanceof Error) {
    return error.message
  }

  if (typeof error === "string") {
    return error
  }

  try {
    return JSON.stringify(error)
  } catch {
    return "Unknown Gemini error"
  }
}

function createErrorResponse(
  error: unknown
): Response {
  const details =
    getErrorMessage(error)

  const normalized =
    details.toLowerCase()

  if (
    normalized.includes("api key") ||
    normalized.includes("api_key") ||
    normalized.includes("invalid key") ||
    normalized.includes("unauthenticated") ||
    normalized.includes("permission_denied") ||
    normalized.includes("permission denied") ||
    normalized.includes("forbidden")
  ) {
    return Response.json(
      {
        error:
          "مفتاح Gemini غير صالح أو لا يملك الصلاحية المطلوبة.",
        details,
      },
      {
        status: 401,
      }
    )
  }

  if (
    normalized.includes("quota") ||
    normalized.includes("resource_exhausted") ||
    normalized.includes("rate limit") ||
    normalized.includes("too many requests") ||
    normalized.includes("429")
  ) {
    return Response.json(
      {
        error:
          "تم تجاوز حصة Gemini أو عدد الطلبات المسموح بها. انتظر قليلاً ثم حاول مجدداً.",
        details,
      },
      {
        status: 429,
      }
    )
  }

  if (
    normalized.includes("model") &&
    (
      normalized.includes("not found") ||
      normalized.includes("not supported") ||
      normalized.includes("not available") ||
      normalized.includes("no longer available")
    )
  ) {
    return Response.json(
      {
        error:
          "نموذج Gemini المطلوب غير متاح لهذا المفتاح.",
        details,
      },
      {
        status: 400,
      }
    )
  }

  if (
    normalized.includes("timeout") ||
    normalized.includes("timed out") ||
    normalized.includes("aborted")
  ) {
    return Response.json(
      {
        error:
          "انتهت مهلة الاتصال بـ Gemini. حاول إرسال السؤال مرة أخرى.",
        details,
      },
      {
        status: 504,
      }
    )
  }

  return Response.json(
    {
      error:
        "تعذر الاتصال بـ Gemini حالياً.",
      details,
    },
    {
      status: 500,
    }
  )
}

function extractTextFromParts(
  parts: unknown
): string {
  if (!Array.isArray(parts)) {
    return ""
  }

  return parts
    .map((part: unknown) => {
      if (
        typeof part !== "object" ||
        part === null ||
        Array.isArray(part)
      ) {
        return ""
      }

      const typedPart =
        part as MessagePart

      if (
        typedPart.type === "text" &&
        typeof typedPart.text === "string"
      ) {
        return typedPart.text
      }

      return ""
    })
    .join("")
    .trim()
}

function getLastUserText(
  messages: unknown[]
): string {
  for (
    let index = messages.length - 1;
    index >= 0;
    index--
  ) {
    const message =
      messages[index]

    if (
      typeof message !== "object" ||
      message === null ||
      Array.isArray(message)
    ) {
      continue
    }

    const typedMessage =
      message as ChatMessage

    if (
      typedMessage.role !== "user"
    ) {
      continue
    }

    const text =
      extractTextFromParts(
        typedMessage.parts
      )

    if (text) {
      return text
    }
  }

  return ""
}

export async function POST(
  request: Request
) {
  try {
    const rawBody: unknown =
      await request.json()

    if (
      typeof rawBody !== "object" ||
      rawBody === null ||
      Array.isArray(rawBody)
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
          await generateText({
            model:
              google(MODEL_NAME),

            prompt:
              "Return only the word OK.",
          })

        const validationText =
          validationResult.text.trim()

        if (!validationText) {
          throw new Error(
            "Gemini returned an empty response."
          )
        }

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
      } catch (
        validationError
      ) {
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

    const latestUserText =
      getLastUserText(messages)

    if (!latestUserText) {
      return Response.json(
        {
          error:
            "لم يتم العثور على نص صالح في آخر رسالة للمستخدم.",
        },
        {
          status: 400,
        }
      )
    }

    const farmContext =
      typeof body.farmContext ===
        "string" &&
      body.farmContext.trim()
        ? body.farmContext
        : "{}"

    const result = streamText({
      model:
        google(MODEL_NAME),

      system: `${SYSTEM_PROMPT}

بيانات المزرعة الحالية بصيغة JSON:
${farmContext}`,

      prompt: latestUserText,

      onError: (
        generationError
      ) => {
        console.error(
          "Gemini generation error:",
          generationError
        )
      },
    })

    return result
      .toUIMessageStreamResponse({
        onError: (
          streamError: unknown
        ) => {
          console.error(
            "Gemini streaming error:",
            streamError
          )

          return getErrorMessage(
            streamError
          )
        },
      })
  } catch (error) {
    console.error(
      "Gemini route error:",
      error
    )

    return createErrorResponse(
      error
    )
  }
}
