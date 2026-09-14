import { INRA_STANDARDS, BREED_FACTORS } from "@/data/nutrition"
import type { Cow } from "@/types"
export { optimizeRationAI } from "./single-cow-ration-optimizer"
export { analyzeNutritionalGaps } from "./nutritional-gaps"

// ==========================================
// تحديد مرحلة الحلابة
// Determine Lactation Stage
// ==========================================

export function getLactationStage(cow: Cow): keyof typeof INRA_STANDARDS.LACTATION_STAGES {
  if (cow.pregnancyStatus === "dry") return "DRY"
  
  const dim = cow.daysInMilk
  
  if (dim <= 100) return "EARLY"
  if (dim <= 200) return "MID"
  return "LATE"
}

// ==========================================
// حساب الاحتياجات الدقيقة حسب المرحلة
// Calculate Precise Needs by Stage
// ==========================================

export function calculatePreciseNeeds(cow: Cow) {
  const stage = getLactationStage(cow)
  const breedFactor = BREED_FACTORS[cow.breed as keyof typeof BREED_FACTORS] || BREED_FACTORS.Holstein
  
  // احتياجات الطاقة
  let energyMaintenance = INRA_STANDARDS.ENERGY_MAINTENANCE.BASE + 
    (INRA_STANDARDS.ENERGY_MAINTENANCE.WEIGHT_FACTOR * cow.weight)
  
  // تصحيح حسب حالة الجسم
  const bcsCorrection = 1 + (cow.bodyConditionScore - 3.0) * 0.05
  energyMaintenance *= bcsCorrection
  
  // احتياجات الإنتاج مع تصحيح الدهن
  let energyProduction = 0
  if (cow.dailyMilkProduction > 0) {
    const fatCorrection = Math.max(0, cow.milkFat - 4.0) * INRA_STANDARDS.ENERGY_PRODUCTION.FAT_CORRECTION
    energyProduction = cow.dailyMilkProduction * INRA_STANDARDS.ENERGY_PRODUCTION.PER_KG_MILK * (1 + fatCorrection)
  }
  
  // احتياجات الحمل
  let energyPregnancy = 0
  if (cow.pregnancyStatus === "pregnant" && cow.daysPregnant && cow.daysPregnant > 190) {
    energyPregnancy = INRA_STANDARDS.ENERGY_PREGNANCY.LAST_2_MONTHS
  }
  
  // احتياجات النمو للعجلات
  let energyGrowth = 0
  if (cow.isHeifer && cow.targetDailyGain) {
    energyGrowth = INRA_STANDARDS.ENERGY_GROWTH.PER_KG_GAIN * cow.targetDailyGain
  }
  
  const totalEnergy = energyMaintenance + energyProduction + energyPregnancy + energyGrowth
  
  // احتياجات البروتين
  const proteinMaintenance = INRA_STANDARDS.PROTEIN_MAINTENANCE.FACTOR * 
    Math.pow(cow.weight, INRA_STANDARDS.PROTEIN_MAINTENANCE.EXPONENT)
  
  const proteinProduction = cow.dailyMilkProduction * INRA_STANDARDS.PROTEIN_PRODUCTION.PER_KG_MILK
  
  let proteinPregnancy = 0
  if (cow.pregnancyStatus === "pregnant" && cow.daysPregnant && cow.daysPregnant > 190) {
    proteinPregnancy = INRA_STANDARDS.PROTEIN_PREGNANCY.LAST_2_MONTHS
  }
  
  let proteinGrowth = 0
  if (cow.isHeifer && cow.targetDailyGain) {
    proteinGrowth = INRA_STANDARDS.PROTEIN_GROWTH.PER_KG_GAIN * cow.targetDailyGain
  }
  
  const totalProtein = proteinMaintenance + proteinProduction + proteinPregnancy + proteinGrowth
  
  // سعة الاستهلاك
  let intakeCapacity
  if (cow.isHeifer) {
    intakeCapacity = cow.weight * INRA_STANDARDS.INTAKE_CAPACITY.HEIFER_FACTOR
  } else {
    const std = INRA_STANDARDS.INTAKE_CAPACITY
    const bcsCorrection = (cow.bodyConditionScore - 3) * std.BCS_FACTOR
    const earlyLactationPenalty = Math.max(0, 60 - cow.daysInMilk) * std.DIM_PENALTY
    const rawDMI =
      cow.weight * std.BODY_WEIGHT_FACTOR +
      cow.dailyMilkProduction * std.MILK_FACTOR +
      bcsCorrection
    intakeCapacity = Math.min(std.MAX_DMI, Math.max(std.MIN_DMI, rawDMI * (1 - earlyLactationPenalty)))
  }
  // احتياجات المعادن
  let calcium, phosphorus, magnesium
  
  if (cow.isHeifer) {
    calcium = INRA_STANDARDS.MINERALS.CALCIUM.GROWTH * cow.weight
    phosphorus = INRA_STANDARDS.MINERALS.PHOSPHORUS.GROWTH * cow.weight
    magnesium = INRA_STANDARDS.MINERALS.MAGNESIUM.GROWTH * cow.weight
  } else {
    calcium = (INRA_STANDARDS.MINERALS.CALCIUM.MAINTENANCE * cow.weight) +
      (INRA_STANDARDS.MINERALS.CALCIUM.PRODUCTION * cow.dailyMilkProduction)
    
    phosphorus = (INRA_STANDARDS.MINERALS.PHOSPHORUS.MAINTENANCE * cow.weight) +
      (INRA_STANDARDS.MINERALS.PHOSPHORUS.PRODUCTION * cow.dailyMilkProduction)
    
    magnesium = INRA_STANDARDS.MINERALS.MAGNESIUM.MIN +
      (INRA_STANDARDS.MINERALS.MAGNESIUM.PRODUCTION * cow.dailyMilkProduction)
  }
  
  return {
    stage,
    energy: {
      maintenance: energyMaintenance,
      production: energyProduction,
      pregnancy: energyPregnancy,
      growth: energyGrowth,
      total: totalEnergy,
    },
    protein: {
      maintenance: proteinMaintenance,
      production: proteinProduction,
      pregnancy: proteinPregnancy,
      growth: proteinGrowth,
      total: totalProtein,
    },
    minerals: {
      calcium,
      phosphorus,
      magnesium,
    },
    intakeCapacity,
    recommendations: generateStageRecommendations(cow, stage),
  }
}

// ==========================================
// توليد توصيات حسب المرحلة
// Generate Stage-specific Recommendations
// ==========================================

function generateStageRecommendations(cow: Cow, stage: string): string[] {
  const recommendations: string[] = []
  
  switch (stage) {
    case "EARLY":
      recommendations.push("🔴 بداية الحلابة: احتياجات طاقة عالية جداً")
      recommendations.push("• زيادة المركزات تدريجياً (0.5 كغ كل 3 أيام)")
      recommendations.push("• مراقبة حالة الجسم (هدف: عدم فقدان أكثر من 0.5 نقطة)")
      recommendations.push("• إضافة دهون محمية إذا لزم الأمر")
      recommendations.push("• مراقبة الكيتوز (فحص البول أسبوعياً)")
      break
      
    case "MID":
      recommendations.push("🟢 منتصف الحلابة: مرحلة مستقرة")
      recommendations.push("• الحفاظ على توازن الطاقة والبروتين")
      recommendations.push("• استعادة حالة الجسم تدريجياً")
      recommendations.push("• التركيز على جودة الأعلاف الخشنة")
      break
      
    case "LATE":
      recommendations.push("🟡 نهاية الحلابة: تحضير للجفاف")
      recommendations.push("• تقليل المركزات تدريجياً")
      recommendations.push("• الوصول لحالة جسم 3-3.5")
      recommendations.push("• الاستعداد للجفاف عند 7 لتر/يوم")
      break
      
    case "DRY":
      recommendations.push("🔵 فترة الجفاف: تحضير للولادة")
      recommendations.push("• حالة جسم مثالية: 3.5")
      recommendations.push("• ابدأ ration de transition قبل 3 أسابيع من الولادة")
      recommendations.push("• إضافة أنيونات في آخر أسبوعين (وقاية من حمى الحليب)")
      recommendations.push("• مراقبة الكالسيوم والمغنيسيوم")
      break
  }
  
  // توصيات حسب حالة الجسم
  if (cow.bodyConditionScore < INRA_STANDARDS.BODY_CONDITION.MIN_ACCEPTABLE) {
    recommendations.push("⚠️ حالة جسم منخفضة جداً: زيادة الطاقة فوراً")
  } else if (cow.bodyConditionScore > INRA_STANDARDS.BODY_CONDITION.MAX_ACCEPTABLE) {
    recommendations.push("⚠️ حالة جسم عالية جداً: تقليل الطاقة")
  }
  
  // توصيات حسب الحمل
  if (cow.pregnancyStatus === "pregnant" && cow.daysPregnant) {
    if (cow.daysPregnant > 250) {
      recommendations.push("🤰 حامل متقدم: ابدأ التحضير للولادة")
    }
  }
  
  return recommendations
}
