import type {
  Cow,
  FeedIngredient,
  RationComponent,
  NutritionNeeds,
  Calf,
  CalfGrowthAnalysis,
  NutritionStandard,
} from "@/types"
import {
  CALF_STANDARDS,
  DEFAULT_CALF_SETTINGS,
  INRA_STANDARDS,
  BREED_FACTORS,
} from "./constants"

// ==========================================
// تصنيف الحيوان مع دعم البيانات القديمة
// ==========================================

export function isHeiferAnimal(cow: Cow): boolean {
  if (cow.animalCategory) return cow.animalCategory === "heifer"
  return cow.isHeifer === true
}

export function isDryCowAnimal(cow: Cow): boolean {
  if (cow.animalCategory) return cow.animalCategory === "dryCow"
  return cow.pregnancyStatus === "dry"
}

export function isLactatingCowAnimal(cow: Cow): boolean {
  if (cow.animalCategory) return cow.animalCategory === "lactatingCow"
  return !isHeiferAnimal(cow) && cow.pregnancyStatus !== "dry"
}

// ==========================================
// حساب العمر بالأشهر من تاريخ الميلاد
// ==========================================

function calculateAgeInMonths(birthDate: string): number {
  if (!birthDate) return 0
  const birth = new Date(`${birthDate}T00:00:00`)
  const now = new Date()
  if (Number.isNaN(birth.getTime())) return 0

  let months = (now.getFullYear() - birth.getFullYear()) * 12
  months += now.getMonth() - birth.getMonth()
  if (now.getDate() < birth.getDate()) {
    months -= 1
  }
  return Math.max(0, months)
}

// ==========================================
// حساب الزيادة اليومية المستهدفة للعجلة
// ==========================================

function getHeiferTargetDailyGain(cow: Cow): number {
  if (cow.targetDailyGain && cow.targetDailyGain > 0) return cow.targetDailyGain
  const ageInMonths = calculateAgeInMonths(cow.birthDate)
  if (ageInMonths < 6) return INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["0-6"]
  if (ageInMonths < 12) return INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["6-12"]
  return INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["12-24"]
}

// ==========================================
// حساب أيام الحمل ديناميكيًا (مع معالجة التأخر)
// ==========================================

export function calculateDaysPregnant(calvingDate?: string): number | undefined {
  if (!calvingDate) return undefined
  const calving = new Date(`${calvingDate}T00:00:00`)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  
  if (Number.isNaN(calving.getTime())) return undefined

  const diffTime = calving.getTime() - today.getTime()
  const daysUntilCalving = Math.ceil(diffTime / 86_400_000)
  const daysPregnant = 285 - daysUntilCalving

  // يسمح بالوصول حتى 300 يوم لإظهار حالة "التأخر عن الولادة"
  return Math.max(0, Math.min(300, daysPregnant))
}

export function getEffectiveDaysPregnant(cow: Cow): number | undefined {
  if (cow.pregnancyStatus !== "pregnant") return undefined
  if (cow.calvingDate) return calculateDaysPregnant(cow.calvingDate)
  return cow.daysPregnant
}

// ==========================================
// حساب احتياجات الطاقة UFL/يوم
// ==========================================

export function calculateEnergyNeeds(cow: Cow): NutritionNeeds {
  const isHeifer = isHeiferAnimal(cow)
  const isDryCow = isDryCowAnimal(cow)
  const effectiveDaysPregnant = getEffectiveDaysPregnant(cow)

  const maintenance = INRA_STANDARDS.ENERGY_MAINTENANCE.BASE + INRA_STANDARDS.ENERGY_MAINTENANCE.WEIGHT_FACTOR * cow.weight
  let production = 0

  if (!isHeifer && !isDryCow && cow.dailyMilkProduction > 0) {
    const fatCorrection = Math.max(0, cow.milkFat - 4) * INRA_STANDARDS.ENERGY_PRODUCTION.FAT_CORRECTION
    const correctedMilk = cow.dailyMilkProduction * (1 + fatCorrection)
    production = correctedMilk * INRA_STANDARDS.ENERGY_PRODUCTION.PER_KG_MILK
  }

  let pregnancy = 0
  if (cow.pregnancyStatus === "pregnant" && effectiveDaysPregnant !== undefined && effectiveDaysPregnant > 190) {
    pregnancy = INRA_STANDARDS.ENERGY_PREGNANCY.LAST_2_MONTHS
  }

  let growth = 0
  if (isHeifer) {
    growth = INRA_STANDARDS.ENERGY_GROWTH.PER_KG_GAIN * getHeiferTargetDailyGain(cow)
  }

  const total = maintenance + production + pregnancy + growth
  return { maintenance, production, pregnancy, growth, total }
}

// ==========================================
// حساب احتياجات البروتين PDI غرام/يوم
// ==========================================

export function calculateProteinNeeds(cow: Cow): NutritionNeeds {
  const isHeifer = isHeiferAnimal(cow)
  const isDryCow = isDryCowAnimal(cow)
  const effectiveDaysPregnant = getEffectiveDaysPregnant(cow)

  const maintenance = INRA_STANDARDS.PROTEIN_MAINTENANCE.FACTOR * Math.pow(cow.weight, INRA_STANDARDS.PROTEIN_MAINTENANCE.EXPONENT)
  
  const production = !isHeifer && !isDryCow && cow.dailyMilkProduction > 0
      ? cow.dailyMilkProduction * INRA_STANDARDS.PROTEIN_PRODUCTION.PER_KG_MILK
      : 0

  let pregnancy = 0
  if (cow.pregnancyStatus === "pregnant" && effectiveDaysPregnant !== undefined && effectiveDaysPregnant > 190) {
    pregnancy = INRA_STANDARDS.PROTEIN_PREGNANCY.LAST_2_MONTHS
  }

  let growth = 0
  if (isHeifer) {
    growth = INRA_STANDARDS.PROTEIN_GROWTH.PER_KG_GAIN * getHeiferTargetDailyGain(cow)
  }

  const total = maintenance + production + pregnancy + growth
  return { maintenance, production, pregnancy, growth, total }
}

// ==========================================
// حساب سعة الاستهلاك كغ مادة جافة/يوم
// ==========================================

export function calculateIntakeCapacity(cow: Cow): number {
  const standard = INRA_STANDARDS.INTAKE_CAPACITY
  const isHeifer = isHeiferAnimal(cow)
  const isDryCow = isDryCowAnimal(cow)

  if (isHeifer) {
    return cow.weight * standard.HEIFER_FACTOR
  }

  const bodyConditionCorrection = (cow.bodyConditionScore - 3) * standard.BCS_FACTOR
  const milkProduction = isDryCow ? 0 : Math.max(0, cow.dailyMilkProduction)
  const earlyLactationPenalty = isDryCow ? 0 : Math.max(0, 60 - cow.daysInMilk) * standard.DIM_PENALTY

  const rawDryMatterIntake = cow.weight * standard.BODY_WEIGHT_FACTOR + milkProduction * standard.MILK_FACTOR + bodyConditionCorrection
  const correctedDryMatterIntake = rawDryMatterIntake * (1 - earlyLactationPenalty)

  return Math.min(standard.MAX_DMI, Math.max(standard.MIN_DMI, correctedDryMatterIntake))
}

// ==========================================
// حساب احتياجات المعادن غرام/يوم
// ==========================================

export function calculateMineralNeeds(cow: Cow) {
  const isHeifer = isHeiferAnimal(cow)
  const isDryCow = isDryCowAnimal(cow)

  let calcium = 0
  let phosphorus = 0
  let magnesium = 0

  if (isHeifer) {
    calcium = INRA_STANDARDS.MINERALS.CALCIUM.GROWTH * cow.weight
    phosphorus = INRA_STANDARDS.MINERALS.PHOSPHORUS.GROWTH * cow.weight
    magnesium = INRA_STANDARDS.MINERALS.MAGNESIUM.GROWTH * cow.weight
  } else {
    const milkProduction = isDryCow ? 0 : Math.max(0, cow.dailyMilkProduction)
    calcium = INRA_STANDARDS.MINERALS.CALCIUM.MAINTENANCE * cow.weight + INRA_STANDARDS.MINERALS.CALCIUM.PRODUCTION * milkProduction
    phosphorus = INRA_STANDARDS.MINERALS.PHOSPHORUS.MAINTENANCE * cow.weight + INRA_STANDARDS.MINERALS.PHOSPHORUS.PRODUCTION * milkProduction
    magnesium = INRA_STANDARDS.MINERALS.MAGNESIUM.MIN + INRA_STANDARDS.MINERALS.MAGNESIUM.PRODUCTION * milkProduction
  }

  return { calcium, phosphorus, magnesium }
}

// ==========================================
// التجميع الدقيق لاحتياجات المجموعة
// ==========================================

export function getAggregateNeeds(cows: Cow[]) {
  let energy = { maintenance: 0, production: 0, pregnancy: 0, growth: 0, total: 0 }
  let protein = { maintenance: 0, production: 0, pregnancy: 0, growth: 0, total: 0 }
  let minerals = { calcium: 0, phosphorus: 0, magnesium: 0 }
  let intakeCapacity = 0

  if (!cows || cows.length === 0) return { energy, protein, minerals, intakeCapacity }

  cows.forEach(cow => {
    const e = calculateEnergyNeeds(cow)
    energy.maintenance += e.maintenance
    energy.production += e.production
    energy.pregnancy += e.pregnancy
    energy.growth += e.growth
    energy.total += e.total

    const p = calculateProteinNeeds(cow)
    protein.maintenance += p.maintenance
    protein.production += p.production
    protein.pregnancy += p.pregnancy
    protein.growth += p.growth
    protein.total += p.total

    const m = calculateMineralNeeds(cow)
    minerals.calcium += m.calcium
    minerals.phosphorus += m.phosphorus
    minerals.magnesium += m.magnesium

    intakeCapacity += calculateIntakeCapacity(cow)
  })

  return { energy, protein, minerals, intakeCapacity }
}

// ==========================================
// حساب قيمة إشغال العليقة والسعة الفعلية
// ==========================================

export function calculateDietFillValue(components: RationComponent[], feedLibrary: FeedIngredient[]): number {
  let totalDryMatter = 0
  let totalFill = 0

  components.forEach((component) => {
    const ingredient = feedLibrary.find((feed) => feed.id === component.ingredientId)
    if (!ingredient) return
    const fillValue = ingredient.fillValue ?? (ingredient.type === "forage" ? 1 : ingredient.type === "concentrate" ? 0.85 : 0.05)
    totalDryMatter += component.quantity
    totalFill += component.quantity * fillValue
  })

  return totalDryMatter > 0 ? totalFill / totalDryMatter : 1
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
// التحقق من توازن العليقة (دعم الأفراد والمجموعات)
// ==========================================

export function validateRation(
  targetCows: Cow[],
  components: RationComponent[],
  feedLibrary: FeedIngredient[]
) {
  const warnings: string[] = []
  const recommendations: string[] = []

  let totalDM = 0
  let totalUFL = 0
  let totalPDI = 0
  let totalNDF = 0
  let totalCalcium = 0
  let totalPhosphorus = 0
  let forageDryMatter = 0

  components.forEach((component) => {
    const ingredient = feedLibrary.find((feed) => feed.id === component.ingredientId)
    if (!ingredient) return

    const dryMatterIntake = Math.max(0, component.quantity)
    totalDM += dryMatterIntake
    totalUFL += dryMatterIntake * ingredient.ufl
    totalPDI += dryMatterIntake * ingredient.digestibleProtein
    totalNDF += dryMatterIntake * ingredient.ndf / 100
    totalCalcium += dryMatterIntake * ingredient.calcium
    totalPhosphorus += dryMatterIntake * ingredient.phosphorus

    if (ingredient.type === "forage") forageDryMatter += dryMatterIntake
  })

  const foragePercent = totalDM > 0 ? (forageDryMatter / totalDM) * 100 : 0
  const { energy: energyNeeds, protein: proteinNeeds, minerals: mineralNeeds, intakeCapacity: theoreticalIntakeCapacity } = getAggregateNeeds(targetCows)

  const { actualCapacityKg: actualIntakeCapacity, dietFillValue } = calculateActualIntakeCapacity(
    theoreticalIntakeCapacity,
    components,
    feedLibrary
  )

  if (totalDM > actualIntakeCapacity * 1.1) {
    warnings.push(`⚠️ العليقة حجمها كبير جداً (${totalDM.toFixed(1)} كغ مقابل ${actualIntakeCapacity.toFixed(1)} كغ سعة فعلية)`)
    recommendations.push("قلل الأعلاف الخشنة أو زد التركيز الطاقي / Réduire les fourrages ou augmenter les concentrés")
  } else if (totalDM < actualIntakeCapacity * 0.85) {
    warnings.push(`⚠️ العليقة غير مستغلة بالكامل (${totalDM.toFixed(1)} كغ مقابل ${actualIntakeCapacity.toFixed(1)} كغ سعة فعلية)`)
    recommendations.push("زد الكميات لتحسين الاستهلاك / Augmenter les quantités")
  }

  if (dietFillValue > 1.15) {
    warnings.push(`⚠️ العليقة مزدحمة فيزيولوجياً (قيمة إشغال ${dietFillValue.toFixed(2)} UEL/كغ)`)
    recommendations.push("استبدل جزءاً من التبن أو الدريس الرديء بعلف أكثر قابلية للهضم")
  }

  const energyBalance = energyNeeds.total > 0 ? ((totalUFL - energyNeeds.total) / energyNeeds.total) * 100 : 0
  if (energyBalance < -5) {
    warnings.push(`⚠️ نقص في الطاقة ${Math.abs(energyBalance).toFixed(1)}% (${totalUFL.toFixed(1)} مقابل ${energyNeeds.total.toFixed(1)} UFL)`)
    recommendations.push("زد المركزات الطاقية مثل الذرة أو الشعير")
  } else if (energyBalance > 10) {
    warnings.push(`⚠️ فائض في الطاقة ${energyBalance.toFixed(1)}%`)
    recommendations.push("قلل المركزات أو زد الأعلاف الخشنة")
  }

  const proteinBalance = proteinNeeds.total > 0 ? ((totalPDI - proteinNeeds.total) / proteinNeeds.total) * 100 : 0
  if (proteinBalance < -5) {
    warnings.push(`⚠️ نقص في البروتين ${Math.abs(proteinBalance).toFixed(1)}% (${totalPDI.toFixed(0)} مقابل ${proteinNeeds.total.toFixed(0)} g PDI)`)
    recommendations.push("أضف كسبة الصويا أو البرسيم")
  } else if (proteinBalance > 15) {
    warnings.push(`⚠️ فائض في البروتين ${proteinBalance.toFixed(1)}%`)
    recommendations.push("قلل البروتين لتقليل التكلفة")
  }

  const ndfPercent = totalDM > 0 ? (totalNDF / totalDM) * 100 : 0
  if (ndfPercent < INRA_STANDARDS.FIBER.NDF_MIN) {
    warnings.push(`⚠️ ألياف قليلة جداً (${ndfPercent.toFixed(1)}% مقابل ${INRA_STANDARDS.FIBER.NDF_MIN}%)`)
    recommendations.push("زد الأعلاف الخشنة الليفية")
  } else if (ndfPercent > INRA_STANDARDS.FIBER.NDF_MAX) {
    warnings.push(`⚠️ ألياف كثيرة جداً (${ndfPercent.toFixed(1)}% مقابل ${INRA_STANDARDS.FIBER.NDF_MAX}%)`)
    recommendations.push("زد التركيز الغذائي تدريجياً")
  }

  if (foragePercent < INRA_STANDARDS.FIBER.FORAGE_MIN) {
    warnings.push(`⚠️ أعلاف خشنة قليلة (${foragePercent.toFixed(1)}% مقابل ${INRA_STANDARDS.FIBER.FORAGE_MIN}%)`)
    recommendations.push("زد نسبة الأعلاف الخشنة")
  }

  const calciumBalance = mineralNeeds.calcium > 0 ? ((totalCalcium - mineralNeeds.calcium) / mineralNeeds.calcium) * 100 : 0
  if (calciumBalance < -10) {
    warnings.push(`⚠️ نقص في الكالسيوم (${totalCalcium.toFixed(1)} مقابل ${mineralNeeds.calcium.toFixed(1)} g)`)
  }

  const phosphorusBalance = mineralNeeds.phosphorus > 0 ? ((totalPhosphorus - mineralNeeds.phosphorus) / mineralNeeds.phosphorus) * 100 : 0
  if (phosphorusBalance < -10) {
    warnings.push(`⚠️ نقص في الفوسفور (${totalPhosphorus.toFixed(1)} مقابل ${mineralNeeds.phosphorus.toFixed(1)} g)`)
  }

  const calciumToPhosphorus = totalPhosphorus > 0 ? totalCalcium / totalPhosphorus : 0
  if (totalPhosphorus > 0 && (calciumToPhosphorus < INRA_STANDARDS.MINERALS.RATIOS.CA_TO_P_MIN || calciumToPhosphorus > INRA_STANDARDS.MINERALS.RATIOS.CA_TO_P_MAX)) {
    warnings.push(`⚠️ نسبة Ca:P غير متوازنة (${calciumToPhosphorus.toFixed(2)} مقابل المثلى ${INRA_STANDARDS.MINERALS.RATIOS.CA_TO_P_OPTIMAL})`)
  }

  return {
    totalDM, totalUFL, totalPDI, totalNDF: ndfPercent, totalCalcium, totalPhosphorus, foragePercent,
    energyNeeds, proteinNeeds, intakeCapacity: actualIntakeCapacity, intakeCapacityUEL: theoreticalIntakeCapacity,
    dietFillValue, mineralNeeds, energyBalance, proteinBalance, isBalanced: warnings.length === 0, warnings, recommendations,
  }
}

// ==========================================
// التحسين الذكي للعليقة مع اختيار دقيق للمعادن
// ==========================================

export function optimizeRation(
  targetCows: Cow[],
  feedLibrary: FeedIngredient[],
  maxCost: number = Infinity
): RationComponent[] {
  const { energy: energyNeeds, protein: proteinNeeds, minerals: mineralNeeds, intakeCapacity } = getAggregateNeeds(targetCows)
  const optimized: RationComponent[] = []
  
  const availableFeeds = feedLibrary.filter((feed) => feed.availability > 0 && feed.price >= 0)
  if (availableFeeds.length === 0 || targetCows.length === 0) return optimized

  // 1. الأعلاف الخشنة
  const forageDryMatter = intakeCapacity * 0.65
  const mainForage = availableFeeds.filter(f => f.type === "forage" && f.ufl > 0.8).sort((a, b) => b.ufl - a.ufl)[0]
  if (mainForage) {
    optimized.push({ ingredientId: mainForage.id, quantity: Math.min(forageDryMatter, mainForage.availability) })
  }

  // 2. مكمل بروتيني
  const currentProtein = mainForage ? mainForage.digestibleProtein * Math.min(forageDryMatter, mainForage.availability) : 0
  const proteinDeficit = proteinNeeds.total - currentProtein
  if (proteinDeficit > 0) {
    const proteinSource = availableFeeds.filter(f => f.type === "concentrate" && f.digestibleProtein > 200).sort((a, b) => b.digestibleProtein - a.digestibleProtein)[0]
    if (proteinSource) {
      const proteinQuantity = Math.min(proteinDeficit / proteinSource.digestibleProtein, intakeCapacity * 0.2, proteinSource.availability)
      if (proteinQuantity > 0) optimized.push({ ingredientId: proteinSource.id, quantity: proteinQuantity })
    }
  }

  // 3. مكمل طاقي
  const currentEnergy = optimized.reduce((total, comp) => total + (availableFeeds.find(f => f.id === comp.ingredientId)?.ufl || 0) * comp.quantity, 0)
  const energyDeficit = energyNeeds.total - currentEnergy
  if (energyDeficit > 0) {
    const energySource = availableFeeds.filter(f => f.type === "concentrate" && f.ufl > 1.1 && f.digestibleProtein < 100).sort((a, b) => b.ufl - a.ufl)[0]
    if (energySource) {
      const energyQuantity = Math.min(energyDeficit / energySource.ufl, intakeCapacity * 0.15, energySource.availability)
      if (energyQuantity > 0) optimized.push({ ingredientId: energySource.id, quantity: energyQuantity })
    }
  }

  // 4. اختيار المكمل المعدني حسب العجز الفعلي
  const currentCa = optimized.reduce((sum, comp) => sum + (availableFeeds.find(f => f.id === comp.ingredientId)?.calcium || 0) * comp.quantity, 0)
  const currentP = optimized.reduce((sum, comp) => sum + (availableFeeds.find(f => f.id === comp.ingredientId)?.phosphorus || 0) * comp.quantity, 0)
  
  const caDeficit = mineralNeeds.calcium - currentCa
  const pDeficit = mineralNeeds.phosphorus - currentP

  if (caDeficit > 0 || pDeficit > 0) {
    const minerals = availableFeeds.filter(f => f.type === "mineral")
    if (minerals.length > 0) {
      const caRatio = caDeficit > 0 ? caDeficit / mineralNeeds.calcium : 0
      const pRatio = pDeficit > 0 ? pDeficit / mineralNeeds.phosphorus : 0
      
      const selectedMineral = pRatio > caRatio 
        ? [...minerals].sort((a, b) => b.phosphorus - a.phosphorus)[0] 
        : [...minerals].sort((a, b) => b.calcium - a.calcium)[0]

      const targetQuantity = Math.max(
        caDeficit > 0 && selectedMineral.calcium > 0 ? caDeficit / selectedMineral.calcium : 0,
        pDeficit > 0 && selectedMineral.phosphorus > 0 ? pDeficit / selectedMineral.phosphorus : 0
      )
      
      const finalMineralQuantity = Math.min(targetQuantity, 0.15 * targetCows.length, selectedMineral.availability)
      if (finalMineralQuantity > 0.01) {
        optimized.push({ ingredientId: selectedMineral.id, quantity: finalMineralQuantity })
      }
    }
  }

  // 5. التحقق وتصحيح التجاوز الفيزيائي
  const validation = validateRation(targetCows, optimized, availableFeeds)
  if (validation.totalDM > validation.intakeCapacity && validation.intakeCapacity > 0) {
    const scale = validation.intakeCapacity / validation.totalDM
    optimized.forEach(comp => comp.quantity *= scale)
  }

  return optimized
}

// ==========================================
// حسابات العجول الدقيقة (تم إصلاح مضاعفة المعادن وتنبيهات الأوزان)
// ==========================================

export function calculateCalfAgeInDays(birthDate: string): number {
  const birth = new Date(birthDate)
  const now = new Date()
  const diffMs = now.getTime() - birth.getTime()
  if (Number.isNaN(birth.getTime()) || diffMs < 0) return 0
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
  const baseTarget = DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D[breed as keyof typeof DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D]
  if (baseTarget) return baseTarget
  const breedFactor = breedFactors[breed] ?? 1
  return DEFAULT_CALF_SETTINGS.TARGET_WEIGHT_365D.Holstein * breedFactor
}

export function calculateCalfEnergyNeeds(calf: Calf) {
  const std = CALF_STANDARDS[calf.nutritionStandard]
  const weightFactor = Math.pow(Math.max(0, calf.currentWeight), 0.75)
  const maintenance = std.ENERGY.MAINTENANCE_BASE * weightFactor
  const growth = std.ENERGY.GROWTH_FACTOR * Math.max(0, calf.targetDailyGain)
  return { maintenance, growth, total: maintenance + growth }
}

export function calculateCalfProteinNeeds(calf: Calf) {
  const std = CALF_STANDARDS[calf.nutritionStandard]
  const weightFactor = Math.pow(Math.max(0, calf.currentWeight), 0.75)
  const maintenance = std.PROTEIN.MAINTENANCE_FACTOR * weightFactor
  const growth = std.PROTEIN.GROWTH_FACTOR * Math.max(0, calf.targetDailyGain)
  return { maintenance, growth, total: maintenance + growth }
}

export function calculateCalfMineralNeeds(calf: Calf) {
  const std = CALF_STANDARDS[calf.nutritionStandard]
  const weightFactor = Math.pow(Math.max(0, calf.currentWeight), 0.75)
  const ageInDays = calculateCalfAgeInDays(calf.birthDate)
  const isColostrumPeriod = ageInDays <= 3

  const maintenanceCalcium = isColostrumPeriod ? std.MINERALS.CALCIUM.COLOSTRUM_DAYS : std.MINERALS.CALCIUM.MAINTENANCE * weightFactor
  const growthCalcium = std.MINERALS.CALCIUM.GROWTH * Math.max(0, calf.targetDailyGain)
  
  const maintenancePhosphorus = std.MINERALS.PHOSPHORUS.MAINTENANCE * weightFactor
  const growthPhosphorus = std.MINERALS.PHOSPHORUS.GROWTH * Math.max(0, calf.targetDailyGain)
  
  const maintenanceMagnesium = std.MINERALS.MAGNESIUM.BASE
  const growthMagnesium = std.MINERALS.MAGNESIUM.GROWTH * Math.max(0, calf.targetDailyGain)

  return {
    maintenance: { calcium: maintenanceCalcium, phosphorus: maintenancePhosphorus, magnesium: maintenanceMagnesium },
    growth: { calcium: growthCalcium, phosphorus: growthPhosphorus, magnesium: growthMagnesium },
    total: {
      calcium: maintenanceCalcium + growthCalcium,
      phosphorus: maintenancePhosphorus + growthPhosphorus,
      magnesium: maintenanceMagnesium + growthMagnesium
    }
  }
}

export function calculateCalfIntakeCapacity(calf: Calf): number {
  const standard = CALF_STANDARDS[calf.nutritionStandard]
  return Math.max(Math.max(0, calf.currentWeight) * standard.INTAKE.DM_FACTOR, 2)
}

export function calculateCurrentADG(calf: Calf): number {
  const history = calf.weightHistory ?? []
  if (history.length < 2) return 0
  const sorted = [...history].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  const firstDate = new Date(sorted[0].date)
  const lastDate = new Date(sorted[sorted.length - 1].date)
  const diffDays = (lastDate.getTime() - firstDate.getTime()) / 86400000
  if (diffDays <= 0) return 0
  return (sorted[sorted.length - 1].weight - sorted[0].weight) / diffDays
}

export function analyzeCalfGrowth(calf: Calf): CalfGrowthAnalysis {
  const ageInDays = calculateCalfAgeInDays(calf.birthDate)
  const energyNeeds = calculateCalfEnergyNeeds(calf)
  const proteinNeeds = calculateCalfProteinNeeds(calf)
  const mineralNeeds = calculateCalfMineralNeeds(calf)
  const intakeCapacity = calculateCalfIntakeCapacity(calf)
  const currentADG = calculateCurrentADG(calf)
  const targetADG = Math.max(0, calf.targetDailyGain)
  const weightProgress = calf.targetWeight > 0 ? (calf.currentWeight / calf.targetWeight) * 100 : 0

  const alerts: CalfGrowthAnalysis["alerts"] = []
  const recommendations: string[] = []

  if (currentADG > 0 && currentADG < targetADG * 0.8) {
    alerts.push({ type: "warning", category: "growth", message: `Taux de croissance faible: ${currentADG.toFixed(2)} kg/jour (objectif: ${targetADG.toFixed(2)} kg/jour)` })
    recommendations.push("Vérifier l'apport lacté et la qualité de l'aliment de démarrage")
  }

  const expectedWeight = (calf.birthWeight || 40) + (ageInDays * targetADG)
  if (calf.currentWeight < expectedWeight * 0.95) {
    alerts.push({ type: "warning", category: "weight", message: `Poids inférieur à l'attendu: ${calf.currentWeight.toFixed(1)} kg vs ${expectedWeight.toFixed(1)} kg attendu` })
    recommendations.push("Augmenter progressivement l'apport lacté ou la concentration de l'aliment")
  }

  const weightHistory = calf.weightHistory ?? []
  const lastRecord = weightHistory.length > 0 ? [...weightHistory].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0] : null
  const daysSinceLastRecord = lastRecord ? (Date.now() - new Date(lastRecord.date).getTime()) / 86400000 : Infinity

  if (!lastRecord || daysSinceLastRecord > 7) {
    alerts.push({ type: "info", category: "weight", message: "Pas de pesée récente enregistrée (> 7 jours)" })
    recommendations.push("Enregistrer le poids actuel pour suivre la croissance")
  }

  if (calf.healthStatus !== "healthy") {
    alerts.push({ type: calf.healthStatus === "critical" ? "critical" : "warning", category: "health", message: `État de santé: ${calf.healthStatus}` })
    recommendations.push("Consulter un vétérinaire pour un examen de santé")
  }

  return {
    calf, ageInDays, currentADG, targetADG, weightProgress,
    maintenance: { energy: energyNeeds.maintenance, protein: proteinNeeds.maintenance, calcium: mineralNeeds.maintenance.calcium, phosphorus: mineralNeeds.maintenance.phosphorus },
    growth: { energy: energyNeeds.growth, protein: proteinNeeds.growth, calcium: mineralNeeds.growth.calcium, phosphorus: mineralNeeds.growth.phosphorus },
    totals: { energy: energyNeeds.total, protein: proteinNeeds.total, calcium: mineralNeeds.total.calcium, phosphorus: mineralNeeds.total.phosphorus, estimatedDMI: intakeCapacity },
    alerts, recommendations,
  }
}

export function validateCalfData(calf: Calf): string[] {
  const errors: string[] = []
  if (!calf.name?.trim()) errors.push("Le nom du veau est obligatoire")
  if (!calf.breed?.trim()) errors.push("La race est obligatoire")
  if (!calf.birthDate) errors.push("La date de naissance est obligatoire")
  if (!(calf.birthWeight > 0)) errors.push("Le poids de naissance doit être supérieur à 0")
  if (!(calf.currentWeight > 0)) errors.push("Le poids actuel doit être supérieur à 0")
  if (!(calf.targetWeight > calf.currentWeight)) errors.push("Le poids cible doit être supérieur au poids actuel")
  if (!(calf.targetDailyGain > 0)) errors.push("Le gain quotidien cible doit être supérieur à 0")
  if (!calf.nutritionStandard) errors.push("La méthode de référence est obligatoire")
  return errors
}

export function getNutritionStandardLabel(standard: NutritionStandard): string {
  return standard === "INRA2018" ? "INRA 2018" : "NRC 2001"
}

// ==========================================
// وظائف أخرى للتكلفة والطباعة
// ==========================================

export function calculateFeedEfficiency(milkProduction: number, dryMatterIntake: number): number {
  if (dryMatterIntake <= 0) return 0
  return Math.max(0, milkProduction) / dryMatterIntake
}

export function predictMilkProduction(cow: Cow, rationQuality: number): number {
  if (isHeiferAnimal(cow) || isDryCowAnimal(cow)) return 0
  const a = 15, b = 0.2, c = 0.004
  const daysInMilk = Math.max(1, cow.daysInMilk)
  const woodCurve = a * Math.pow(daysInMilk, b) * Math.exp(-c * daysInMilk)
  const breedFactor = BREED_FACTORS[cow.breed as keyof typeof BREED_FACTORS]?.milkPotential ?? 1
  const bodyConditionCorrection = Math.max(0, 1 - Math.abs(cow.bodyConditionScore - 2.75) * 0.1)
  const rationCorrection = Math.max(0, rationQuality) / 100
  const lactationCorrection = 1 - (cow.lactationNumber > 3 ? 0.05 * (cow.lactationNumber - 3) : 0)
  return Math.max(0, woodCurve * breedFactor * bodyConditionCorrection * rationCorrection * Math.max(0, lactationCorrection))
}
