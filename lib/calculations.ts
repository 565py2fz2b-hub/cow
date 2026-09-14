import type { Cow, FeedIngredient, RationComponent, NutritionNeeds } from "@/types"
import type { Calf, CalfGrowthAnalysis, NutritionStandard } from "@/types"
import { CALF_STANDARDS, DEFAULT_CALF_SETTINGS, INRA_STANDARDS, BREED_FACTORS } from "./constants"

// ==========================================
// حساب العمر بالأشهر من تاريخ الميلاد
// Calculate age in months from birth date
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
// حساب احتياجات الطاقة (UFL/يوم)
// Calculate Energy Requirements (UFL/day)
// ==========================================

export function calculateEnergyNeeds(cow: Cow): NutritionNeeds {
  // 1. احتياجات الذات (Maintenance)
  // Formula: UFL_m = 1.4 + (0.006 × Weight)
  // Source: INRA 2018
  const maintenance = INRA_STANDARDS.ENERGY_MAINTENANCE.BASE + 
    (INRA_STANDARDS.ENERGY_MAINTENANCE.WEIGHT_FACTOR * cow.weight)
  
  // 2. احتياجات الإنتاج (Production)
  // Formula: UFL_p = 0.44 × Milk × (1 + Fat_correction)
  // Fat correction: +15% per 1% fat above 4%
  // Source: INRA 2018
  let production = 0
  if (cow.dailyMilkProduction > 0) {
    const fatCorrection = Math.max(0, cow.milkFat - 4.0) * INRA_STANDARDS.ENERGY_PRODUCTION.FAT_CORRECTION
    const correctedMilk = cow.dailyMilkProduction * (1 + fatCorrection)
    production = correctedMilk * INRA_STANDARDS.ENERGY_PRODUCTION.PER_KG_MILK
  }
  
  // 3. احتياجات الحمل (Pregnancy)
  // Formula: UFL_preg = 1.7 for days > 190
  // Source: INRA 2018
  let pregnancy = 0
  if (cow.pregnancyStatus === "pregnant" && cow.daysPregnant && cow.daysPregnant > 190) {
    pregnancy = INRA_STANDARDS.ENERGY_PREGNANCY.LAST_2_MONTHS
  }
  
  // 4. احتياجات النمو (Growth) - للعجلات فقط
  // Formula: UFL_g = 4.6 × Daily_Gain
  // Source: INRA 2018
  let growth = 0
  if (cow.isHeifer && cow.targetDailyGain) {
    growth = INRA_STANDARDS.ENERGY_GROWTH.PER_KG_GAIN * cow.targetDailyGain
  } else if (cow.isHeifer) {
    // استخدام الزيادة الافتراضية حسب العمر
    const ageInMonths = calculateAgeInMonths(cow.birthDate)
    let targetGain = 0.6 // افتراضي
    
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
// Calculate Protein Requirements (PDI g/day)
// ==========================================

export function calculateProteinNeeds(cow: Cow): NutritionNeeds {
  // 1. احتياجات الذات (Maintenance)
  // Formula: PDI_m = 3.25 × Weight^0.75
  // Source: INRA 2018 - Metabolic weight
  const maintenance = INRA_STANDARDS.PROTEIN_MAINTENANCE.FACTOR * 
    Math.pow(cow.weight, INRA_STANDARDS.PROTEIN_MAINTENANCE.EXPONENT)
  
  // 2. احتياجات الإنتاج (Production)
  // Formula: PDI_p = 48 g/kg milk
  // Source: INRA 2018
  const production = cow.dailyMilkProduction * INRA_STANDARDS.PROTEIN_PRODUCTION.PER_KG_MILK
  
  // 3. احتياجات الحمل (Pregnancy)
  // Formula: PDI_preg = 150 g for last 2 months
  // Source: INRA 2018
  let pregnancy = 0
  if (cow.pregnancyStatus === "pregnant" && cow.daysPregnant && cow.daysPregnant > 190) {
    pregnancy = INRA_STANDARDS.PROTEIN_PREGNANCY.LAST_2_MONTHS
  }
  
  // 4. احتياجات النمو (Growth)
  // Formula: PDI_g = 270 g/kg daily gain
  // Source: INRA 2018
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
// Calculate Intake Capacity (kg DM/day)
// ==========================================

export function calculateIntakeCapacity(cow: Cow): number {
  const std = INRA_STANDARDS.INTAKE_CAPACITY

  // Heifers: simple percentage of body weight.
  if (cow.isHeifer) {
    return cow.weight * std.HEIFER_FACTOR
  }

  // Lactating cows: body weight is the base, milk yield increases intake
  // progressively. This avoids unrealistically high values such as
  // 13 + 0.9 × milk, which can predict >40 kg DM/day for high-yield cows.
  const bcsCorrection = (cow.bodyConditionScore - 3) * std.BCS_FACTOR
  const earlyLactationPenalty = Math.max(0, 60 - cow.daysInMilk) * std.DIM_PENALTY

  const rawDMI =
    (cow.weight * std.BODY_WEIGHT_FACTOR) +
    (cow.dailyMilkProduction * std.MILK_FACTOR) +
    bcsCorrection

  const correctedDMI = rawDMI * (1 - earlyLactationPenalty)
  return Math.min(std.MAX_DMI, Math.max(std.MIN_DMI, correctedDMI))
}

// متوسط قيمة الإشغال المرجّح للعليقة (UEL/kg MS) - نظام INRA لقيمة الإشغال
// كل ما زادت هذي القيمة (أعلاف بها تبن/دريس رديء كثير)، كل ما قلّت الكمية الفعلية اللي تقدر البقرة تاكلها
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

// سعة الاستهلاك الفعلية بالكيلوغرام - بعد الأخذ بعين الاعتبار تركيبة العليقة الفعلية
// intakeCapacity (بوحدة UEL تقريباً) ÷ متوسط قيمة إشغال العليقة = الكيلوغرامات الفعلية القابلة للاستهلاك
// هذا يطبّق مبدأ نظام INRA الحقيقي: عليقة "مزدحمة" (تبن/دريس رديء كثير) تحد فيزيائياً من الكمية المستهلكة
// حتى لو احتياجات الطاقة/البروتين نظرياً تحتاج كمية أكبر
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
// Calculate Mineral Requirements (g/day)
// ==========================================

export function calculateMineralNeeds(cow: Cow) {
  let calcium = 0
  let phosphorus = 0
  let magnesium = 0
  
  if (cow.isHeifer) {
    // للعجلات
    calcium = INRA_STANDARDS.MINERALS.CALCIUM.GROWTH * cow.weight
    phosphorus = INRA_STANDARDS.MINERALS.PHOSPHORUS.GROWTH * cow.weight
    magnesium = INRA_STANDARDS.MINERALS.MAGNESIUM.GROWTH * cow.weight
  } else {
    // للأبقار الحلوب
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
// Validate Ration Balance (INRA Standards)
// ==========================================

export function validateRation(
  cow: Cow,
  components: RationComponent[],
  feedLibrary: FeedIngredient[],
  headCount: number = 1
) {
  const warnings: string[] = []
  const recommendations: string[] = []
  
  // حساب الإجماليات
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
  
  // حساب الاحتياجات الفردية (لرأس واحد) - نفس معادلات INRA كما هي
  const individualEnergyNeeds = calculateEnergyNeeds(cow)
  const individualProteinNeeds = calculateProteinNeeds(cow)
  const individualIntakeCapacity = calculateIntakeCapacity(cow)
  const individualMineralNeeds = calculateMineralNeeds(cow)

  // احتياجات المجموعة الإجمالية = الاحتياج الفردي × عدد الرؤوس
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

  // اختيار مصدر الاحتياجات المستخدم فعلياً بالتقييم حسب النمط (فردي أو مجموعة)
  const targetType = headCount > 1 ? "group" : "individual"
  const energyNeeds = targetType === "group" ? groupEnergyNeeds : individualEnergyNeeds
  const proteinNeeds = targetType === "group" ? groupProteinNeeds : individualProteinNeeds
  const intakeCapacity = targetType === "group" ? groupIntakeCapacity : individualIntakeCapacity
  const mineralNeeds = targetType === "group" ? groupMineralNeeds : individualMineralNeeds

  // نظام قيمة الإشغال (UEL - Unité d'Encombrement Lait) - INRA
  // العليقة نفسها تحدد كم فعلياً تقدر البقرة تاكل: عليقة "مزدحمة" بالتبن/دريس رديء تحد الاستهلاك الفعلي
  // حتى لو احتياجات الطاقة/البروتين تحتاج كمية أكبر نظرياً
  const { actualCapacityKg: actualIntakeCapacity, dietFillValue } = calculateActualIntakeCapacity(
    intakeCapacity,
    components,
    feedLibrary
  )

  // Logs مؤقتة للتشخيص - يمكن حذفها لاحقاً بعد التأكد من صحة النتائج
  console.log("Target Type:", targetType, "- Head Count:", headCount)
  console.log("Individual Needs:", {
    energy: individualEnergyNeeds,
    protein: individualProteinNeeds,
    intakeCapacity: individualIntakeCapacity,
    minerals: individualMineralNeeds,
  })
  console.log("Group Needs:", {
    energy: groupEnergyNeeds,
    protein: groupProteinNeeds,
    intakeCapacity: groupIntakeCapacity,
    minerals: groupMineralNeeds,
  })
  console.log("Needs Used In Evaluation:", {
    energy: energyNeeds,
    protein: proteinNeeds,
    intakeCapacity,
    minerals: mineralNeeds,
  })
  console.log("Fill Value System (UEL):", { intakeCapacityUEL: intakeCapacity, dietFillValue, actualIntakeCapacity })
  
  // ==========================================
  // 1. التحقق من سعة الاستهلاك (باستخدام السعة الفعلية بعد تصحيح قيمة الإشغال)
  // ==========================================
  if (totalDM > actualIntakeCapacity * 1.1) {
    warnings.push(`⚠️ العليقة حجمها كبير جداً (${totalDM.toFixed(1)} كغ مقابل ${actualIntakeCapacity.toFixed(1)} كغ سعة فعلية)`)
    warnings.push(`⚠️ Ration trop volumineuse (${totalDM.toFixed(1)} vs ${actualIntakeCapacity.toFixed(1)} kg MS)`)
    recommendations.push("قلل الأعلاف الخشنة أو زد التركيز الطاقي / Réduire fourrages ou augmenter concentrés")
  } else if (totalDM < actualIntakeCapacity * 0.85) {
    warnings.push(`⚠️ العليقة غير مستغلة بالكامل (${totalDM.toFixed(1)} كغ مقابل ${actualIntakeCapacity.toFixed(1)} كغ سعة فعلية)`)
    recommendations.push("زد الكميات لتحسين الاستهلاك / Augmenter les quantités")
  }

  // تحذير إضافي: عليقة "مزدحمة" فيزيائياً (قيمة إشغال عالية - تبن/دريس رديء كثير)
  // حتى لو النسب أعلاه طلعت سليمة، هذا يفسّر تحديداً *ليش* ما تقدر تزيد الكمية أكثر
  if (dietFillValue > 1.15) {
    warnings.push(`⚠️ العليقة "مزدحمة" فيزيولوجياً (قيمة إشغال ${dietFillValue.toFixed(2)} UEL/كغ) - تبن/أعلاف رديئة كثيرة تحد من قدرة البقرة على الاستهلاك`)
    recommendations.push("استبدل جزء من التبن/الدريس الرديء بسيلاج أو دريس أفضل جودة / Remplacer une partie de la paille par un fourrage plus digestible")
  }
  
  // ==========================================
  // 2. التحقق من الطاقة
  // ==========================================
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
  
  // ==========================================
  // 3. التحقق من البروتين
  // ==========================================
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
  
  // ==========================================
  // 4. التحقق من الألياف (NDF)
  // ==========================================
  const ndfPercent = totalDM > 0 ? (totalNDF / totalDM) * 100 : 0
  
  if (ndfPercent < INRA_STANDARDS.FIBER.NDF_MIN) {
    warnings.push(`⚠️ ألياف قليلة جداً (${ndfPercent.toFixed(1)}% مقابل ${INRA_STANDARDS.FIBER.NDF_MIN}%) - خطر الحماض`)
    recommendations.push("زد الأعلاف الخشنة الليفية (دريس) / Augmenter fourrages fibreux")
  } else if (ndfPercent > INRA_STANDARDS.FIBER.NDF_MAX) {
    warnings.push(`⚠️ ألياف كثيرة جداً (${ndfPercent.toFixed(1)}% مقابل ${INRA_STANDARDS.FIBER.NDF_MAX}%) - يحد من الاستهلاك`)
    recommendations.push("زد نسبة المركزات / Augmenter concentrés")
  }
  
  // ==========================================
  // 5. التحقق من نسبة الأعلاف الخشنة
  // ==========================================
  if (foragePercent < INRA_STANDARDS.FIBER.FORAGE_MIN) {
    warnings.push(`⚠️ أعلاف خشنة قليلة (${foragePercent.toFixed(1)}% مقابل ${INRA_STANDARDS.FIBER.FORAGE_MIN}%) - خطر الحماض`)
    recommendations.push("زد نسبة الأعلاف الخشنة / Augmenter part de fourrages")
  }
  
  // ==========================================
  // 6. التحقق من الكالسيوم
  // ==========================================
  const caBalance = ((totalCalcium - mineralNeeds.calcium) / mineralNeeds.calcium) * 100
  
  if (caBalance < -10) {
    warnings.push(`⚠️ نقص في الكالسيوم (${totalCalcium.toFixed(1)} مقابل ${mineralNeeds.calcium.toFixed(1)} g)`)
    recommendations.push("أضف مكمل معدني أو برسيم / Ajouter CMV ou luzerne")
  }
  
  // ==========================================
  // 7. التحقق من الفوسفور
  // ==========================================
  const pBalance = ((totalPhosphorus - mineralNeeds.phosphorus) / mineralNeeds.phosphorus) * 100
  
  if (pBalance < -10) {
    warnings.push(`⚠️ نقص في الفوسفور (${totalPhosphorus.toFixed(1)} مقابل ${mineralNeeds.phosphorus.toFixed(1)} g)`)
    recommendations.push("أضف مكمل معدني / Ajouter complément minéral")
  }
  
  // ==========================================
  // 8. التحقق من نسبة Ca:P
  // ==========================================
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
    intakeCapacity: actualIntakeCapacity, // السعة الفعلية بعد تصحيح قيمة الإشغال (كغ) - هذا اللي يُقارن به عملياً
    intakeCapacityUEL: intakeCapacity, // السعة النظرية الخام بوحدة UEL (قبل تصحيح تركيبة العليقة)
    dietFillValue, // متوسط قيمة إشغال العليقة الحالية (UEL/كغ)
    mineralNeeds,
    energyBalance,
    proteinBalance,
    isBalanced,
    warnings,
    recommendations,
  }
}

// ==========================================
// توقع الإنتاج الحليبي
// Predict Milk Production
// ==========================================

export function predictMilkProduction(cow: Cow, rationQuality: number): number {
  // نموذج Wood's lactation curve
  // Wood's model: y = a × t^b × e^(-c×t)
  const a = 15  // الإنتاج الأولي
  const b = 0.2 // معدل الصعود
  const c = 0.004 // معدل الانخفاض
  
  const dim = cow.daysInMilk
  const woodCurve = a * Math.pow(dim, b) * Math.exp(-c * dim)
  
  // عوامل التصحيح
  const breedFactor = BREED_FACTORS[cow.breed as keyof typeof BREED_FACTORS]?.milkPotential || 1.0
  const bcsCorrection = 1 - Math.abs(cow.bodyConditionScore - 2.75) * 0.1
  const rationCorrection = rationQuality / 100
  const lactationCorrection = 1 - (cow.lactationNumber > 3 ? 0.05 * (cow.lactationNumber - 3) : 0)
  
  return woodCurve * breedFactor * bcsCorrection * rationCorrection * lactationCorrection
}

// ==========================================
// حساب تكلفة العليقة
// Calculate Ration Cost
// ==========================================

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

// ==========================================
// حساب كفاءة التحويل الغذائي
// Calculate Feed Efficiency
// ==========================================

export function calculateFeedEfficiency(milkProduction: number, dmIntake: number): number {
  return dmIntake > 0 ? milkProduction / dmIntake : 0
}

// ==========================================
// تحسين العليقة تلقائياً
// Automatic Ration Optimization
// ==========================================

export function optimizeRation(
  cow: Cow,
  feedLibrary: FeedIngredient[],
  maxCost: number = Infinity
): RationComponent[] {
  const energyNeeds = calculateEnergyNeeds(cow)
  const proteinNeeds = calculateProteinNeeds(cow)
  const intakeCapacity = calculateIntakeCapacity(cow)
  
  const optimized: RationComponent[] = []
  
  // 1. قاعدة من الأعلاف الخشنة (60-70%)
  const forageDM = intakeCapacity * 0.65
  const mainForage = feedLibrary.find(f => f.type === "forage" && f.ufl > 0.8)
  if (mainForage) {
    optimized.push({
      ingredientId: mainForage.id,
      quantity: forageDM,
    })
  }
  
  // 2. مكمل بروتيني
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
  
  // 3. مكمل طاقي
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
  
  // 4. مكمل معدني (100-150g)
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
// دوال مساعدة
// ==========================================
// حساب احتياجات الأعلاف للعجول (الوهو)
// CALF NUTRITION CALCULATIONS
// Separate from dairy cow calculations - does not affect existing cow features
// ==========================================

/**
 * Calculate age in days from birth date
 * Automatic calculation of current age from date of birth
 */
export function calculateCalfAgeInDays(birthDate: string): number {
  const birth = new Date(birthDate)
  const now = new Date()
  const diffMs = now.getTime() - birth.getTime()
  if (diffMs < 0) return 0
  return Math.floor(diffMs / (1000 * 60 * 60 * 24))
}

/**
 * Get target daily gain based on age (from DEFAULT_CALF_SETTINGS)
 */
export function getTargetDailyGainByAge(ageInDays: number): number {
  for (const setting of DEFAULT_CALF_SETTINGS.TARGET_ADG_BY_AGE) {
    if (ageInDays <= setting.maxAgeDays) return setting.target
  }
  return 0.3
}

/**
 * Get target weight for a breed at 365 days (from DEFAULT_CALF_SETTINGS)
 */
export function getTargetWeightByBreed(breed: string): number {
  const breedFactors = CALF_STANDARDS.INRA2018.BREED_FACTORS as Record<string, number>
  const baseTarget = DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D[
    breed as keyof typeof DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D
  ]
  if (baseTarget) return baseTarget

  // Fallback: use Holstein target with breed factor
  const breedFactor = breedFactors[breed] || 1.0
  return DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D["Holstein"] * breedFactor
}

/**
 * Calculate calf energy requirements (UFL/jour)
 * Separates maintenance and growth needs (Besoin de croissance)
 */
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

/**
 * Calculate calf protein requirements (g PDI/jour)
 * Separates maintenance and growth needs
 */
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

/**
 * Calculate calf mineral requirements (g/jour)
 * Includes special colostrum period adjustment for first 3 days of life
 */
export function calculateCalfMineralNeeds(calf: Calf): {
  calcium: number
  phosphorus: number
  magnesium: number
} {
  const std = CALF_STANDARDS[calf.nutritionStandard]
  const weightFactor = Math.pow(calf.currentWeight, 0.75)
  const ageInDays = calculateCalfAgeInDays(calf.birthDate)

  // Colostrum period: first 3 days of life (72 hours)
  const isColostrumPeriod = ageInDays <= 3

  const calcium = isColostrumPeriod
    ? std.MINERALS.CALCIUM.COLOSTRUM_DAYS
    : std.MINERALS.CALCIUM.MAINTENANCE * weightFactor + std.MINERALS.CALCIUM.GROWTH * calf.targetDailyGain

  const phosphorus = std.MINERALS.PHOSPHORUS.MAINTENANCE * weightFactor +
    std.MINERALS.PHOSPHORUS.GROWTH * calf.targetDailyGain

  const magnesium = std.MINERALS.MAGNESIUM.BASE + std.MINERALS.MAGNESIUM.GROWTH * calf.targetDailyGain

  return { calcium, phosphorus, magnesium }
}

/**
 * Calculate estimated dry matter intake capacity (kg MS/jour)
 * Conservative estimate: 2.5-3.0% of body weight as dry matter
 */
export function calculateCalfIntakeCapacity(calf: Calf): number {
  const std = CALF_STANDARDS[calf.nutritionStandard]
  const estimated = calf.currentWeight * std.INTAKE.DM_FACTOR
  return Math.max(estimated, 2) // Minimum 2 kg DM/day for very young calves
}

/**
 * Calculate current average daily gain (ADG) from weight history
 */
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

/**
 * Analyze calf growth and generate alerts/recommendations
 */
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

  // Growth rate alert
  if (currentADG > 0 && currentADG < targetADG * 0.8) {
    alerts.push({
      type: "warning",
      category: "growth",
      message: `Taux de croissance faible: ${currentADG.toFixed(2)} kg/jour (objectif: ${targetADG.toFixed(2)} kg/jour)`,
    })
    recommendations.push("Vérifier l'apport lacté et la qualité de l'aliment de démarrage")
  }

  // Weight below target alert
  if (calf.currentWeight < calf.targetWeight * 0.95) {
    alerts.push({
      type: "warning",
      category: "weight",
      message: `Poids inférieur à l'objectif: ${calf.currentWeight.toFixed(1)} kg vs ${calf.targetWeight.toFixed(1)} kg cible`,
    })
    recommendations.push("Augmenter progressivement l'apport lacté ou la concentration de l'aliment de démarrage")
  }

  // Missing weight records alert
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

  // Health status alert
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

/**
 * Validate calf data for form submission
 */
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

/**
 * Get the display name for a nutrition standard
 */
export function getNutritionStandardLabel(standard: NutritionStandard): string {
  return standard === "INRA2018" ? "INRA 2018" : "NRC 2001"
}
