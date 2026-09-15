import { createGoogleGenerativeAI } from "@ai-sdk/google"
import {
  generateText,
  streamText,
  tool,
} from "ai"
import { z } from "zod"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

const MODEL_NAME = "gemini-3.6-flash"

const MAX_HISTORY_MESSAGES = 8
const MAX_FARM_CONTEXT_LENGTH = 60000
const MAX_MESSAGE_LENGTH = 4000

const SYSTEM_PROMPT = `
أنت مساعد خبير متخصص في تغذية الأبقار الحلوب وصحة القطيع وفق معايير المعهد الوطني الفرنسي للبحوث الزراعية (INRA 2018).

قواعد المحادثة:
- أجب بالعربية أو الفرنسية حسب لغة المستخدم.
- افهم السؤال الحالي بالاعتماد على الرسائل السابقة والسياق الزراعي المرفق.
- إذا قال المستخدم "نعم" أو "نفذ" أو "كوّنها"، فارجع إلى الطلب السابق ونفذه مستدعياً أداة proposeRation.
- إذا كانت الرسالة تحية فقط، فرد بتحية مهنية قصيرة.
- لا تعيد تحليل المزرعة كاملة في كل إجابة.
- لا تكرر المعلومات التي ذكرتها سابقاً إلا عند الضرورة.
- اجعل الإجابة واضحة، دقيقة ومختصرة، ويفضل ألا تتجاوز 350 كلمة.
- لا تتوقف في منتصف الإجابة.
- لا تخترع بيانات غير موجودة في بيانات المزرعة.

توجيه حماية القطيع (Herd Protection Directive - إلزامي وحاسم):
- قرارات تغذية الأبقار حساسة جداً وأي خطأ في الحسابات أو نسب الأعلاف قد يسبب أضراراً صحية جسيمة (مثل حموضة الكرش الحادة أو تحت الحادة SARA، نقص الكالسيوم، التهاب الضرع، أو هبوط إنتاج الحليب).
- لا تقم أبداً بالادعاء بأنك قمت بحفظ أو تعديل أو تخزين العليقة في النظام أو في المتصفح أو في localStorage.
- عندما يطلب المستخدم تكوين، اقتراح، تعديل أو موازنة عليقة، يجب عليك دائماً استدعاء أداة (tool) المسماة "proposeRation".
- وضح للمستخدم في رسالتك أن العليقة المعروضة هي "مقترح للمراجعة" تم إعداده له، وعليه تدقيقها واعتمادها يدوياً عبر زر "Review and Save Ration" (مراجعة وحفظ العليقة).

قواعد تكوين العليقة في أداة proposeRation:
- استخدم فقط الأعلاف المتوفرة في مكتبة الأعلاف المرفقة في سياق المزرعة (feedLibrary) مستعيناً بمعرف كل علف (ingredientId).
- الكميات (quantity) يجب أن تكون محسوبة بدقة بالكيلوغرام من المادة الجافة للرأس يومياً (kg MS / vache / jour).
- راعِ وزن البقرة أو المجموعة، إنتاج الحليب اليومي، أيام الحليب DIM، مرحلة الإنتاج، حالة الجسم BCS وحالة الحمل.
- اضبط التوازن بين العلف الخشن (المالئ) والأعلاف المركزة، بحيث لا تقل نسبة الألياف NDF عن 28-32% من المادة الجافة لتجنب حموضة الكرش.
- حدد التحذيرات الغذائية (warnings) بدقة متناهية (مثال: خطر حموضة، نسبة مركزات عالية، نقص فوسفور أو كالسيوم).
- ضع توصيات تغذية عملية (recommendations) مثل: التدرج التغذوي على مدى 7 إلى 10 أيام، توفير المياه النظيفة باستمرار، وتقديم العلف الخشن أولاً.
- التوصية الاستشارية لا تغني عن التحليل المخبري الدوري للأعلاف ومتابعة الطبيب البيطري.
`

const proposeRationSchema = z.object({
  action: z
    .enum(["create_ration", "update_ration"])
    .describe("نوع الإجراء: إنشاء عليقة جديدة أو تعديل عليقة قائمة"),
  rationId: z
    .string()
    .optional()
    .describe("معرف العليقة المراد تعديلها عند اختيار update_ration"),
  name: z
    .string()
    .describe("اسم العليقة الواضح والمعبر (مثال: عليقة أبقار الحليب عالية الإنتاج)"),
  targetGroup: z
    .string()
    .describe("معرف أو اسم البقرة أو مجموعة الإنتاج المستهدفة"),
  targetType: z
    .enum(["cow", "group", "general"])
    .optional()
    .describe("نوع الهدف: بقرة فردية أو مجموعة إنتاج أو القطيع العام"),
  headCount: z
    .number()
    .optional()
    .describe("عدد رؤوس الأبقار في المجموعة المستهدفة"),
  components: z
    .array(
      z.object({
        ingredientId: z
          .string()
          .describe("معرف العلف المطابق لمكتبة الأعلاف feedLibrary"),
        ingredientName: z
          .string()
          .optional()
          .describe("اسم العلف بالعربية أو الفرنسية لتسهيل القراءة"),
        quantity: z
          .number()
          .positive()
          .describe("كمية المادة الجافة بالكيلوغرام للرأس يومياً (kg MS / vache / jour)"),
      })
    )
    .min(1)
    .describe("قائمة مكونات العليقة مع كمية المادة الجافة اليومية لكل مكون"),
  nutritionalSummary: z
    .object({
      totalDryMatter: z.number().optional().describe("إجمالي استهلاك المادة الجافة (كغ MS)"),
      totalUFL: z.number().optional().describe("إجمالي طاقة الحليب UFL"),
      totalPDI: z.number().optional().describe("إجمالي البروتين القابل للهضم بالجرام PDI"),
      totalNDF: z.number().optional().describe("نسبة الألياف NDF % في العليقة"),
      totalCalcium: z.number().optional().describe("إجمالي الكالسيوم بالجرام"),
      totalPhosphorus: z.number().optional().describe("إجمالي الفوسفور بالجرام"),
      forageRatio: z.number().optional().describe("نسبة الأعلاف المالئة %"),
      costPerDay: z.number().optional().describe("التكلفة اليومية التقديرية للرأس بالدينار"),
    })
    .optional()
    .describe("الملخص التقديري للقيم الغذائية والتكلفة"),
  warnings: z
    .array(z.string())
    .describe("تنبيهات السلامة والوقاية (خطر الحموضة، انخفاض الألياف، زيادة المركزات...)"),
  recommendations: z
    .array(z.string())
    .describe("توصيات إدارية وعملية لتطبيق العليقة (التدرج في التغذية، توفير المياه...)"),
  reasoning: z
    .string()
    .optional()
    .describe("التعليل العلمي والتغذوي لاختيار هذه المكونات والكميات وفق معايير INRA 2018"),
})

type ChatRequestBody = {
  apiKey?: unknown
  messages?: unknown
  farmContext?: unknown
  validateOnly?: unknown
}

type UnknownRecord = Record<string, unknown>

type SafeChatMessage = {
  role: "user" | "assistant"
  text: string
}

function isRecord(
  value: unknown
): value is UnknownRecord {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  )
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

function extractPartText(
  parts: unknown
): string {
  if (!Array.isArray(parts)) {
    return ""
  }

  return parts
    .map((part: unknown) => {
      if (!isRecord(part)) {
        return ""
      }

      if (
        part.type === "text" &&
        typeof part.text === "string"
      ) {
        return part.text
      }

      return ""
    })
    .join("")
    .trim()
    .slice(0, MAX_MESSAGE_LENGTH)
}

function extractMessages(
  messages: unknown
): SafeChatMessage[] {
  if (!Array.isArray(messages)) {
    return []
  }

  const safeMessages: SafeChatMessage[] = []

  for (const message of messages) {
    if (!isRecord(message)) {
      continue
    }

    if (
      message.role !== "user" &&
      message.role !== "assistant"
    ) {
      continue
    }

    const text = extractPartText(
      message.parts
    )

    if (!text) {
      continue
    }

    safeMessages.push({
      role: message.role,
      text,
    })
  }

  return safeMessages.slice(
    -MAX_HISTORY_MESSAGES
  )
}

function buildConversationPrompt(
  messages: SafeChatMessage[]
): string {
  const conversation = messages
    .map((message) => {
      const speaker =
        message.role === "user"
          ? "المستخدم"
          : "المساعد"

      return `${speaker}: ${message.text}`
    })
    .join("\n\n")

  return `
هذه آخر رسائل المحادثة مرتبة من الأقدم إلى الأحدث:

${conversation}

أجب عن آخر رسالة للمستخدم مع الاستفادة من السياق السابق القريب.
`
}

function sanitizeFarmContext(
  value: unknown
): string {
  if (typeof value !== "string") {
    return "{}"
  }

  const trimmed = value.trim()

  if (!trimmed) {
    return "{}"
  }

  return trimmed.slice(
    0,
    MAX_FARM_CONTEXT_LENGTH
  )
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
    normalized.includes("forbidden") ||
    normalized.includes("401")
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
    normalized.includes("aborted") ||
    normalized.includes("deadline")
  ) {
    return Response.json(
      {
        error:
          "انتهت مهلة الاتصال بـ Gemini. أعد إرسال السؤال.",
        details,
      },
      {
        status: 504,
      }
    )
  }

  if (
    normalized.includes("empty response") ||
    normalized.includes("no output generated")
  ) {
    return Response.json(
      {
        error:
          "لم يُرجع Gemini إجابة. حاول صياغة السؤال بشكل أقصر.",
        details,
      },
      {
        status: 502,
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

export async function POST(
  request: Request
) {
  try {
    const rawBody: unknown =
      await request.json()

    if (!isRecord(rawBody)) {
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
            model: google(MODEL_NAME),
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
      extractMessages(body.messages)

    if (messages.length === 0) {
      return Response.json(
        {
          error:
            "لا توجد رسالة صالحة لإرسالها.",
        },
        {
          status: 400,
        }
      )
    }

    const lastMessage =
      messages[messages.length - 1]

    if (
      !lastMessage ||
      lastMessage.role !== "user"
    ) {
      return Response.json(
        {
          error:
            "يجب أن تكون آخر رسالة من المستخدم.",
        },
        {
          status: 400,
        }
      )
    }

    const farmContext =
      sanitizeFarmContext(
        body.farmContext
      )

    const conversationPrompt =
      buildConversationPrompt(
        messages
      )

    const result = streamText({
      model: google(MODEL_NAME),

      system: `${SYSTEM_PROMPT}

بيانات المزرعة الحالية بصيغة JSON:
${farmContext}`,

      prompt: conversationPrompt,

      tools: {
        proposeRation: tool({
          description:
            "اقتراح تكوين أو تعديل عليقة متوازنة للأبقار وفق معايير INRA 2018. تنبيه حماية القطيع: هذا الإجراء يقدم مقترحاً للعرض والمراجعة البشرية فقط ولا يقوم بالحفظ التلقائي في النظام.",
          inputSchema: proposeRationSchema,
          execute: async (proposal) => {
            return {
              status: "proposed",
              canSave: false, // Critical Herd Protection: strictly requires human review and confirmation
              message:
                "تم تجهيز مقترح العليقة بنجاح وفق معايير INRA 2018 وهو بانتظار مراجعتك واعتمادك اليدوي.",
              proposal,
            }
          },
        }),
      },

      onError: (
        generationError: unknown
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

    return createErrorResponse(error)
  }
}
