import type {
  Calf,
  Cow,
  FeedIngredient,
  HealthRecord,
  ProductionGroup,
  Ration,
} from "@/types"

// ==========================================
// التحقق من شكل البيانات المحفوظة في localStorage
// المفاتيح نفسها لا تتغير أبدًا (cows, feedLibrary, ...)،
// لكن أي قيمة JSON صحيحة الشكل الخاطئ (مثل "{}" بدل مصفوفة)
// كانت تُسقط التطبيق عند كل إعادة تحميل. هنا نُبقي العناصر
// السليمة فقط ونُسقط التالفة بدل الانهيار.
// ==========================================

type RecordLike = Record<string, unknown>

function isRecord(value: unknown): value is RecordLike {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function hasStrings(record: RecordLike, fields: string[]): boolean {
  return fields.every((field) => typeof record[field] === "string")
}

function hasFiniteNumbers(record: RecordLike, fields: string[]): boolean {
  return fields.every(
    (field) =>
      typeof record[field] === "number" && Number.isFinite(record[field])
  )
}

function optionalFieldsValid(
  record: RecordLike,
  strings: string[],
  numbers: string[],
  booleans: string[] = []
): boolean {
  return (
    strings.every(
      (field) => record[field] === undefined || typeof record[field] === "string"
    ) &&
    numbers.every(
      (field) =>
        record[field] === undefined ||
        (typeof record[field] === "number" && Number.isFinite(record[field]))
    ) &&
    booleans.every(
      (field) =>
        record[field] === undefined || typeof record[field] === "boolean"
    )
  )
}

function isOneOf(value: unknown, allowed: readonly string[]): boolean {
  return typeof value === "string" && allowed.includes(value)
}

function filterValid<T>(
  raw: unknown,
  isValid: (value: unknown) => value is T
): T[] | null {
  if (!Array.isArray(raw)) return null
  return raw.filter(isValid)
}

function isCow(value: unknown): value is Cow {
  if (!isRecord(value)) return false
  return (
    hasStrings(value, ["id", "name", "earTag", "breed", "birthDate"]) &&
    hasFiniteNumbers(value, [
      "weight",
      "lactationNumber",
      "daysInMilk",
      "dailyMilkProduction",
      "milkFat",
      "milkProtein",
      "bodyConditionScore",
    ]) &&
    isOneOf(value.pregnancyStatus, ["open", "pregnant", "dry"]) &&
    (value.animalCategory === undefined ||
      isOneOf(value.animalCategory, ["heifer", "lactatingCow", "dryCow"])) &&
    (value.dryPhaseOverride === undefined ||
      isOneOf(value.dryPhaseOverride, ["far-off", "close-up"])) &&
    (value.healthStatus === undefined ||
      isOneOf(value.healthStatus, ["healthy", "sick", "treatment"])) &&
    (value.housingSystem === undefined ||
      isOneOf(value.housingSystem, ["A1", "A2", "A3"])) &&
    optionalFieldsValid(
      value,
      ["calvingDate", "lastCalvingDate", "inseminationDate", "notes", "groupId"],
      [
        "daysPregnant",
        "geneticIndex",
        "targetDailyGain",
        "calvingBodyConditionScore",
        "potential305MilkKg",
        "dailyWeightChangeKg",
        "minTemperatureC",
      ],
      ["isHeifer"]
    )
  )
}

// الحقول الغذائية الاختيارية التي لا معنى لقيمة سالبة فيها:
// وجودها برقم سالب/غير منتهٍ = بيانات تالفة تُسقط العنصر،
// وغيابها = غير معروف (يبقى مقبولًا، بيانات قديمة).
const NON_NEGATIVE_OPTIONAL_FEED_FIELDS = [
  "pdin",
  "calciumAbsorbable",
  "phosphorusAbsorbable",
  "chloride",
  "sulfur",
]

function isFeedIngredient(value: unknown): value is FeedIngredient {
  if (!isRecord(value)) return false
  return (
    hasStrings(value, ["id", "name"]) &&
    isOneOf(value.type, ["forage", "concentrate", "mineral", "supplement"]) &&
    (value.forageForm === undefined ||
      isOneOf(value.forageForm, ["long", "chopped", "ground"])) &&
    // dryMatter: عند القراءة يُقبل أي رقم منتهٍ، حتى خارج 10–99،
    // حتى لا تضيع بيانات قديمة محفوظة قبل فرض المدى عند الترقية.
    // المدى 10–99 يُفرض عند الحفظ في الواجهة (validateMsPct)، فأي
    // تعديل جديد لعلف قديم خارج المدى يجب أن يصحّح القيمة أولًا،
    // وعرض السعر الخام يحمي نفسه من القيمة القديمة بدل الانهيار.
    hasFiniteNumbers(value, [
      "dryMatter",
      "crudeProtein",
      "digestibleProtein",
      "ufl",
      "ufv",
      "ndf",
      "adf",
      "calcium",
      "phosphorus",
      "magnesium",
      "potassium",
      "sodium",
      "price",
      "availability",
    ]) &&
    NON_NEGATIVE_OPTIONAL_FEED_FIELDS.every(
      (field) =>
        value[field] === undefined ||
        (typeof value[field] === "number" &&
          Number.isFinite(value[field]) &&
          (value[field] as number) >= 0)
    ) &&
    optionalFieldsValid(
      value,
      [
        "nameAr",
        "nameFr",
        "source",
        "description",
        "notes",
        "analysisDate",
        "labName",
        "lotCode",
        "baseFeedId",
      ],
      ["fillValue", "substitutionRate", "pdin", "calciumAbsorbable", "phosphorusAbsorbable", "chloride", "sulfur", "starch", "sugars", "etherExtract", "starchRumenDegradability"],
      ["labAnalysis", "isCustomLabLot"]
    )
  )
}

function isNeedsBlock(value: unknown): boolean {
  return (
    isRecord(value) &&
    hasFiniteNumbers(value, [
      "maintenance",
      "production",
      "pregnancy",
      "growth",
      "total",
    ])
  )
}

function isRation(value: unknown): value is Ration {
  if (!isRecord(value)) return false
  const componentsValid =
    Array.isArray(value.components) &&
    value.components.every(
      (component) =>
        isRecord(component) &&
        typeof component.ingredientId === "string" &&
        typeof component.quantity === "number" &&
        Number.isFinite(component.quantity)
    )
  const stringArray = (field: unknown) =>
    Array.isArray(field) && field.every((item) => typeof item === "string")

  return (
    hasStrings(value, ["id", "name", "targetGroup", "createdAt", "updatedAt"]) &&
    componentsValid &&
    hasFiniteNumbers(value, [
      "totalDryMatter",
      "totalUFL",
      "totalPDI",
      "totalNDF",
      "totalCalcium",
      "totalPhosphorus",
      "costPerDay",
    ]) &&
    isNeedsBlock(value.energyNeeds) &&
    isNeedsBlock(value.proteinNeeds) &&
    typeof value.isBalanced === "boolean" &&
    stringArray(value.warnings) &&
    stringArray(value.recommendations) &&
    optionalFieldsValid(value, [], ["headCount", "costPerLiter"])
  )
}

function isHealthRecord(value: unknown): value is HealthRecord {
  if (!isRecord(value)) return false
  return (
    hasStrings(value, ["id", "cowId", "date", "description"]) &&
    isOneOf(value.type, [
      "vaccination",
      "treatment",
      "checkup",
      "calving",
      "insemination",
      "other",
    ]) &&
    optionalFieldsValid(
      value,
      ["veterinarian", "followUpDate", "notes"],
      ["cost"]
    )
  )
}

function isCalf(value: unknown): value is Calf {
  if (!isRecord(value)) return false
  const weightHistoryValid =
    value.weightHistory === undefined ||
    (Array.isArray(value.weightHistory) &&
      value.weightHistory.every(
        (entry) =>
          isRecord(entry) &&
          typeof entry.date === "string" &&
          typeof entry.weight === "number" &&
          Number.isFinite(entry.weight)
      ))

  return (
    hasStrings(value, ["id", "name", "breed", "birthDate", "createdAt", "updatedAt"]) &&
    isOneOf(value.sex, ["male", "female"]) &&
    hasFiniteNumbers(value, [
      "birthWeight",
      "currentWeight",
      "targetWeight",
      "targetDailyGain",
    ]) &&
    isOneOf(value.healthStatus, ["healthy", "sick", "quarantine", "critical"]) &&
    isOneOf(value.nutritionStandard, ["INRA2018", "NRC2001"]) &&
    weightHistoryValid &&
    optionalFieldsValid(value, ["notes"], [])
  )
}

function isProductionGroup(value: unknown): value is ProductionGroup {
  if (!isRecord(value)) return false
  return (
    hasStrings(value, ["id", "name", "color", "createdAt"]) &&
    hasFiniteNumbers(value, ["minMilkProduction", "maxMilkProduction"]) &&
    optionalFieldsValid(value, ["description"], [], ["isDryGroup"])
  )
}

// ترحيل بيانات قديمة حُفظت قبل كتابة updatedAt (عجول أُنشئت من
// إدارة العجول، وعلائق قديمة): نملأ updatedAt من createdAt بدل
// إسقاط السجل كاملًا وفقدان بيانات المستخدم عند إعادة التحميل
// أو استعادة نسخة احتياطية.
function migrateMissingUpdatedAt(raw: unknown): unknown {
  if (!Array.isArray(raw)) return raw
  return raw.map((entry) => {
    if (!isRecord(entry)) return entry
    if (typeof entry.updatedAt === "string") return entry
    const fallback =
      typeof entry.createdAt === "string"
        ? entry.createdAt
        : typeof entry.birthDate === "string"
          ? entry.birthDate
          : undefined
    return fallback ? { ...entry, updatedAt: fallback } : entry
  })
}

export const validateStoredCows = (raw: unknown) => filterValid(raw, isCow)
export const validateStoredFeedLibrary = (raw: unknown) =>
  filterValid(raw, isFeedIngredient)
export const validateStoredRations = (raw: unknown) =>
  filterValid(migrateMissingUpdatedAt(raw), isRation)
export const validateStoredHealthRecords = (raw: unknown) =>
  filterValid(raw, isHealthRecord)
export const validateStoredCalves = (raw: unknown) =>
  filterValid(migrateMissingUpdatedAt(raw), isCalf)
export const validateStoredProductionGroups = (raw: unknown) =>
  filterValid(raw, isProductionGroup)
