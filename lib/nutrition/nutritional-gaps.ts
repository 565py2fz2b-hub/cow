import type { Cow, FeedIngredient, RationComponent } from "@/types"

import { calculatePreciseNeeds } from "./production"
import { getSafeNonNegativeNumber } from "./numeric"

// ==========================================
// تحليل الفجوات الغذائية
// Analyze Nutritional Gaps
// ==========================================

export function analyzeNutritionalGaps(
  cow: Cow,
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
) {
  const needs = calculatePreciseNeeds(cow)
  
  // حساب ما توفره العليقة الحالية
  let providedEnergy = 0
  let providedProtein = 0
  let providedCalcium = 0
  let providedPhosphorus = 0
  let providedMagnesium = 0
  let totalDM = 0
  
  const safeComponents = Array.isArray(components) ? components.filter(Boolean) : []
  const safeFeedLibrary = Array.isArray(feedLibrary) ? feedLibrary.filter(Boolean) : []

  safeComponents.forEach(comp => {
    const ingredient = safeFeedLibrary.find(f => f.id === comp.ingredientId)
    if (!ingredient) return

    // كمية/قيم سالبة أو NaN/Infinity لا يجب أن تلوّث المجاميع أو النسب
    const quantity = getSafeNonNegativeNumber(comp.quantity)
    providedEnergy += getSafeNonNegativeNumber(ingredient.ufl) * quantity
    providedProtein += getSafeNonNegativeNumber(ingredient.digestibleProtein) * quantity
    providedCalcium += getSafeNonNegativeNumber(ingredient.calcium) * quantity
    providedPhosphorus += getSafeNonNegativeNumber(ingredient.phosphorus) * quantity
    providedMagnesium += getSafeNonNegativeNumber(ingredient.magnesium) * quantity
    totalDM += quantity
  })

  // نسبة مئوية آمنة عند احتياج صفري (قسمة على صفر)
  const percentGap = (needed: number, provided: number) =>
    needed > 0 ? ((needed - provided) / needed) * 100 : 0
  
  // حساب الفجوات
  const gaps = {
    energy: {
      needed: needs.energy.total,
      provided: providedEnergy,
      gap: needs.energy.total - providedEnergy,
      percentGap: percentGap(needs.energy.total, providedEnergy),
    },
    protein: {
      needed: needs.protein.total,
      provided: providedProtein,
      gap: needs.protein.total - providedProtein,
      percentGap: percentGap(needs.protein.total, providedProtein),
    },
    calcium: {
      needed: needs.minerals.calcium,
      provided: providedCalcium,
      gap: needs.minerals.calcium - providedCalcium,
      percentGap: percentGap(needs.minerals.calcium, providedCalcium),
    },
    phosphorus: {
      needed: needs.minerals.phosphorus,
      provided: providedPhosphorus,
      gap: needs.minerals.phosphorus - providedPhosphorus,
      percentGap: percentGap(needs.minerals.phosphorus, providedPhosphorus),
    },
    magnesium: {
      needed: needs.minerals.magnesium,
      provided: providedMagnesium,
      gap: needs.minerals.magnesium - providedMagnesium,
      percentGap: percentGap(needs.minerals.magnesium, providedMagnesium),
    },
    dryMatter: {
      capacity: needs.intakeCapacity,
      provided: totalDM,
      gap: needs.intakeCapacity - totalDM,
      percentUsed: needs.intakeCapacity > 0 ? (totalDM / needs.intakeCapacity) * 100 : 0,
    },
  }
  
  // توليد توصيات لسد الفجوات
  const recommendations: string[] = []
  
  if (gaps.energy.percentGap > 5) {
    recommendations.push(
      `⚠️ نقص طاقة ${Math.abs(gaps.energy.percentGap).toFixed(1)}%: أضف ${Math.abs(gaps.energy.gap).toFixed(1)} UFL`
    )
    recommendations.push("   → أضف ذرة أو شعير أو دهون محمية")
  } else if (gaps.energy.percentGap < -10) {
    recommendations.push(
      `⚠️ فائض طاقة ${Math.abs(gaps.energy.percentGap).toFixed(1)}%: قلل المركزات`
    )
  }
  
  if (gaps.protein.percentGap > 5) {
    recommendations.push(
      `⚠️ نقص بروتين ${Math.abs(gaps.protein.percentGap).toFixed(1)}%: أضف ${Math.abs(gaps.protein.gap).toFixed(0)} g PDI`
    )
    recommendations.push("   → أضف كسبة صويا أو برسيم")
  } else if (gaps.protein.percentGap < -15) {
    recommendations.push(
      `⚠️ فائض بروتين ${Math.abs(gaps.protein.percentGap).toFixed(1)}%: تكلفة عالية`
    )
  }
  
  if (gaps.calcium.percentGap > 10) {
    recommendations.push(
      `⚠️ نقص كالسيوم: أضف ${Math.abs(gaps.calcium.gap).toFixed(1)} g`
    )
    recommendations.push("   → أضف كربونات كالسيوم أو برسيم")
  }
  
  if (gaps.phosphorus.percentGap > 10) {
    recommendations.push(
      `⚠️ نقص فوسفور: أضف ${Math.abs(gaps.phosphorus.gap).toFixed(1)} g`
    )
    recommendations.push("   → أضف فوسفات ثنائي كالسيوم")
  }
  
  if (gaps.magnesium.percentGap > 10) {
    recommendations.push(
      `⚠️ نقص مغنيسيوم: أضف ${Math.abs(gaps.magnesium.gap).toFixed(1)} g`
    )
    recommendations.push("   → أضف أكسيد مغنيسيوم (وقاية من تكزز)")
  }
  
  if (gaps.dryMatter.percentUsed < 85) {
    recommendations.push(
      `⚠️ سعة استهلاك غير مستغلة (${gaps.dryMatter.percentUsed.toFixed(0)}%)`
    )
    recommendations.push("   → زد الكميات لتحسين الإنتاج")
  } else if (gaps.dryMatter.percentUsed > 110) {
    recommendations.push(
      `⚠️ العليقة حجمها كبير (${gaps.dryMatter.percentUsed.toFixed(0)}%)`
    )
    recommendations.push("   → قلل الأعلاف الخشنة أو زد التركيز الطاقي")
  }
  
  return { gaps, recommendations }
}
