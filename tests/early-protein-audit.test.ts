import assert from "node:assert/strict"
import { test } from "node:test"
import { optimizeRation } from "@/lib/nutrition/ration-optimizer"
import { validateRation } from "@/lib/nutrition/ration-validation"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import type { Cow, FeedIngredient } from "@/types"

// عجز بروتين البكيرة/الجيرسي المبكرة فرديًا: رغد 2006
// (بكيرة DIM45، بروتين −27.5%)، حلا 2008 (جيرسي DIM65
// A3، طاقة −11.2% وبروتين −27.3%)، شهد 1016 (بكيرة
// DIM45، بروتين −20%). التشخيص: عقوبة Mg بالاحتياج
// الخام أبعدت الصويا، وحارس جدوى المادة الجافة سقط عن
// كل المرشحين فرجع الملء لأرخص طاقة، ومرحلة استبدال
// خشن←مركّز حُجبت لأن المادة الجافة بدأت فوق السعة.
const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]

const base: Cow = {
  id: "x",
  name: "X",
  earTag: "0",
  breed: "Holstein",
  birthDate: "2021-01-01",
  weight: 650,
  lactationNumber: 3,
  daysInMilk: 100,
  dailyMilkProduction: 30,
  milkFat: 4,
  milkProtein: 3.3,
  bodyConditionScore: 3,
  pregnancyStatus: "open",
  daysPregnant: 0,
  housingSystem: "A2",
  animalCategory: "lactatingCow",
}

const raghad: Cow = {
  ...base,
  id: "2006",
  name: "Raghad",
  earTag: "2006",
  birthDate: "2024-10-15",
  weight: 545,
  bodyConditionScore: 3,
  calvingBodyConditionScore: 3.25,
  lactationNumber: 1,
  daysInMilk: 45,
  dailyMilkProduction: 27,
  milkFat: 3.8,
  milkProtein: 3.1,
  potential305MilkKg: 8200,
}

const hala: Cow = {
  ...base,
  id: "2008",
  name: "Hala",
  earTag: "2008",
  breed: "Jersey",
  birthDate: "2022-07-10",
  weight: 435,
  bodyConditionScore: 3,
  calvingBodyConditionScore: 3.25,
  housingSystem: "A3",
  lactationNumber: 2,
  daysInMilk: 65,
  dailyMilkProduction: 23,
  milkFat: 5.2,
  milkProtein: 3.8,
  potential305MilkKg: 6400,
  dailyWeightChangeKg: 0,
}

const shahad: Cow = {
  ...base,
  id: "1016",
  name: "Shahad",
  earTag: "1016",
  birthDate: "2024-10-05",
  weight: 540,
  bodyConditionScore: 3,
  calvingBodyConditionScore: 3.25,
  lactationNumber: 1,
  daysInMilk: 45,
  dailyMilkProduction: 26,
  milkFat: 3.8,
  milkProtein: 3.1,
  potential305MilkKg: 8000,
}

const qtyOf = (
  components: ReturnType<typeof optimizeRation>,
  namePart: string
) =>
  components
    .filter((component) =>
      library
        .find((feed) => feed.id === component.ingredientId)
        ?.name.includes(namePart)
    )
    .reduce((sum, component) => sum + component.quantity, 0)

for (const cow of [raghad, hala, shahad]) {
  test(`${cow.name}: تكثيف بروتيني فردي ضمن حدود الألياف`, () => {
    const ration = optimizeRation([cow], library)
    const validation = validateRation([cow], ration, library)

    // كان البروتين −20..−27% بصويا شبه غائبة
    assert.ok(
      qtyOf(ration, "صويا") > 1,
      `soy ${qtyOf(ration, "صويا")}`
    )
    assert.ok(
      validation.proteinBalance > -5 &&
        validation.proteinBalance < 15,
      `protein ${validation.proteinBalance}`
    )
    assert.ok(
      validation.energyBalance > -5,
      `energy ${validation.energyBalance}`
    )
    // حدود صحية محترمة لا تكثيف أعمى
    assert.ok(validation.foragePercent >= 45)
    assert.ok(validation.forageNdfPercent >= 19)
    assert.ok(validation.totalNDF >= 32)
    assert.ok((validation.starchPercent ?? 0) <= 28.1)
    assert.ok(
      (validation.rumenDegradableStarchPercent ?? 0) <= 20.1
    )
    assert.ok(validation.magnesiumPercent <= 0.5)
    assert.equal(validation.isBalanced, true)
  })
}

test("عجز بروتين متبقٍّ يُصرَّح بالغرام/رأس مع توصية تكملة", () => {
  // عليقة خشن فقط لبقرة عالية الاحتياج: عجز فيزيائي
  // لا يستطيع المحسّن/المربي سدّه ضمن الحدود
  const forageOnly = [
    { ingredientId: "f2_lab", quantity: 12 },
  ]
  const validation = validateRation([raghad], forageOnly, library)
  assert.ok(validation.proteinBalance < -5)
  assert.ok(
    validation.warnings.some(
      (warning) =>
        warning.includes("نقص في البروتين") &&
        warning.includes("عجز متبقٍّ") &&
        warning.includes("g PDI/رأس/يوم")
    )
  )
  assert.ok(
    validation.recommendations.some((recommendation) =>
      recommendation.includes("تكملة بروتينية فردية")
    )
  )
})
