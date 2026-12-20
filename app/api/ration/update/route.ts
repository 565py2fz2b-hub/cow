import { validateStoredRations } from "@/lib/storage-schema"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const MAX_BODY_BYTES = 1_000_000
const MAX_COMPONENTS = 100
const MAX_FEEDS = 500
const MAX_CURRENT_RATIONS = 500
const MAX_QUANTITY_KG = 200

type RationAction =
  | "create_ration"
  | "update_ration"
  | "delete_ration"

type FeedType =
  | "forage"
  | "concentrate"
  | "mineral"
  | "supplement"

type RationComponent = {
  ingredientId: string
  quantity: number
}

type FeedIngredient = {
  id: string
  name: string
  nameAr?: string
  nameFr?: string
  type: FeedType

  dryMatter: number
  crudeProtein: number
  digestibleProtein: number

  ufl: number
  ufv: number

  ndf: number
  adf: number

  calcium: number
  phosphorus: number
  magnesium: number
  potassium: number
  sodium: number

  fillValue?: number

  price: number
  availability: number
}

type NutritionNeeds = {
  maintenance: number
  production: number
  pregnancy: number
  growth: number
  total: number
}

type Ration = {
  id: string
  name: string
  targetGroup: string
  components: RationComponent[]
  headCount?: number

  totalDryMatter: number
  totalUFL: number
  totalPDI: number
  totalNDF: number
  totalCalcium: number
  totalPhosphorus: number

  energyNeeds: NutritionNeeds
  proteinNeeds: NutritionNeeds

  isBalanced: boolean
  warnings: string[]
  recommendations: string[]

  costPerDay: number
  costPerLiter?: number

  createdAt: string
  updatedAt: string
}

type UpdateRationRequest = {
  action?: unknown
  rationId?: unknown
  name?: unknown
  targetGroup?: unknown
  headCount?: unknown
  components?: unknown
  feedLibrary?: unknown
  currentRations?: unknown
  energyNeeds?: unknown
  proteinNeeds?: unknown
  milkProduction?: unknown
  warnings?: unknown
  recommendations?: unknown
}

type UnknownRecord =
  Record<string, unknown>

function isRecord(
  value: unknown
): value is UnknownRecord {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  )
}

function isFiniteNumber(
  value: unknown
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value)
  )
}

function round(
  value: number,
  decimals = 2
): number {
  const multiplier =
    10 ** decimals

  return (
    Math.round(
      (value + Number.EPSILON) *
        multiplier
    ) / multiplier
  )
}

function cleanText(
  value: unknown,
  fallback = ""
): string {
  if (typeof value !== "string") {
    return fallback
  }

  return value.trim().slice(0, 500)
}

function cleanStringArray(
  value: unknown
): string[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value
    .filter(
      (item): item is string =>
        typeof item === "string"
    )
    .map((item) => item.trim().slice(0, 500))
    .filter(Boolean)
    .slice(0, 20)
}

function emptyNeeds():
  NutritionNeeds {
  return {
    maintenance: 0,
    production: 0,
    pregnancy: 0,
    growth: 0,
    total: 0,
  }
}

function parseNeeds(
  value: unknown
): NutritionNeeds {
  if (!isRecord(value)) {
    return emptyNeeds()
  }

  const maintenance =
    isFiniteNumber(
      value.maintenance
    )
      ? Math.max(
          0,
          value.maintenance
        )
      : 0

  const production =
    isFiniteNumber(
      value.production
    )
      ? Math.max(
          0,
          value.production
        )
      : 0

  const pregnancy =
    isFiniteNumber(
      value.pregnancy
    )
      ? Math.max(
          0,
          value.pregnancy
        )
      : 0

  const growth =
    isFiniteNumber(value.growth)
      ? Math.max(0, value.growth)
      : 0

  const calculatedTotal =
    maintenance +
    production +
    pregnancy +
    growth

  // المجموع يُشتق من أجزائه حتى لا يخفي total صفري احتياجًا فعليًا
  const total = calculatedTotal

  return {
    maintenance:
      round(maintenance),
    production:
      round(production),
    pregnancy:
      round(pregnancy),
    growth:
      round(growth),
    total:
      round(total),
  }
}

function parseComponents(
  value: unknown
): RationComponent[] {
  if (!Array.isArray(value)) {
    return []
  }

  const merged =
    new Map<string, number>()

  for (const item of value.slice(0, MAX_COMPONENTS)) {
    if (!isRecord(item)) {
      continue
    }

    const ingredientId =
      cleanText(
        item.ingredientId
      )

    const quantity =
      item.quantity

    if (
      !ingredientId ||
      !isFiniteNumber(quantity) ||
      quantity <= 0 ||
      quantity > MAX_QUANTITY_KG
    ) {
      continue
    }

    const previousQuantity =
      merged.get(ingredientId) ??
      0

    merged.set(
      ingredientId,
      previousQuantity +
        quantity
    )
  }

  return Array.from(
    merged.entries()
  )
    .map(
      ([
        ingredientId,
        quantity,
      ]) => ({
        ingredientId,
        quantity:
          round(quantity, 3),
      })
    )
    .filter((component) => component.quantity > 0)
}

function parseFeedLibrary(
  value: unknown
): FeedIngredient[] {
  if (!Array.isArray(value)) {
    return []
  }

  const feeds:
    FeedIngredient[] = []

  const seenFeedIds = new Set<string>()
  for (const item of value.slice(0, MAX_FEEDS)) {
    if (!isRecord(item)) {
      continue
    }

    const id =
      cleanText(item.id)

    if (id && seenFeedIds.has(id)) {
      continue
    }
    seenFeedIds.add(id)

    const name =
      cleanText(item.name)

    if (!id || !name) {
      continue
    }

    const requiredNumbers = [
      item.dryMatter,
      item.crudeProtein,
      item.digestibleProtein,
      item.ufl,
      item.ufv,
      item.ndf,
      item.adf,
      item.calcium,
      item.phosphorus,
      item.magnesium,
      item.potassium,
      item.sodium,
      item.price,
      item.availability,
    ]

    if (
      !requiredNumbers.every(
        isFiniteNumber
      )
    ) {
      continue
    }

    // حدود معقولية تمنع فيض Infinity الذي يتحول إلى null في JSON
    const withinCaps =
      (item.dryMatter as number) <= 100 &&
      (item.crudeProtein as number) <= 100 &&
      (item.ndf as number) <= 100 &&
      (item.adf as number) <= 100 &&
      (item.digestibleProtein as number) <= 500 &&
      (item.ufl as number) <= 3 &&
      (item.ufv as number) <= 3 &&
      (item.calcium as number) <= 1000 &&
      (item.phosphorus as number) <= 1000 &&
      (item.magnesium as number) <= 1000 &&
      (item.potassium as number) <= 1000 &&
      (item.sodium as number) <= 1000 &&
      (item.price as number) <= 10000 &&
      (item.availability as number) <= 10_000_000

    if (!withinCaps) {
      continue
    }

    const validTypes:
      FeedType[] = [
        "forage",
        "concentrate",
        "mineral",
        "supplement",
      ]

    const type =
      validTypes.includes(
        item.type as FeedType
      )
        ? (item.type as FeedType)
        : "supplement"

    feeds.push({
      id,
      name,
      nameAr:
        cleanText(
          item.nameAr
        ) || undefined,
      nameFr:
        cleanText(
          item.nameFr
        ) || undefined,
      type,

      dryMatter:
        Math.max(
          0,
          item.dryMatter as number
        ),

      crudeProtein:
        Math.max(
          0,
          item.crudeProtein as number
        ),

      digestibleProtein:
        Math.max(
          0,
          item.digestibleProtein as number
        ),

      ufl:
        Math.max(
          0,
          item.ufl as number
        ),

      ufv:
        Math.max(
          0,
          item.ufv as number
        ),

      ndf:
        Math.max(
          0,
          item.ndf as number
        ),

      adf:
        Math.max(
          0,
          item.adf as number
        ),

      calcium:
        Math.max(
          0,
          item.calcium as number
        ),

      phosphorus:
        Math.max(
          0,
          item.phosphorus as number
        ),

      magnesium:
        Math.max(
          0,
          item.magnesium as number
        ),

      potassium:
        Math.max(
          0,
          item.potassium as number
        ),

      sodium:
        Math.max(
          0,
          item.sodium as number
        ),

      price:
        Math.max(
          0,
          item.price as number
        ),

      availability:
        Math.max(
          0,
          item.availability as number
        ),

      fillValue:
        isFiniteNumber(
          item.fillValue
        )
          ? Math.max(
              0,
              item.fillValue
            )
          : undefined,
    })
  }

  return feeds
}

function parseCurrentRations(
  value: unknown
): Ration[] {
  if (!Array.isArray(value)) {
    return []
  }

  const validated =
    validateStoredRations(
      value.slice(0, MAX_CURRENT_RATIONS)
    ) ?? []

  const seen = new Set<string>()
  return validated.filter((ration) => {
    if (seen.has(ration.id)) return false
    seen.add(ration.id)
    return true
  }) as Ration[]
}

function calculateRation(
  components:
    RationComponent[],
  feedLibrary:
    FeedIngredient[],
  energyNeeds:
    NutritionNeeds,
  proteinNeeds:
    NutritionNeeds,
  milkProduction: number
) {
  const feedMap =
    new Map(
      feedLibrary.map(
        (feed) => [
          feed.id,
          feed,
        ]
      )
    )

  let totalDryMatter = 0
  let totalUFL = 0
  let totalPDI = 0
  let totalNDFWeight = 0
  let totalCalcium = 0
  let totalPhosphorus = 0
  let costPerDay = 0
  let forageDryMatter = 0

  const warnings:
    string[] = []

  const recommendations:
    string[] = []

  const validComponents:
    RationComponent[] = []

  for (
    const component
    of components
  ) {
    const feed =
      feedMap.get(
        component.ingredientId
      )

    if (!feed) {
      warnings.push(
        `العلف ذو المعرف ${component.ingredientId} غير موجود في مكتبة الأعلاف.`
      )
      continue
    }

    const quantity =
      component.quantity

    if (
      quantity >
      feed.availability
    ) {
      warnings.push(
        `الكمية المطلوبة من ${feed.nameAr || feed.name} هي ${quantity} كغ مادة جافة، والمتوفر ${feed.availability} كغ فقط.`
      )
    }

    validComponents.push(
      component
    )

    totalDryMatter += quantity
    totalUFL +=
      quantity * feed.ufl

    // digestibleProtein بوحدة g PDI/kg DM كما في مكتبة الأعلاف
    totalPDI +=
      quantity *
      feed.digestibleProtein

    totalNDFWeight +=
      quantity *
      (feed.ndf / 100)

    totalCalcium +=
      quantity *
      feed.calcium

    totalPhosphorus +=
      quantity *
      feed.phosphorus

    costPerDay +=
      quantity *
      feed.price

    if (
      feed.type === "forage"
    ) {
      forageDryMatter +=
        quantity
    }
  }

  const totalNDF =
    totalDryMatter > 0
      ? (
          totalNDFWeight /
          totalDryMatter
        ) * 100
      : 0

  const foragePercentage =
    totalDryMatter > 0
      ? (
          forageDryMatter /
          totalDryMatter
        ) * 100
      : 0

  const energyCoverage =
    energyNeeds.total > 0
      ? (
          totalUFL /
          energyNeeds.total
        ) * 100
      : 0

  const proteinCoverage =
    proteinNeeds.total > 0
      ? (
          totalPDI /
          proteinNeeds.total
        ) * 100
      : 0

  if (validComponents.length === 0) {
    warnings.push(
      "لم يتم العثور على مكونات صالحة للعليقة."
    )
  }

  if (totalDryMatter <= 0) {
    warnings.push(
      "إجمالي المادة الجافة يجب أن يكون أكبر من صفر."
    )
  }

  if (
    totalNDF > 0 &&
    totalNDF < 28
  ) {
    warnings.push(
      "نسبة NDF منخفضة، وقد تزيد مخاطر اضطراب الكرش والحموضة."
    )
  }

  if (totalNDF > 42) {
    warnings.push(
      "نسبة NDF مرتفعة وقد تحد من استهلاك المادة الجافة والطاقة."
    )
  }

  if (
    foragePercentage > 0 &&
    foragePercentage < 40
  ) {
    warnings.push(
      "نسبة الأعلاف الخشنة منخفضة. راجع الألياف الفعالة وطول الجزيئات."
    )
  }

  if (
    energyNeeds.total > 0 &&
    energyCoverage < 90
  ) {
    warnings.push(
      `تغطية الطاقة منخفضة وتبلغ تقريباً ${round(energyCoverage)}%.`
    )
  }

  if (
    energyNeeds.total > 0 &&
    energyCoverage > 115
  ) {
    warnings.push(
      `الطاقة تتجاوز الاحتياج وتبلغ تقريباً ${round(energyCoverage)}%.`
    )
  }

  if (
    proteinNeeds.total > 0 &&
    proteinCoverage < 90
  ) {
    warnings.push(
      `تغطية PDI منخفضة وتبلغ تقريباً ${round(proteinCoverage)}%.`
    )
  }

  if (
    proteinNeeds.total > 0 &&
    proteinCoverage > 115
  ) {
    warnings.push(
      `PDI يتجاوز الاحتياج ويبلغ تقريباً ${round(proteinCoverage)}%.`
    )
  }

  if (
    totalCalcium > 0 &&
    totalPhosphorus > 0
  ) {
    const calciumPhosphorusRatio =
      totalCalcium /
      totalPhosphorus

    if (
      calciumPhosphorusRatio <
        1.2 ||
      calciumPhosphorusRatio > 2.5
    ) {
      warnings.push(
        `نسبة الكالسيوم إلى الفوسفور تساوي تقريباً ${round(calciumPhosphorusRatio)} ويجب مراجعتها.`
      )
    }
  }

  if (
    energyNeeds.total === 0
  ) {
    recommendations.push(
      "لم تُرسل احتياجات الطاقة، لذلك لا يمكن تأكيد تغطية UFL."
    )
  }

  if (
    proteinNeeds.total === 0
  ) {
    recommendations.push(
      "لم تُرسل احتياجات البروتين، لذلك لا يمكن تأكيد تغطية PDI."
    )
  }

  recommendations.push(
    "راجع كميات العليقة وتحليل الأعلاف قبل التطبيق الفعلي."
  )

  // احتياج مجهول (صفر) لا يعني توازنًا مؤكدًا
  const energyBalanced =
    energyNeeds.total > 0 &&
    energyCoverage >= 90 &&
    energyCoverage <= 115

  const proteinBalanced =
    proteinNeeds.total > 0 &&
    proteinCoverage >= 90 &&
    proteinCoverage <= 115

  const fiberBalanced =
    totalNDF >= 28 &&
    totalNDF <= 42 &&
    foragePercentage >= 40

  const mineralBalanced =
    totalCalcium > 0 &&
    totalPhosphorus > 0 &&
    totalCalcium / totalPhosphorus >= 1.2 &&
    totalCalcium / totalPhosphorus <= 2.5

  const availabilityBalanced =
    validComponents.every(
      (component) => {
        const feed =
          feedMap.get(
            component.ingredientId
          )

        return (
          feed !== undefined &&
          component.quantity <=
            feed.availability
        )
      }
    )

  const isBalanced =
    validComponents.length > 0 &&
    totalDryMatter > 0 &&
    totalDryMatter <= 60 &&
    energyBalanced &&
    proteinBalanced &&
    fiberBalanced &&
    mineralBalanced &&
    availabilityBalanced

  const costPerLiter =
    milkProduction > 0
      ? costPerDay /
        milkProduction
      : undefined

  return {
    components:
      validComponents,

    totalDryMatter:
      round(totalDryMatter),

    totalUFL:
      round(totalUFL),

    totalPDI:
      round(totalPDI),

    totalNDF:
      round(totalNDF),

    totalCalcium:
      round(totalCalcium),

    totalPhosphorus:
      round(totalPhosphorus),

    costPerDay:
      round(costPerDay),

    costPerLiter:
      costPerLiter === undefined
        ? undefined
        : round(
            costPerLiter,
            3
          ),

    isBalanced,
    warnings,
    recommendations,
  }
}

export async function POST(
  request: Request
) {
  try {
    const rawText = await request.text()
    if (rawText.length > MAX_BODY_BYTES) {
      return Response.json(
        { success: false, error: "حجم الطلب أكبر من الحد المسموح." },
        { status: 413 }
      )
    }

    let rawBody: unknown
    try {
      rawBody = JSON.parse(rawText)
    } catch {
      return Response.json(
        { success: false, error: "بيانات الطلب ليست JSON صالحًا." },
        { status: 400 }
      )
    }

    if (!isRecord(rawBody)) {
      return Response.json(
        {
          success: false,
          error:
            "بيانات الطلب غير صحيحة.",
        },
        {
          status: 400,
        }
      )
    }

    const body =
      rawBody as UpdateRationRequest

    const action =
      cleanText(
        body.action
      ) as RationAction

    const validActions:
      RationAction[] = [
        "create_ration",
        "update_ration",
        "delete_ration",
      ]

    if (
      !validActions.includes(
        action
      )
    ) {
      return Response.json(
        {
          success: false,
          error:
            "نوع العملية غير صحيح.",
        },
        {
          status: 400,
        }
      )
    }

    const currentRations =
      parseCurrentRations(
        body.currentRations
      )

    const rationId =
      cleanText(
        body.rationId
      )

    if (
      action ===
      "delete_ration"
    ) {
      if (!rationId) {
        return Response.json(
          {
            success: false,
            error:
              "معرف العليقة مطلوب للحذف.",
          },
          {
            status: 400,
          }
        )
      }

      const rationExists =
        currentRations.some(
          (ration) =>
            ration.id ===
            rationId
        )

      if (!rationExists) {
        return Response.json(
          {
            success: false,
            error:
              "العليقة المطلوب حذفها غير موجودة.",
          },
          {
            status: 404,
          }
        )
      }

      const updatedRations =
        currentRations.filter(
          (ration) =>
            ration.id !==
            rationId
        )

      return Response.json({
        success: true,
        action,
        message:
          "تم تجهيز حذف العليقة بنجاح.",
        deletedRationId:
          rationId,
        rations:
          updatedRations,
      })
    }

    const name =
      cleanText(body.name)

    const targetGroup =
      cleanText(
        body.targetGroup
      )

    if (!name) {
      return Response.json(
        {
          success: false,
          error:
            "اسم العليقة مطلوب.",
        },
        {
          status: 400,
        }
      )
    }

    if (!targetGroup) {
      return Response.json(
        {
          success: false,
          error:
            "البقرة أو المجموعة المستهدفة مطلوبة.",
        },
        {
          status: 400,
        }
      )
    }

    const components =
      parseComponents(
        body.components
      )

    if (
      components.length === 0
    ) {
      return Response.json(
        {
          success: false,
          error:
            "يجب إضافة مكون واحد صالح على الأقل.",
        },
        {
          status: 400,
        }
      )
    }

    const feedLibrary =
      parseFeedLibrary(
        body.feedLibrary
      )

    if (
      feedLibrary.length === 0
    ) {
      return Response.json(
        {
          success: false,
          error:
            "مكتبة الأعلاف فارغة أو غير صحيحة.",
        },
        {
          status: 400,
        }
      )
    }

    const missingIngredientIds =
      components
        .filter(
          (component) =>
            !feedLibrary.some(
              (feed) =>
                feed.id ===
                component.ingredientId
            )
        )
        .map(
          (component) =>
            component.ingredientId
        )

    if (
      missingIngredientIds.length >
      0
    ) {
      return Response.json(
        {
          success: false,
          error:
            "بعض مكونات العليقة غير موجودة في مكتبة الأعلاف.",
          missingIngredientIds,
        },
        {
          status: 400,
        }
      )
    }

    if (
      action ===
        "update_ration" &&
      !rationId
    ) {
      return Response.json(
        {
          success: false,
          error:
            "معرف العليقة مطلوب للتعديل.",
        },
        {
          status: 400,
        }
      )
    }

    const existingRation =
      action ===
      "update_ration"
        ? currentRations.find(
            (ration) =>
              ration.id ===
              rationId
          )
        : undefined

    if (
      action ===
        "update_ration" &&
      !existingRation
    ) {
      return Response.json(
        {
          success: false,
          error:
            "العليقة المطلوب تعديلها غير موجودة.",
        },
        {
          status: 404,
        }
      )
    }

    const energyNeeds =
      parseNeeds(
        body.energyNeeds
      )

    const proteinNeeds =
      parseNeeds(
        body.proteinNeeds
      )

    const milkProduction =
      isFiniteNumber(
        body.milkProduction
      )
        ? Math.min(
            200,
            Math.max(
              0,
              body.milkProduction
            )
          )
        : 0

    const calculated =
      calculateRation(
        components,
        feedLibrary,
        energyNeeds,
        proteinNeeds,
        milkProduction
      )

    const aiWarnings =
      cleanStringArray(
        body.warnings
      )

    const aiRecommendations =
      cleanStringArray(
        body.recommendations
      )

    const now =
      new Date().toISOString()

    const headCount =
      isFiniteNumber(
        body.headCount
      )
        ? Math.min(
            100_000,
            Math.max(
              1,
              Math.floor(
                body.headCount
              )
            )
          )
        : existingRation
            ?.headCount

    const ration: Ration = {
      id:
        existingRation?.id ??
        crypto.randomUUID(),

      name,
      targetGroup,

      components:
        calculated.components,

      headCount,

      totalDryMatter:
        calculated.totalDryMatter,

      totalUFL:
        calculated.totalUFL,

      totalPDI:
        calculated.totalPDI,

      totalNDF:
        calculated.totalNDF,

      totalCalcium:
        calculated.totalCalcium,

      totalPhosphorus:
        calculated.totalPhosphorus,

      energyNeeds,
      proteinNeeds,

      isBalanced:
        calculated.isBalanced,

      warnings:
        Array.from(
          new Set([
            ...calculated.warnings,
            ...aiWarnings,
          ])
        ),

      recommendations:
        Array.from(
          new Set([
            ...calculated.recommendations,
            ...aiRecommendations,
          ])
        ),

      costPerDay:
        calculated.costPerDay,

      costPerLiter:
        calculated.costPerLiter,

      createdAt:
        existingRation
          ?.createdAt ??
        now,

      updatedAt: now,
    }

    const updatedRations =
      action ===
      "update_ration"
        ? currentRations.map(
            (existing) =>
              existing.id ===
              ration.id
                ? ration
                : existing
          )
        : [
            ...currentRations,
            ration,
          ]

    return Response.json({
      success: true,
      action,
      message:
        action ===
        "create_ration"
          ? "تم تجهيز العليقة الجديدة بنجاح."
          : "تم تجهيز تعديل العليقة بنجاح.",
      ration,
      rations:
        updatedRations,
      requiresConfirmation: true,
    })
  } catch (error) {
    console.error(
      "Ration update error:",
      error
    )

    return Response.json(
      {
        success: false,
        error:
          "حدث خطأ أثناء معالجة العليقة.",
      },
      {
        status: 500,
      }
    )
  }
}
