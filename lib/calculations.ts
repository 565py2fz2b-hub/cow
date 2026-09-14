import type { Cow, FeedIngredient, RationComponent, NutritionNeeds } from "@/types"
import type { Calf, CalfGrowthAnalysis, NutritionStandard } from "@/types"
import { CALF_STANDARDS, DEFAULT_CALF_SETTINGS, INRA_STANDARDS, BREED_FACTORS } from "./constants"

// ==========================================
// حساب العمر بالأشهر من تاريخ الميلاد
// ==========================================
function calculateAgeInMonths(birthDate: string): number {
  const birth = new Date(birthDate)
  const now = new Date()
  let months = (now.getFullYear() - birth.getFullYear()) * 12
  months += now.getMonth() - birth.getMonth()
  if (now.getDate() < birth.getDate()) {
    months -= 1
  }
  return Math.max(0, months)
}

// ==========================================
// حساب أيام الحمل ديناميكياً
// ==========================================
export function calculateDaysPregnant(calvingDate?: string): number | undefined {
  if (!calvingDate) return undefined;
  
  const calving = new Date(calvingDate);
  const today = new Date();
  
  const diffTime = calving.getTime() - today.getTime();
  const daysUntilCalving = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  const daysPregnant = 285 - daysUntilCalving;
  
  return Math.max(0, Math.min(285, daysPregnant));
}

// ==========================================
// حساب احتياجات الطاقة (UFL/يوم)
// ==========================================
export function calculateEnergyNeeds(cow: Cow): NutritionNeeds {
  const maintenance = INRA_STANDARDS.ENERGY_MAINTENANCE.BASE + 
    (INRA_STANDARDS.ENERGY_MAINTENANCE.WEIGHT_FACTOR * cow.weight)
  
  let production = 0
  if (cow.dailyMilkProduction > 0) {
    const fatCorrection = Math.max(0, cow.milkFat - 4.0) * INRA_STANDARDS.ENERGY_PRODUCTION.FAT_CORRECTION
    const correctedMilk = cow.dailyMilkProduction * (1 + fatCorrection)
    production = correctedMilk * INRA_STANDARDS.ENERGY_PRODUCTION.PER_KG_MILK
  }
  
  let pregnancy = 0
  if (cow.pregnancyStatus === "pregnant" && cow.daysPregnant && cow.daysPregnant > 190) {
    pregnancy = INRA_STANDARDS.ENERGY_PREGNANCY.LAST_2_MONTHS
  }
  
  let growth = 0
  if (cow.isHeifer && cow.targetDailyGain) {
    growth = INRA_STANDARDS.ENERGY_GROWTH.PER_KG_GAIN * cow.targetDailyGain
  } else if (cow.isHeifer) {
    const ageInMonths = calculateAgeInMonths(cow.birthDate)
    let targetGain = 0.6 
    
    if (ageInMonths < 6) {
      targetGain = INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["0-6"]
    } else if (ageInMonths < 12) {
      targetGain = INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["6-12"]
    } else if (ageInMonths < 24) {
      targetGain = INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["12-24"]
    }
    
    growth = INRA_STANDARDS.ENERGY_GROWTH.PER_KG_GAIN * targetGain
  }
  
  const total = maintenance + production + pregnancy + growth
  return { maintenance, production, pregnancy, growth, total }
}

// ==========================================
// حساب احتياجات البروتين (PDI غرام/يوم)
// ==========================================
export function calculateProteinNeeds(cow: Cow): NutritionNeeds {
  const maintenance = INRA_STANDARDS.PROTEIN_MAINTENANCE.FACTOR * 
    Math.pow(cow.weight, INRA_STANDARDS.PROTEIN_MAINTENANCE.EXPONENT)
  
  const production = cow.dailyMilkProduction * INRA_STANDARDS.PROTEIN_PRODUCTION.PER_KG_MILK
  
  let pregnancy = 0
  if (cow.pregnancyStatus === "pregnant" && cow.daysPregnant && cow.daysPregnant > 190) {
    pregnancy = INRA_STANDARDS.PROTEIN_PREGNANCY.LAST_2_MONTHS
  }
  
  let growth = 0
  if (cow.isHeifer && cow.targetDailyGain) {
    growth = INRA_STANDARDS.PROTEIN_GROWTH.PER_KG_GAIN * cow.targetDailyGain
  } else if (cow.isHeifer) {
    const ageInMonths = calculateAgeInMonths(cow.birthDate)
    let targetGain = 0.6
    
    if (ageInMonths < 6) {
      targetGain = INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["0-6"]
    } else if (ageInMonths < 12) {
      targetGain = INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["6-12"]
    } else if (ageInMonths < 24) {
      targetGain = INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["12-24"]
    }
    
    growth = INRA_STANDARDS.PROTEIN_GROWTH.PER_KG_GAIN * targetGain
  }
  
  const total = maintenance + production + pregnancy + growth
  return { maintenance, production, pregnancy, growth, total }
}

// ==========================================
// حساب سعة الاستهلاك (كغ مادة جافة/يوم)
// ==========================================
export function calculateIntakeCapacity(cow: Cow): number {
  const std = INRA_STANDARDS.INTAKE_CAPACITY

  if (cow.isHeifer) {
    return cow.weight * std.HEIFER_FACTOR
  }

  const bcsCorrection = (cow.bodyConditionScore - 3) * std.BCS_FACTOR
  const earlyLactationPenalty = Math.max(0, 60 - cow.daysInMilk) * std.DIM_PENALTY

  const rawDMI =
    (cow.weight * std.BODY_WEIGHT_FACTOR) +
    (cow.dailyMilkProduction * std.MILK_FACTOR) +
    bcsCorrection

  const correctedDMI = rawDMI * (1 - earlyLactationPenalty)
  return Math.min(std.MAX_DMI, Math.max(std.MIN_DMI, correctedDMI))
}

export function calculateDietFillValue(components: RationComponent[], feedLibrary: FeedIngredient[]): number {
  let totalDM = 0
  let totalFill = 0
  components.forEach(comp => {
    const ingredient = feedLibrary.find(f => f.id === comp.ingredientId)
    if (!ingredient) return
    const fv = ingredient.fillValue ?? (ingredient.type === "forage" ? 1.0 : ingredient.type === "concentrate" ? 0.85 : 0.05)
    totalDM += comp.quantity
    totalFill += comp.quantity * fv
  })
  return totalDM > 0 ? totalFill / totalDM : 1.0
}

export function calculateActualIntakeCapacity(
  intakeCapacityUEL: number,
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): { actualCapacityKg: number; dietFillValue: number } {
  const dietFillValue = calculateDietFillValue(components, feedLibrary)
  const actualCapacityKg = dietFillValue > 0 ? intakeCapacityUEL / dietFillValue : intakeCapacityUEL
  return { actualCapacityKg, dietFillValue }
}

// ==========================================
// حساب احتياجات المعادن (غرام/يوم)
// ==========================================
export function calculateMineralNeeds(cow: Cow) {
  let calcium = 0
  let phosphorus = 0
  let magnesium = 0
  
  if (cow.isHeifer) {
    calcium = INRA_STANDARDS.MINERALS.CALCIUM.GROWTH * cow.weight
    phosphorus = INRA_STANDARDS.MINERALS.PHOSPHORUS.GROWTH * cow.weight
    magnesium = INRA_STANDARDS.MINERALS.MAGNESIUM.GROWTH * cow.weight
  } else {
    calcium = 
      (INRA_STANDARDS.MINERALS.CALCIUM.MAINTENANCE * cow.weight) +
      (INRA_STANDARDS.MINERALS.CALCIUM.PRODUCTION * cow.dailyMilkProduction)
    
    phosphorus = 
      (INRA_STANDARDS.MINERALS.PHOSPHORUS.MAINTENANCE * cow.weight) +
      (INRA_STANDARDS.MINERALS.PHOSPHORUS.PRODUCTION * cow.dailyMilkProduction)
    
    magnesium = 
      INRA_STANDARDS.MINERALS.MAGNESIUM.MIN +
      (INRA_STANDARDS.MINERALS.MAGNESIUM.PRODUCTION * cow.dailyMilkProduction)
  }
  
  return { calcium, phosphorus, magnesium }
}

// ==========================================
// التحقق من توازن العليقة (INRA)
// ==========================================
export function validateRation(
  cow: Cow,
  components: RationComponent[],
  feedLibrary: FeedIngredient[],
  headCount: number = 1
) {
  const warnings: string[] = []
  const recommendations: string[] = []
  
  let totalDM = 0
  let totalUFL = 0
  let totalPDI = 0
  let totalNDF = 0
  let totalCalcium = 0
  let totalPhosphorus = 0
  let foragePercent = 0
  
  components.forEach(comp => {
    const ingredient = feedLibrary.find(f => f.id === comp.ingredientId)
    if (!ingredient) return
    
    const dmIntake = comp.quantity
    totalDM += dmIntake
    totalUFL += dmIntake * ingredient.ufl
    totalPDI += dmIntake * ingredient.digestibleProtein
    totalNDF += dmIntake * ingredient.ndf / 100
    totalCalcium += dmIntake * ingredient.calcium
    totalPhosphorus += dmIntake * ingredient.phosphorus
    
    if (ingredient.type === "forage") {
      foragePercent += dmIntake
    }
  })
  
  foragePercent = totalDM > 0 ? (foragePercent / totalDM) * 100 : 0
  
  const individualEnergyNeeds = calculateEnergyNeeds(cow)
  const individualProteinNeeds = calculateProteinNeeds(cow)
  const individualIntakeCapacity = calculateIntakeCapacity(cow)
  const individualMineralNeeds = calculateMineralNeeds(cow)

  const groupEnergyNeeds = {
    maintenance: individualEnergyNeeds.maintenance * headCount,
    production: individualEnergyNeeds.production * headCount,
    pregnancy: individualEnergyNeeds.pregnancy * headCount,
    growth: individualEnergyNeeds.growth * headCount,
    total: individualEnergyNeeds.total * headCount,
  }
  const groupProteinNeeds = {
    maintenance: individualProteinNeeds.maintenance * headCount,
    production: individualProteinNeeds.production * headCount,
    pregnancy: individualProteinNeeds.pregnancy * headCount,
    growth: individualProteinNeeds.growth * headCount,
    total: individualProteinNeeds.total * headCount,
  }
  const groupIntakeCapacity = individualIntakeCapacity * headCount
  const groupMineralNeeds = {
    calcium: individualMineralNeeds.calcium * headCount,
    phosphorus: individualMineralNeeds.phosphorus * headCount,
    magnesium: individualMineralNeeds.magnesium * headCount,
  }

  const targetType = headCount > 1 ? "group" : "individual"
  const energyNeeds = targetType === "group" ? groupEnergyNeeds : individualEnergyNeeds
  const proteinNeeds = targetType === "group" ? groupProteinNeeds : individualProteinNeeds
  const intakeCapacity = targetType === "group" ? groupIntakeCapacity : individualIntakeCapacity
  const mineralNeeds = targetType === "group" ? groupMineralNeeds : individualMineralNeeds

  const { actualCapacityKg: actualIntakeCapacity, dietFillValue } = calculateActualIntakeCapacity(
    intakeCapacity,
    components,
    feedLibrary
  )
  
  if (totalDM > actualIntakeCapacity * 1.1) {
    warnings.push(`⚠️ العليقة حجمها كبير جداً (${totalDM.toFixed(1)} كغ مقابل ${actualIntakeCapacity.toFixed(1)} كغ سعة فعلية)`)
    warnings.push(`⚠️ Ration trop volumineuse (${totalDM.toFixed(1)} vs ${actualIntakeCapacity.toFixed(1)} kg MS)`)
    recommendations.push("قلل الأعلاف الخشنة أو زد التركيز الطاقي / Réduire fourrages ou augmenter concentrés")
  } else if (totalDM < actualIntakeCapacity * 0.85) {
    warnings.push(`⚠️ العليقة غير مستغلة بالكامل (${totalDM.toFixed(1)} كغ مقابل ${actualIntakeCapacity.toFixed(1)} كغ سعة فعلية)`)
    recommendations.push("زد الكميات لتحسين الاستهلاك / Augmenter les quantités")
  }

  if (dietFillValue > 1.15) {
    warnings.push(`⚠️ العليقة "مزدحمة" فيزيولوجياً (قيمة إشغال ${dietFillValue.toFixed(2)} UEL/كغ) - تبن/أعلاف رديئة كثيرة تحد من قدرة البقرة على الاستهلاك`)
    recommendations.push("استبدل جزء من التبن/الدريس الرديء بسيلاج أو دريس أفضل جودة / Remplacer une partie de la paille par un fourrage plus digestible")
  }
  
  const energyBalance = ((totalUFL - energyNeeds.total) / energyNeeds.total) * 100
  if (energyBalance < -5) {
    warnings.push(`⚠️ نقص في الطاقة ${Math.abs(energyBalance).toFixed(1)}% (${totalUFL.toFixed(1)} مقابل ${energyNeeds.total.toFixed(1)} UFL)`)
    warnings.push(`   • احتياجات الذات: ${energyNeeds.maintenance.toFixed(1)} UFL`)
    if (energyNeeds.production > 0) warnings.push(`   • احتياجات الإنتاج: ${energyNeeds.production.toFixed(1)} UFL`)
    if (energyNeeds.pregnancy > 0) warnings.push(`   • احتياجات الحمل: ${energyNeeds.pregnancy.toFixed(1)} UFL`)
    if (energyNeeds.growth > 0) warnings.push(`   • احتياجات النمو: ${energyNeeds.growth.toFixed(1)} UFL`)
    recommendations.push("زد المركزات الطاقية (ذرة، شعير) / Augmenter concentrés énergétiques")
  } else if (energyBalance > 10) {
    warnings.push(`⚠️ فائض في الطاقة ${energyBalance.toFixed(1)}% - خطر السمنة`)
    recommendations.push("قلل المركزات أو زد الأعلاف الخشنة / Réduire concentrés")
  }
  
  const proteinBalance = ((totalPDI - proteinNeeds.total) / proteinNeeds.total) * 100
  if (proteinBalance < -5) {
    warnings.push(`⚠️ نقص في البروتين ${Math.abs(proteinBalance).toFixed(1)}% (${totalPDI.toFixed(0)} مقابل ${proteinNeeds.total.toFixed(0)} g PDI)`)
    warnings.push(`   • احتياجات الذات: ${proteinNeeds.maintenance.toFixed(0)} g PDI`)
    if (proteinNeeds.production > 0) warnings.push(`   • احتياجات الإنتاج: ${proteinNeeds.production.toFixed(0)} g PDI`)
    if (proteinNeeds.pregnancy > 0) warnings.push(`   • احتياجات الحمل: ${proteinNeeds.pregnancy.toFixed(0)} g PDI`)
    if (proteinNeeds.growth > 0) warnings.push(`   • احتياجات النمو: ${proteinNeeds.growth.toFixed(0)} g PDI`)
    recommendations.push("أضف كسبة الصويا أو البرسيم / Ajouter tourteau de soja ou luzerne")
  } else if (proteinBalance > 15) {
    warnings.push(`⚠️ فائض في البروتين ${proteinBalance.toFixed(1)}% - تكلفة عالية وتلوث`)
    recommendations.push("قلل البروتين / Réduire apports protéiques")
  }
  
  const ndfPercent = totalDM > 0 ? (totalNDF / totalDM) * 100 : 0
  if (ndfPercent < INRA_STANDARDS.FIBER.NDF_MIN) {
    warnings.push(`⚠️ ألياف قليلة جداً (${ndfPercent.toFixed(1)}% مقابل ${INRA_STANDARDS.FIBER.NDF_MIN}%) - خطر الحماض`)
    recommendations.push("زد الأعلاف الخشنة الليفية (دريس) / Augmenter fourrages fibreux")
  } else if (ndfPercent > INRA_STANDARDS.FIBER.NDF_MAX) {
    warnings.push(`⚠️ ألياف كثيرة جداً (${ndfPercent.toFixed(1)}% مقابل ${INRA_STANDARDS.FIBER.NDF_MAX}%) - يحد من الاستهلاك`)
    recommendations.push("زد نسبة المركزات / Augmenter concentrés")
  }
  
  if (foragePercent < INRA_STANDARDS.FIBER.FORAGE_MIN) {
    warnings.push(`⚠️ أعلاف خشنة قليلة (${foragePercent.toFixed(1)}% مقابل ${INRA_STANDARDS.FIBER.FORAGE_MIN}%) - خطر الحماض`)
    recommendations.push("زد نسبة الأعلاف الخشنة / Augmenter part de fourrages")
  }
  
  const caBalance = ((totalCalcium - mineralNeeds.calcium) / mineralNeeds.calcium) * 100
  if (caBalance < -10) {
    warnings.push(`⚠️ نقص في الكالسيوم (${totalCalcium.toFixed(1)} مقابل ${mineralNeeds.calcium.toFixed(1)} g)`)
    recommendations.push("أضف مكمل معدني أو برسيم / Ajouter CMV ou luzerne")
  }
  
  const pBalance = ((totalPhosphorus - mineralNeeds.phosphorus) / mineralNeeds.phosphorus) * 100
  if (pBalance < -10) {
    warnings.push(`⚠️ نقص في الفوسفور (${totalPhosphorus.toFixed(1)} مقابل ${mineralNeeds.phosphorus.toFixed(1)} g)`)
    recommendations.push("أضف مكمل معدني / Ajouter complément minéral")
  }
  
  const caToP = totalPhosphorus > 0 ? totalCalcium / totalPhosphorus : 0
  const optimalRatio = INRA_STANDARDS.MINERALS.RATIOS.CA_TO_P_OPTIMAL
  
  if (caToP < INRA_STANDARDS.MINERALS.RATIOS.CA_TO_P_MIN || 
      caToP > INRA_STANDARDS.MINERALS.RATIOS.CA_TO_P_MAX) {
    warnings.push(`⚠️ نسبة Ca:P غير متوازنة (${caToP.toFixed(2)} مقابل المثلى ${optimalRatio})`)
    recommendations.push("اضبط نسبة الكالسيوم والفوسفور / Ajuster rapport Ca:P")
  }
  
  const isBalanced = warnings.length === 0
  
  return {
    totalDM,
    totalUFL,
    totalPDI,
    totalNDF: ndfPercent,
    totalCalcium,
    totalPhosphorus,
    foragePercent,
    energyNeeds,
    proteinNeeds,
    intakeCapacity: actualIntakeCapacity,
    intakeCapacityUEL: intakeCapacity,
    dietFillValue,
    mineralNeeds,
    energyBalance,
    proteinBalance,
    isBalanced,
    warnings,
    recommendations,
  }
}

export function predictMilkProduction(cow: Cow, rationQuality: number): number {
  const a = 15  
  const b = 0.2 
  const c = 0.004 
  
  const dim = cow.daysInMilk
  const woodCurve = a * Math.pow(dim, b) * Math.exp(-c * dim)
  
  const breedFactor = BREED_FACTORS[cow.breed as keyof typeof BREED_FACTORS]?.milkPotential || 1.0
  const bcsCorrection = 1 - Math.abs(cow.bodyConditionScore - 2.75) * 0.1
  const rationCorrection = rationQuality / 100
  const lactationCorrection = 1 - (cow.lactationNumber > 3 ? 0.05 * (cow.lactationNumber - 3) : 0)
  
  return woodCurve * breedFactor * bcsCorrection * rationCorrection * lactationCorrection
}

export function calculateRationCost(
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
): number {
  return components.reduce((total, comp) => {
    const ingredient = feedLibrary.find(f => f.id === comp.ingredientId)
    if (!ingredient) return total
    return total + (comp.quantity * ingredient.price)
  }, 0)
}

export function calculateFeedEfficiency(milkProduction: number, dmIntake: number): number {
  return dmIntake > 0 ? milkProduction / dmIntake : 0
}

export function optimizeRation(
  cow: Cow,
  feedLibrary: FeedIngredient[],
  maxCost: number = Infinity
): RationComponent[] {
  const energyNeeds = calculateEnergyNeeds(cow)
  const proteinNeeds = calculateProteinNeeds(cow)
  const intakeCapacity = calculateIntakeCapacity(cow)
  
  const optimized: RationComponent[] = []
  
  const forageDM = intakeCapacity * 0.65
  const mainForage = feedLibrary.find(f => f.type === "forage" && f.ufl > 0.8)
  if (mainForage) {
    optimized.push({
      ingredientId: mainForage.id,
      quantity: forageDM,
    })
  }
  
  const currentProtein = (mainForage?.digestibleProtein || 0) * forageDM
  const proteinDeficit = proteinNeeds.total - currentProtein
  if (proteinDeficit > 0) {
    const proteinSource = feedLibrary.find(f => f.type === "concentrate" && f.digestibleProtein > 200)
    if (proteinSource) {
      const proteinQuantity = proteinDeficit / proteinSource.digestibleProtein
      optimized.push({
        ingredientId: proteinSource.id,
        quantity: Math.min(proteinQuantity, intakeCapacity * 0.2),
      })
    }
  }
  
  const currentEnergy = optimized.reduce((sum, comp) => {
    const ing = feedLibrary.find(f => f.id === comp.ingredientId)
    return sum + (ing ? ing.ufl * comp.quantity : 0)
  }, 0)
  
  const energyDeficit = energyNeeds.total - currentEnergy
  if (energyDeficit > 0) {
    const energySource = feedLibrary.find(f => f.type === "concentrate" && f.ufl > 1.1 && f.digestibleProtein < 100)
    if (energySource) {
      const energyQuantity = energyDeficit / energySource.ufl
      optimized.push({
        ingredientId: energySource.id,
        quantity: Math.min(energyQuantity, intakeCapacity * 0.15),
      })
    }
  }
  
  const mineral = feedLibrary.find(f => f.type === "mineral")
  if (mineral) {
    optimized.push({
      ingredientId: mineral.id,
      quantity: 0.12,
    })
  }
  
  return optimized
}

// ==========================================
// حسابات العجول
// ==========================================

export function calculateCalfAgeInDays(birthDate: string): number {
  const birth = new Date(birthDate)
  const now = new Date()
  const diffMs = now.getTime() - birth.getTime()
  if (diffMs < 0) return 0
  return Math.floor(diffMs / (1000 * 60 * 60 * 24))
}

export function getTargetDailyGainByAge(ageInDays: number): number {
  for (const setting of DEFAULT_CALF_SETTINGS.TARGET_ADG_BY_AGE) {
    if (ageInDays <= setting.maxAgeDays) return setting.target
  }
  return 0.3
}

export function getTargetWeightByBreed(breed: string): number {
  const breedFactors = CALF_STANDARDS.INRA2018.BREED_FACTORS as Record<string, number>
  const baseTarget = DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D[
    breed as keyof typeof DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D
  ]
  if (baseTarget) return baseTarget

  const breedFactor = breedFactors[breed] || 1.0
  return DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D["Holstein"] * breedFactor
}

export function calculateCalfEnergyNeeds(calf: Calf): {
  maintenance: number
  growth: number
  total: number
} {
  const std = CALF_STANDARDS[calf.nutritionStandard]
  const weightFactor = Math.pow(calf.currentWeight, 0.75)

  const maintenance = std.ENERGY.MAINTENANCE_BASE * weightFactor
  const growth = std.ENERGY.GROWTH_FACTOR * calf.targetDailyGain

  return {
    maintenance,
    growth,
    total: maintenance + growth,
  }
}

export function calculateCalfProteinNeeds(calf: Calf): {
  maintenance: number
  growth: number
  total: number
} {
  const std = CALF_STANDARDS[calf.nutritionStandard]
  const weightFactor = Math.pow(calf.currentWeight, 0.75)

  const maintenance = std.PROTEIN.MAINTENANCE_FACTOR * weightFactor
  const growth = std.PROTEIN.GROWTH_FACTOR * calf.targetDailyGain

  return {
    maintenance,
    growth,
    total: maintenance + growth,
  }
}

export function calculateCalfMineralNeeds(calf: Calf): {
  calcium: number
  phosphorus: number
  magnesium: number
} {
  const std = CALF_STANDARDS[calf.nutritionStandard]
  const weightFactor = Math.pow(calf.currentWeight, 0.75)
  const ageInDays = calculateCalfAgeInDays(calf.birthDate)

  const isColostrumPeriod = ageInDays <= 3

  const calcium = isColostrumPeriod
    ? std.MINERALS.CALCIUM.COLOSTRUM_DAYS
    : std.MINERALS.CALCIUM.MAINTENANCE * weightFactor + std.MINERALS.CALCIUM.GROWTH * calf.targetDailyGain

  const phosphorus = std.MINERALS.PHOSPHORUS.MAINTENANCE * weightFactor +
    std.MINERALS.PHOSPHORUS.GROWTH * calf.targetDailyGain

  const magnesium = std.MINERALS.MAGNESIUM.BASE + std.MINERALS.MAGNESIUM.GROWTH * calf.targetDailyGain

  return { calcium, phosphorus, magnesium }
}

export function calculateCalfIntakeCapacity(calf: Calf): number {
  const std = CALF_STANDARDS[calf.nutritionStandard]
  const estimated = calf.currentWeight * std.INTAKE.DM_FACTOR
  return Math.max(estimated, 2) 
}

export function calculateCurrentADG(calf: Calf): number {
  const history = calf.weightHistory || []
  if (history.length < 2) return 0

  const sorted = [...history].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  const daysDiff = (new Date(last.date).getTime() - new Date(first.date).getTime()) / (1000 * 60 * 60 * 24)

  if (daysDiff <= 0) return 0

  return (last.weight - first.weight) / daysDiff
}

export function analyzeCalfGrowth(calf: Calf): CalfGrowthAnalysis {
  const ageInDays = calculateCalfAgeInDays(calf.birthDate)
  const energyNeeds = calculateCalfEnergyNeeds(calf)
  const proteinNeeds = calculateCalfProteinNeeds(calf)
  const mineralNeeds = calculateCalfMineralNeeds(calf)
  const intakeCapacity = calculateCalfIntakeCapacity(calf)
  const currentADG = calculateCurrentADG(calf)
  const targetADG = calf.targetDailyGain
  const weightProgress = calf.targetWeight > 0
    ? (calf.currentWeight / calf.targetWeight) * 100
    : 0

  const alerts: CalfGrowthAnalysis["alerts"] = []
  const recommendations: string[] = []

  if (currentADG > 0 && currentADG < targetADG * 0.8) {
    alerts.push({
      type: "warning",
      category: "growth",
      message: `Taux de croissance faible: ${currentADG.toFixed(2)} kg/jour (objectif: ${targetADG.toFixed(2)} kg/jour)`,
    })
    recommendations.push("Vérifier l'apport lacté et la qualité de l'aliment de démarrage")
  }

  if (calf.currentWeight < calf.targetWeight * 0.95) {
    alerts.push({
      type: "warning",
      category: "weight",
      message: `Poids inférieur à l'objectif: ${calf.currentWeight.toFixed(1)} kg vs ${calf.targetWeight.toFixed(1)} kg cible`,
    })
    recommendations.push("Augmenter progressivement l'apport lacté ou la concentration de l'aliment de démarrage")
  }

  const lastRecord = calf.weightHistory && calf.weightHistory.length > 0
    ? [...calf.weightHistory].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0]
    : null
  if (!lastRecord || (new Date().getTime() - new Date(lastRecord.date).getTime()) / (1000 * 60 * 60 * 24) > 7) {
    alerts.push({
      type: "info",
      category: "weight",
      message: "Pas de pesée récente enregistrée (> 7 jours)",
    })
    recommendations.push("Enregistrer le poids actuel pour suivre la croissance")
  }

  if (calf.healthStatus !== "healthy") {
    const severity = calf.healthStatus === "critical" ? "critical" : "warning"
    alerts.push({
      type: severity,
      category: "health",
      message: `État de santé: ${calf.healthStatus}`,
    })
    recommendations.push("Consulter un vétérinaire pour un examen de santé")
  }

  return {
    calf,
    ageInDays,
    currentADG,
    targetADG,
    weightProgress,
    maintenance: {
      energy: energyNeeds.maintenance,
      protein: proteinNeeds.maintenance,
      calcium: mineralNeeds.calcium,
      phosphorus: mineralNeeds.phosphorus,
    },
    growth: {
      energy: energyNeeds.growth,
      protein: proteinNeeds.growth,
      calcium: mineralNeeds.calcium * (calf.targetDailyGain / 0.5),
      phosphorus: mineralNeeds.phosphorus * (calf.targetDailyGain / 0.5),
    },
    totals: {
      energy: energyNeeds.total,
      protein: proteinNeeds.total,
      calcium: mineralNeeds.calcium + (mineralNeeds.calcium * (calf.targetDailyGain / 0.5)),
      phosphorus: mineralNeeds.phosphorus + (mineralNeeds.phosphorus * (calf.targetDailyGain / 0.5)),
      estimatedDMI: intakeCapacity,
    },
    alerts,
    recommendations,
  }
}

export function validateCalfData(calf: Calf): string[] {
  const errors: string[] = []

  if (!calf.name || !calf.name.trim()) errors.push("Le nom de l'veau est obligatoire")
  if (!calf.breed) errors.push("La race est obligatoire")
  if (!calf.birthDate) errors.push("La date de naissance est obligatoire")
  if (!(calf.birthWeight > 0)) errors.push("Le poids de naissance doit être supérieur à 0")
  if (!(calf.currentWeight > 0)) errors.push("Le poids actuel doit être supérieur à 0")
  if (!(calf.targetWeight > calf.currentWeight)) errors.push("Le poids cible doit être supérieur au poids actuel")
  if (!(calf.targetDailyGain > 0)) errors.push("Le gain quotidien cible doit être supérieur à 0")
  if (!calf.nutritionStandard) errors.push("La méthode de référence est obligatoire")

  const ageInDays = calculateCalfAgeInDays(calf.birthDate)
  if (ageInDays < 0) errors.push("La date de naissance ne peut pas être dans le futur")

  return errors
}

export function getNutritionStandardLabel(standard: NutritionStandard): string {
  return standard === "INRA2018" ? "INRA 2018" : "NRC 2001"
}
