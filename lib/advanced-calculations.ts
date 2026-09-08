import { INRA_STANDARDS, BREED_FACTORS } from "./constants"
import type { Cow, FeedIngredient, RationComponent } from "@/types"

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
    const baseCapacity = INRA_STANDARDS.INTAKE_CAPACITY.BASE +
      (INRA_STANDARDS.INTAKE_CAPACITY.MILK_FACTOR * cow.dailyMilkProduction) +
      (INRA_STANDARDS.INTAKE_CAPACITY.BCS_FACTOR * cow.bodyConditionScore)
    
    // عقوبة في أول 60 يوم من الحلابة
    const dimPenalty = cow.daysInMilk < 60 ? 
      1 - (INRA_STANDARDS.INTAKE_CAPACITY.DIM_PENALTY * (60 - cow.daysInMilk)) : 1
    
    intakeCapacity = baseCapacity * Math.max(0.7, dimPenalty)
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

// ==========================================
// تحسين العليقة تلقائياً بالذكاء الاصطناعي
// AI-Powered Automatic Ration Optimization
// ==========================================

export function optimizeRationAI(
  cow: Cow,
  feedLibrary: FeedIngredient[],
  maxCost: number = Infinity,
  preferences: {
    preferForage?: boolean
    preferLocal?: boolean
    maxConcentratePercent?: number
  } = {}
): RationComponent[] {
  const needs = calculatePreciseNeeds(cow)
  const optimized: RationComponent[] = []
  
  // فلترة الأعلاف المتوفرة فقط
  const availableFeeds = feedLibrary.filter(f => f.availability > 0)
  
  if (availableFeeds.length === 0) {
    console.error("No available feeds in library")
    return []
  }
  
  const forages = availableFeeds.filter(f => f.type === "forage")
  const concentrates = availableFeeds.filter(f => f.type === "concentrate")
  const minerals = availableFeeds.filter(f => f.type === "mineral")
  const supplements = availableFeeds.filter(f => f.type === "supplement")
  
  console.log("Available feeds:", {
    forages: forages.length,
    concentrates: concentrates.length,
    minerals: minerals.length,
    supplements: supplements.length
  })
  
  // 1. اختيار العلف الخشن الأساسي (50-70% من المادة الجافة)
  const forageDMTarget = needs.intakeCapacity * 0.55 // 55% أعلاف خشنة
  
  if (forages.length > 0) {
    // اختيار أفضل علف خشن (حسب UFL وتوفره)
    const bestForage = forages.sort((a, b) => {
      const scoreA = a.ufl * 0.7 + (a.digestibleProtein / 100) * 0.3 - (a.price * 0.05)
      const scoreB = b.ufl * 0.7 + (b.digestibleProtein / 100) * 0.3 - (b.price * 0.05)
      return scoreB - scoreA
    })[0]
    
    const forageQuantity = Math.min(forageDMTarget, bestForage.availability, needs.intakeCapacity * 0.7)
    
    optimized.push({
      ingredientId: bestForage.id,
      quantity: parseFloat(forageQuantity.toFixed(2)),
    })
    
    console.log("Added forage:", bestForage.name, forageQuantity, "kg")
  }
  
  // حساب ما تم توفيره من الأعلاف الخشنة
  let currentEnergy = 0
  let currentProtein = 0
  let currentDM = 0
  
  optimized.forEach(comp => {
    const ing = feedLibrary.find(f => f.id === comp.ingredientId)
    if (ing) {
      currentEnergy += ing.ufl * comp.quantity
      currentProtein += ing.digestibleProtein * comp.quantity
      currentDM += comp.quantity
    }
  })
  
  console.log("After forage - Energy:", currentEnergy, "/", needs.energy.total)
  console.log("After forage - Protein:", currentProtein, "/", needs.protein.total)
  
  // 2. إضافة مصدر بروتيني إذا كان هناك نقص
  const proteinDeficit = needs.protein.total - currentProtein
  
  if (proteinDeficit > 50 && concentrates.length > 0) {
    // اختيار أفضل مصدر بروتين (PDI > 150)
    const proteinSources = concentrates.filter(c => c.digestibleProtein > 150)
    
    if (proteinSources.length > 0) {
      const proteinSource = proteinSources.sort((a, b) => {
        const scoreA = a.digestibleProtein / (a.price + 0.1)
        const scoreB = b.digestibleProtein / (b.price + 0.1)
        return scoreB - scoreA
      })[0]
      
      const proteinQuantity = Math.min(
        proteinDeficit / proteinSource.digestibleProtein,
        needs.intakeCapacity * 0.20, // max 20% من المادة الجافة
        proteinSource.availability,
        needs.intakeCapacity - currentDM
      )
      
      if (proteinQuantity > 0.1) {
        optimized.push({
          ingredientId: proteinSource.id,
          quantity: parseFloat(proteinQuantity.toFixed(2)),
        })
        
        currentEnergy += proteinSource.ufl * proteinQuantity
        currentProtein += proteinSource.digestibleProtein * proteinQuantity
        currentDM += proteinQuantity
        
        console.log("Added protein source:", proteinSource.name, proteinQuantity, "kg")
      }
    }
  }
  
  // 3. إضافة مصدر طاقي إذا كان هناك نقص
  const energyDeficit = needs.energy.total - currentEnergy
  
  if (energyDeficit > 1 && currentDM < needs.intakeCapacity * 0.95 && concentrates.length > 0) {
    // اختيار أفضل مصدر طاقة (UFL > 1.0)
    const energySources = concentrates.filter(c => c.ufl > 1.0 && c.digestibleProtein < 150)
    
    if (energySources.length > 0) {
      const energySource = energySources.sort((a, b) => {
        const scoreA = a.ufl / (a.price + 0.1)
        const scoreB = b.ufl / (b.price + 0.1)
        return scoreB - scoreA
      })[0]
      
      const energyQuantity = Math.min(
        energyDeficit / energySource.ufl,
        needs.intakeCapacity - currentDM,
        needs.intakeCapacity * 0.25, // max 25% من المادة الجافة
        energySource.availability
      )
      
      if (energyQuantity > 0.1) {
        optimized.push({
          ingredientId: energySource.id,
          quantity: parseFloat(energyQuantity.toFixed(2)),
        })
        
        currentEnergy += energySource.ufl * energyQuantity
        currentProtein += energySource.digestibleProtein * energyQuantity
        currentDM += energyQuantity
        
        console.log("Added energy source:", energySource.name, energyQuantity, "kg")
      }
    }
  }
  
  // 4. إضافة مكمل معدني (100-150g)
  if (minerals.length > 0) {
    const mineralSupplement = minerals[0]
    optimized.push({
      ingredientId: mineralSupplement.id,
      quantity: 0.12, // 120 غرام
    })
    console.log("Added mineral:", mineralSupplement.name, "0.12 kg")
  }
  
  // 5. إضافة بيكربونات صوديوم للوقاية من الحماض (إذا كانت مركزات عالية)
  const concentratePercent = ((currentDM - (forages.length > 0 ? forageDMTarget : 0)) / currentDM) * 100
  if (concentratePercent > 40 && supplements.length > 0) {
    const bicarb = supplements.find(s => s.name.toLowerCase().includes("bicarb"))
    if (bicarb) {
      optimized.push({
        ingredientId: bicarb.id,
        quantity: 0.15, // 150 غرام
      })
      console.log("Added bicarbonate: 0.15 kg")
    }
  }
  
  // 6. للإنتاج العالي: إضافة دهون محمية
  if (cow.dailyMilkProduction > 35 && energyDeficit > 2 && supplements.length > 0) {
    const protectedFat = supplements.find(s => 
      s.name.toLowerCase().includes("gras") || 
      s.name.toLowerCase().includes("fat") ||
      s.name.toLowerCase().includes("دهون")
    )
    if (protectedFat) {
      optimized.push({
        ingredientId: protectedFat.id,
        quantity: 0.30, // 300 غرام
      })
      console.log("Added protected fat: 0.30 kg")
    }
  }
  
  console.log("Final ration components:", optimized.length)
  
  return optimized
}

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
  
  components.forEach(comp => {
    const ingredient = feedLibrary.find(f => f.id === comp.ingredientId)
    if (!ingredient) return
    
    providedEnergy += ingredient.ufl * comp.quantity
    providedProtein += ingredient.digestibleProtein * comp.quantity
    providedCalcium += ingredient.calcium * comp.quantity
    providedPhosphorus += ingredient.phosphorus * comp.quantity
    providedMagnesium += ingredient.magnesium * comp.quantity
    totalDM += comp.quantity
  })
  
  // حساب الفجوات
  const gaps = {
    energy: {
      needed: needs.energy.total,
      provided: providedEnergy,
      gap: needs.energy.total - providedEnergy,
      percentGap: ((needs.energy.total - providedEnergy) / needs.energy.total) * 100,
    },
    protein: {
      needed: needs.protein.total,
      provided: providedProtein,
      gap: needs.protein.total - providedProtein,
      percentGap: ((needs.protein.total - providedProtein) / needs.protein.total) * 100,
    },
    calcium: {
      needed: needs.minerals.calcium,
      provided: providedCalcium,
      gap: needs.minerals.calcium - providedCalcium,
      percentGap: ((needs.minerals.calcium - providedCalcium) / needs.minerals.calcium) * 100,
    },
    phosphorus: {
      needed: needs.minerals.phosphorus,
      provided: providedPhosphorus,
      gap: needs.minerals.phosphorus - providedPhosphorus,
      percentGap: ((needs.minerals.phosphorus - providedPhosphorus) / needs.minerals.phosphorus) * 100,
    },
    magnesium: {
      needed: needs.minerals.magnesium,
      provided: providedMagnesium,
      gap: needs.minerals.magnesium - providedMagnesium,
      percentGap: ((needs.minerals.magnesium - providedMagnesium) / needs.minerals.magnesium) * 100,
    },
    dryMatter: {
      capacity: needs.intakeCapacity,
      provided: totalDM,
      gap: needs.intakeCapacity - totalDM,
      percentUsed: (totalDM / needs.intakeCapacity) * 100,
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
