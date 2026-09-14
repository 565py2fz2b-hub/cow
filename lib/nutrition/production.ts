import type { Cow } from "@/types"

import { INRA_STANDARDS, BREED_FACTORS } from "@/data/nutrition"

import { getSafeNumber, getSafeNonNegativeNumber, clampNumber } from "./numeric"
import { isLactatingCowAnimal } from "./animal-classification"
import { getSafeBodyConditionScore } from "./cow-needs"

// ==========================================
// كفاءة التغذية
// ==========================================

export function calculateFeedEfficiency(
  milkProduction: number,
  dryMatterIntake: number
): number {
  const safeMilkProduction =
    getSafeNonNegativeNumber(
      milkProduction
    )

  const safeDryMatterIntake =
    getSafeNonNegativeNumber(
      dryMatterIntake
    )

  if (
    safeDryMatterIntake <= 0
  ) {
    return 0
  }

  return (
    safeMilkProduction /
    safeDryMatterIntake
  )
}

// ==========================================
// توقع إنتاج الحليب
// ==========================================

export function predictMilkProduction(
  cow: Cow,
  rationQuality: number
): number {
  if (
    !isLactatingCowAnimal(
      cow
    )
  ) {
    return 0
  }

  const daysInMilk =
    Math.max(
      1,
      getSafeNonNegativeNumber(
        cow.daysInMilk,
        1
      )
    )

  const curveCoefficientA =
    15

  const curveCoefficientB =
    0.2

  const curveCoefficientC =
    0.004

  const woodCurve =
    curveCoefficientA *
    Math.pow(
      daysInMilk,
      curveCoefficientB
    ) *
    Math.exp(
      -curveCoefficientC *
        daysInMilk
    )

  const breedFactor =
    getSafeNonNegativeNumber(
      BREED_FACTORS[
        cow.breed as keyof typeof BREED_FACTORS
      ]?.milkPotential,
      1
    )

  const bodyConditionScore =
    getSafeBodyConditionScore(
      cow
    )

  const bodyConditionCorrection =
    Math.max(
      0,
      1 -
        Math.abs(
          bodyConditionScore -
            2.75
        ) *
          0.1
    )

  const safeRationQuality =
    clampNumber(
      getSafeNonNegativeNumber(
        rationQuality
      ),
      0,
      100
    )

  const rationCorrection =
    safeRationQuality /
    100

  const lactationNumber =
    Math.max(
      1,
      getSafeNonNegativeNumber(
        cow.lactationNumber,
        1
      )
    )

  const lactationCorrection =
    Math.max(
      0,
      1 -
        (
          lactationNumber > 3
            ? 0.05 *
              (
                lactationNumber -
                3
              )
            : 0
        )
    )

  const prediction =
    woodCurve *
    breedFactor *
    bodyConditionCorrection *
    rationCorrection *
    lactationCorrection

  if (
    !Number.isFinite(
      prediction
    )
  ) {
    return 0
  }

  return Math.max(
    0,
    prediction
  )
}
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
  let energyMaintenance = 0.071 * Math.pow(cow.weight, 0.75)
  let growthAllowance = 1.0
  if (cow.lactationNumber === 1) growthAllowance = 1.10
  else if (cow.lactationNumber === 2) growthAllowance = 1.05
  energyMaintenance *= growthAllowance
  
  // تصحيح حسب حالة الجسم
  const bcsCorrection = 1 + (cow.bodyConditionScore - 3.0) * 0.05
  energyMaintenance *= bcsCorrection
  
  // احتياجات الإنتاج مع تصحيح الدهن
  let energyProduction = 0
  if (cow.dailyMilkProduction > 0) {
    const fatCorrection = (cow.milkFat - 4.0) * INRA_STANDARDS.ENERGY_PRODUCTION.FAT_CORRECTION
    energyProduction = cow.dailyMilkProduction * INRA_STANDARDS.ENERGY_PRODUCTION.PER_KG_MILK * (1 + fatCorrection)
  }
  
  // احتياجات الحمل
  let energyPregnancy = 0
  if (cow.pregnancyStatus === "pregnant" && cow.daysPregnant) {
    if (cow.daysPregnant > 250) energyPregnancy = 2.6
    else if (cow.daysPregnant > 220) energyPregnancy = 1.6
    else if (cow.daysPregnant > 190) energyPregnancy = 0.9
  }
  
  // احتياجات النمو للعجلات
  let energyGrowth = 0
  if (cow.isHeifer && cow.targetDailyGain) {
    energyGrowth = INRA_STANDARDS.ENERGY_GROWTH.PER_KG_GAIN * cow.targetDailyGain
  }
  
  const totalEnergy = energyMaintenance + energyProduction + energyPregnancy + energyGrowth
  
  // احتياجات البروتين
  let proteinMaintenance = INRA_STANDARDS.PROTEIN_MAINTENANCE.FACTOR *
    Math.pow(cow.weight, INRA_STANDARDS.PROTEIN_MAINTENANCE.EXPONENT)
  proteinMaintenance *= growthAllowance
  
  const proteinCorrection = (cow.milkProtein - 3.2) * 10
  const proteinProduction = cow.dailyMilkProduction * (48 + proteinCorrection)
  
  let proteinPregnancy = 0
  if (cow.pregnancyStatus === "pregnant" && cow.daysPregnant) {
    if (cow.daysPregnant > 250) proteinPregnancy = 250
    else if (cow.daysPregnant > 220) proteinPregnancy = 150
    else if (cow.daysPregnant > 190) proteinPregnancy = 90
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
