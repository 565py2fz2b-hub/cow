import type { Cow } from "@/types"

/**
 * متوسطات TB/TP للقطيع موزونة بالحليب.
 *
 * الجافات تُسجَّل TB/TP=0 صراحة عند الاستيراد؛ إدخالها
 * في متوسط بسيط يخفّض دهن/بروتين الحوض زورًا. القاعدة:
 * لا يدخل إلا حليب >0 وTB/TP >0، والوزن كغ الحليب.
 * (قيم الحوض bulk في planned-actual مُدخلة من الخزان
 * مباشرة ولا تمر هنا.)
 */
export function calculateHerdMilkAverages(cows: Cow[]): {
  milkKg: number
  fatPercent: number | null
  proteinPercent: number | null
  fatToProteinRatio: number | null
  eligibleCowCount: number
} {
  let milkKg = 0
  let fatKg = 0
  let proteinKg = 0
  let eligibleCowCount = 0
  for (const cow of cows) {
    const milk = cow.dailyMilkProduction
    const fat = cow.milkFat
    const protein = cow.milkProtein
    if (
      Number.isFinite(milk) &&
      milk > 0 &&
      Number.isFinite(fat) &&
      fat > 0 &&
      Number.isFinite(protein) &&
      protein > 0
    ) {
      milkKg += milk
      fatKg += (milk * fat) / 100
      proteinKg += (milk * protein) / 100
      eligibleCowCount += 1
    }
  }
  const fatPercent = milkKg > 0 ? (fatKg / milkKg) * 100 : null
  const proteinPercent = milkKg > 0 ? (proteinKg / milkKg) * 100 : null
  return {
    milkKg,
    fatPercent,
    proteinPercent,
    fatToProteinRatio:
      fatPercent !== null && proteinPercent !== null && proteinPercent > 0
        ? fatPercent / proteinPercent
        : null,
    eligibleCowCount,
  }
}
