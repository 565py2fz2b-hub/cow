import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { generateText } from "ai"

// ==========================================
// هذا المسار يطلب من Gemini يقترح كميات أعلاف (JSON بس)
// لا يحفظ أي شيء - يرجّع اقتراح خام يستخدمه العميل كمسودة "العليقة الحالية"
// نفس مسار "حفظ العليقة" الموجود أصلاً هو اللي يتحكم بالحفظ الفعلي، مو هذا المسار
// ==========================================

const MODEL_NAME = "gemini-3.6-flash"

interface FeedLibraryItem {
  id: string
  name: string
  type: string
  ufl: number
  digestibleProtein: number
  calcium: number
  phosphorus: number
  fillValue?: number
  availability?: number
}

interface GenerateRationRequestBody {
  apiKey?: unknown
  feedLibrary?: unknown
  besoinUF?: unknown
  besoinPDI?: unknown
  capaciteIngestion?: unknown
  besoinCalcium?: unknown
  besoinPhosphorus?: unknown
  targetDescription?: unknown
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function sanitizeFeedLibrary(value: unknown): FeedLibraryItem[] {
  if (!Array.isArray(value)) {
    return []
  }

  const result: FeedLibraryItem[] = []

  for (const item of value) {
    if (typeof item !== "object" || item === null) {
      continue
    }

    const record = item as Record<string, unknown>
    const id = typeof record.id === "string" ? record.id : ""
    const name = typeof record.name === "string" ? record.name : ""
    const type = typeof record.type === "string" ? record.type : ""

    if (!id || !name) {
      continue
    }

    result.push({
      id,
      name,
      type,
      ufl: isFiniteNumber(record.ufl) ? record.ufl : 0,
      digestibleProtein: isFiniteNumber(record.digestibleProtein)
        ? record.digestibleProtein
        : 0,
      calcium: isFiniteNumber(record.calcium) ? record.calcium : 0,
      phosphorus: isFiniteNumber(record.phosphorus) ? record.phosphorus : 0,
      fillValue: isFiniteNumber(record.fillValue) ? record.fillValue : undefined,
      availability: isFiniteNumber(record.availability)
        ? record.availability
        : undefined,
    })
  }

  return result
}

function buildPrompt(
  feedLibrary: FeedLibraryItem[],
  needs: {
    besoinUF: number
    besoinPDI: number
    capaciteIngestion: number
    besoinCalcium?: number
    besoinPhosphorus?: number
  },
  targetDescription: string
): string {
  const feedList = feedLibrary
    .map(
      (feed) =>
        `- id="${feed.id}" | ${feed.name} | نوع=${feed.type} | UFL=${feed.ufl} | PDI=${feed.digestibleProtein}g/kg | Ca=${feed.calcium}g/kg | P=${feed.phosphorus}g/kg` +
        (feed.fillValue !== undefined ? ` | UEL=${feed.fillValue}` : "") +
        (feed.availability !== undefined ? ` | متوفر=${feed.availability}kg` : "")
    )
    .join("\n")

  return `أنت خبير تغذية أبقار حلوب حسب معايير INRA 2018.

الهدف: ${targetDescription || "غير محدد"}

الاحتياجات اليومية:
- الطاقة (BesUF): ${needs.besoinUF.toFixed(2)} UFL
- البروتين (BesPDI): ${needs.besoinPDI.toFixed(0)} g
- سعة الاستهلاك (CI): ${needs.capaciteIngestion.toFixed(2)} كغ/UEL
${needs.besoinCalcium !== undefined ? `- الكالسيوم: ${needs.besoinCalcium.toFixed(1)} g` : ""}
${needs.besoinPhosphorus !== undefined ? `- الفوسفور: ${needs.besoinPhosphorus.toFixed(1)} g` : ""}

مكتبة الأعلاف المتوفرة (استخدم الحقل id بالضبط كما هو مكتوب، لا تخترع أي id جديد):
${feedList}

المطلوب: كوّن عليقة متوازنة (كغ مادة جافة/يوم) تحقق:
1. إجمالي الكمية قريب من سعة الاستهلاك (لا يتجاوزها بأكثر من 10%).
2. الطاقة والبروتين يغطيان الاحتياج بحدود معقولة (±10%).
3. الأعلاف الخشنة (type=forage) لا تقل عن 40% من إجمالي المادة الجافة إن وُجدت أعلاف خشنة بالقائمة.
4. لا تستخدم أكثر من الكمية المتوفرة (متوفر) لأي علف إن كانت هذي القيمة موجودة.
5. استخدم 3 إلى 6 أعلاف كحد معقول، لا تستخدم كل القائمة إن لم يكن ضرورياً.

أعد ردك بصيغة JSON فقط بدون أي نص إضافي ولا markdown، بهذا الشكل بالضبط:
[{"ingredientId":"id هنا","quantity":0}]`
}

function extractJsonArray(text: string): unknown {
  const trimmed = text.trim()

  const withoutFences = trimmed
    .replace(/^```json/i, "")
    .replace(/^```/, "")
    .replace(/```$/, "")
    .trim()

  const start = withoutFences.indexOf("[")
  const end = withoutFences.lastIndexOf("]")

  if (start === -1 || end === -1 || end < start) {
    throw new Error("لا يوجد مصفوفة JSON برد المساعد.")
  }

  return JSON.parse(withoutFences.slice(start, end + 1))
}

export async function POST(request: Request) {
  let rawBody: unknown

  try {
    rawBody = await request.json()
  } catch {
    return Response.json(
      { error: "طلب غير صالح / Requête invalide." },
      { status: 400 }
    )
  }

  if (typeof rawBody !== "object" || rawBody === null) {
    return Response.json(
      { error: "طلب غير صالح / Requête invalide." },
      { status: 400 }
    )
  }

  const body = rawBody as GenerateRationRequestBody

  const apiKey =
    typeof body.apiKey === "string" ? body.apiKey.trim() : ""

  if (!apiKey) {
    return Response.json(
      { error: "أدخل مفتاح Gemini أولاً / Entrez votre clé Gemini." },
      { status: 400 }
    )
  }

  const feedLibrary = sanitizeFeedLibrary(body.feedLibrary)

  if (feedLibrary.length === 0) {
    return Response.json(
      { error: "مكتبة الأعلاف فارغة أو غير صالحة." },
      { status: 400 }
    )
  }

  const besoinUF = isFiniteNumber(body.besoinUF) ? body.besoinUF : 0
  const besoinPDI = isFiniteNumber(body.besoinPDI) ? body.besoinPDI : 0
  const capaciteIngestion = isFiniteNumber(body.capaciteIngestion)
    ? body.capaciteIngestion
    : 0

  if (besoinUF <= 0 || besoinPDI <= 0 || capaciteIngestion <= 0) {
    return Response.json(
      { error: "قيم الاحتياجات (BesUF/BesPDI/CI) غير صالحة." },
      { status: 400 }
    )
  }

  const besoinCalcium = isFiniteNumber(body.besoinCalcium)
    ? body.besoinCalcium
    : undefined
  const besoinPhosphorus = isFiniteNumber(body.besoinPhosphorus)
    ? body.besoinPhosphorus
    : undefined

  const targetDescription =
    typeof body.targetDescription === "string"
      ? body.targetDescription
      : ""

  const google = createGoogleGenerativeAI({ apiKey })

  const prompt = buildPrompt(
    feedLibrary,
    {
      besoinUF,
      besoinPDI,
      capaciteIngestion,
      besoinCalcium,
      besoinPhosphorus,
    },
    targetDescription
  )

  try {
    const result = await generateText({
      model: google(MODEL_NAME),
      prompt,
    })

    let parsed: unknown

    try {
      parsed = extractJsonArray(result.text)
    } catch (parseError) {
      console.error(
        "Gemini ration generation parse error:",
        parseError,
        result.text
      )

      return Response.json(
        {
          error:
            "تعذر فهم رد Gemini كقائمة أعلاف صالحة. جرّب مرة أخرى.",
        },
        { status: 502 }
      )
    }

    if (!Array.isArray(parsed)) {
      return Response.json(
        { error: "رد Gemini لم يكن قائمة كما هو متوقع." },
        { status: 502 }
      )
    }

    const feedIds = new Set(feedLibrary.map((feed) => feed.id))

    const components = parsed
      .map((item) => {
        if (typeof item !== "object" || item === null) {
          return null
        }

        const record = item as Record<string, unknown>
        const ingredientId =
          typeof record.ingredientId === "string"
            ? record.ingredientId.trim()
            : ""
        const quantity = record.quantity

        if (
          !ingredientId ||
          !feedIds.has(ingredientId) ||
          typeof quantity !== "number" ||
          !Number.isFinite(quantity) ||
          quantity <= 0
        ) {
          return null
        }

        return { ingredientId, quantity }
      })
      .filter(
        (item): item is { ingredientId: string; quantity: number } =>
          item !== null
      )

    if (components.length === 0) {
      return Response.json(
        {
          error:
            "لم يقترح Gemini أي أعلاف صالحة من مكتبتك. جرّب مرة أخرى أو تحقق من مكتبة الأعلاف.",
        },
        { status: 502 }
      )
    }

    return Response.json(
      {
        success: true,
        components,
      },
      { status: 200 }
    )
  } catch (generationError) {
    console.error(
      "Gemini ration generation error:",
      generationError
    )

    return Response.json(
      {
        error:
          "تعذر الاتصال بـ Gemini لإنشاء العليقة. تحقق من مفتاح API واتصالك بالإنترنت.",
      },
      { status: 502 }
    )
  }
}
