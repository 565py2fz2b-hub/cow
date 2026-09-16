import type { Cow, NutritionNeeds } from "@/types"
import { INRA_STANDARDS } from "@/data/nutrition"
import { getSafeNumber, getSafeNonNegativeNumber, clampNumber } from "./numeric"
import { calculateCowAgeInMonths } from "./dates"
import { 
  isHeiferAnimal, 
  isDryCowAnimal, 
  isLactatingCowAnimal, 
  isCloseUpAnimal, 
  getEffectiveDaysPregnant 
} from "./animal-classification"

const DEFAULT_BODY_CONDITION_SCORE = 3
const MIN_BODY_CONDITION_SCORE = 1
const MAX_BODY_CONDITION_SCORE = 5
const DRY_COW_INTAKE_FACTOR = 0.02
const DRY_COW_MAX_DMI = 16

export function getSafeWeight(cow: Cow): number {
  return getSafeNonNegativeNumber(cow.weight)
}

export function getSafeMilkProduction(cow: Cow): number {
  return getSafeNonNegativeNumber(cow.dailyMilkProduction)
}

export function getSafeBodyConditionScore(cow: Cow): number {
  return clampNumber(
    getSafeNumber(cow.bodyConditionScore, DEFAULT_BODY_CONDITION_SCORE),
    MIN_BODY_CONDITION_SCORE,
    MAX_BODY_CONDITION_SCORE
  )
}

// ==========================================
// الزيادة اليومية المستهدفة للعجلة
// ==========================================
export function getHeiferTargetDailyGain(cow: Cow): number {
  const enteredDailyGain = getSafeNonNegativeNumber(cow.targetDailyGain)

  if (enteredDailyGain > 0) {
    return enteredDailyGain
  }

  const ageInMonths = calculateCowAgeInMonths(cow.birthDate) ?? 0

  if (ageInMonths < 6) {
    return getSafeNonNegativeNumber(INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["0-6"])
  }

  if (ageInMonths < 12) {
    return getSafeNonNegativeNumber(INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["6-12"])
  }

  return getSafeNonNegativeNumber(INRA_STANDARDS.ENERGY_GROWTH.TARGET_DAILY_GAIN["12-24"])
}

// ==========================================
// احتياجات الطاقة UFL/يوم
// ==========================================
export function calculateEnergyNeeds(cow: Cow): NutritionNeeds {
  const isHeifer = isHeiferAnimal(cow)
  const isDryCow = isDryCowAnimal(cow)
  const isLactating = isLactatingCowAnimal(cow)
  const isCloseUp = isCloseUpAnimal(cow)
  const weight = getSafeWeight(cow)
  const effectiveDaysPregnant = getEffectiveDaysPregnant(cow)

  const maintenance =
    getSafeNonNegativeNumber(INRA_STANDARDS.ENERGY_MAINTENANCE.BASE) +
    getSafeNonNegativeNumber(INRA_STANDARDS.ENERGY_MAINTENANCE.WEIGHT_FACTOR) * weight

  let production = 0

  if (isLactating && !isHeifer && !isDryCow) {
    const milkProduction = getSafeMilkProduction(cow)
    const milkFat = getSafeNonNegativeNumber(cow.milkFat, 4)

    const fatCorrection = Math.max(0, milkFat - 4) *
      getSafeNonNegativeNumber(INRA_STANDARDS.ENERGY_PRODUCTION.FAT_CORRECTION)

    const correctedMilk = milkProduction * (1 + fatCorrection)

    production = correctedMilk * getSafeNonNegativeNumber(INRA_STANDARDS.ENERGY_PRODUCTION.PER_KG_MILK)
  }

  let pregnancy = 0

  if (effectiveDaysPregnant !== undefined && effectiveDaysPregnant > 190) {
    pregnancy = getSafeNonNegativeNumber(INRA_STANDARDS.ENERGY_PREGNANCY.LAST_2_MONTHS)
  }

  if (isCloseUp && pregnancy <= 0) {
    pregnancy = getSafeNonNegativeNumber(INRA_STANDARDS.ENERGY_PREGNANCY.LAST_2_MONTHS)
  }

  const growth = isHeifer
    ? getSafeNonNegativeNumber(INRA_STANDARDS.ENERGY_GROWTH.PER_KG_GAIN) * getHeiferTargetDailyGain(cow)
    : 0

  const total = maintenance + production + pregnancy + growth

  return {
    maintenance,
    production,
    pregnancy,
    growth,
    total,
  }
}

// ==========================================
// احتياجات البروتين PDI غرام/يوم
// ==========================================
export function calculateProteinNeeds(cow: Cow): NutritionNeeds {
  const isHeifer = isHeiferAnimal(cow)
  const isDryCow = isDryCowAnimal(cow)
  const isLactating = isLactatingCowAnimal(cow)
  const isCloseUp = isCloseUpAnimal(cow)
  const weight = getSafeWeight(cow)
  const effectiveDaysPregnant = getEffectiveDaysPregnant(cow)

  const maintenanceFactor = getSafeNonNegativeNumber(INRA_STANDARDS.PROTEIN_MAINTENANCE.FACTOR)
  const maintenanceExponent = getSafeNonNegativeNumber(INRA_STANDARDS.PROTEIN_MAINTENANCE.EXPONENT)

  const maintenance = weight > 0
    ? maintenanceFactor * Math.pow(weight, maintenanceExponent)
    : 0

  const production = isLactating && !isHeifer && !isDryCow
    ? getSafeMilkProduction(cow) * getSafeNonNegativeNumber(INRA_STANDARDS.PROTEIN_PRODUCTION.PER_KG_MILK)
    : 0

  let pregnancy = 0

  if (effectiveDaysPregnant !== undefined && effectiveDaysPregnant > 190) {
    pregnancy = getSafeNonNegativeNumber(INRA_STANDARDS.PROTEIN_PREGNANCY.LAST_2_MONTHS)
  }

  if (isCloseUp && pregnancy <= 0) {
    pregnancy = getSafeNonNegativeNumber(INRA_STANDARDS.PROTEIN_PREGNANCY.LAST_2_MONTHS)
  }

  const growth = isHeifer
    ? getSafeNonNegativeNumber(INRA_STANDARDS.PROTEIN_GROWTH.PER_KG_GAIN) * getHeiferTargetDailyGain(cow)
    : 0

  const total = maintenance + production + pregnancy + growth

  return {
    maintenance,
    production,
    pregnancy,
    growth,
    total,
  }
}

// ==========================================
// سعة الاستهلاك (بوحدة UEL للأبقار الحلوب)
// ==========================================
export function calculateIntakeCapacity(cow: Cow): number {
  const standard = INRA_STANDARDS.INTAKE_CAPACITY
  const weight = getSafeWeight(cow)

  if (weight <= 0) {
    return 0
  }

  const minimumDMI = getSafeNonNegativeNumber(standard.MIN_DMI)
  const maximumDMI = Math.max(minimumDMI, getSafeNonNegativeNumber(standard.MAX_DMI, minimumDMI))
  
  const bodyConditionScore = getSafeBodyConditionScore(cow)
  const bodyConditionFactor = getSafeNumber(standard.BCS_FACTOR)

  // ========================================
  // 1. العجلات
  // ========================================
  if (isHeiferAnimal(cow)) {
    const heiferFactor = getSafeNonNegativeNumber(standard.HEIFER_FACTOR)
    const baseHeiferIntake = weight * heiferFactor
    return clampNumber(baseHeiferIntake, 0, maximumDMI)
  }

  // ========================================
  // 2. الأبقار الجافة
  // ========================================
  if (isDryCowAnimal(cow)) {
    const bodyConditionCorrection = (DEFAULT_BODY_CONDITION_SCORE - bodyConditionScore) * bodyConditionFactor
    const calculatedIntake = (weight * DRY_COW_INTAKE_FACTOR) + bodyConditionCorrection
    
    return clampNumber(calculatedIntake, minimumDMI, Math.min(DRY_COW_MAX_DMI, maximumDMI))
  }

  // ========================================
  // 3. الأبقار الحلوب (مصحح لحساب UEL)
  // ========================================
  const milkProduction = getSafeMilkProduction(cow)
  const daysInMilk = getSafeNonNegativeNumber(cow.daysInMilk)

  const bodyConditionCorrection = (DEFAULT_BODY_CONDITION_SCORE - bodyConditionScore) * bodyConditionFactor

  // القيم المرجعية لـ INRA
  // السعة الأساسية 15 UEL لبقرة وزنها 600 كغ وتنتج 15 كغ حليب
  const BASE_UEL = 15
  const BASE_WEIGHT = 600
  const BASE_MILK = 15

  // معاملات التصحيح للوزن وإنتاج الحليب
  const weightFactor = getSafeNonNegativeNumber(standard.BODY_WEIGHT_FACTOR, 0.015)
  const milkFactor = getSafeNonNegativeNumber(standard.MILK_FACTOR, 0.12)

  const bodyWeightUelContribution = (weight - BASE_WEIGHT) * weightFactor
  const milkUelContribution = Math.max(0, milkProduction - BASE_MILK) * milkFactor

  const rawIntakeCapacityUEL = BASE_UEL + bodyWeightUelContribution + milkUelContribution + bodyConditionCorrection

  // معامل التقييد للأيام الأولى من الحليب
  const dimPenaltyFactor = getSafeNonNegativeNumber(standard.DIM_PENALTY, 0.003)
  const earlyLactationPenalty = Math.max(0, 60 - daysInMilk) * dimPenaltyFactor
  
  // أقصى حد للتقييد هو 25% لتفادي الحسابات الخاطئة
  const safePenalty = clampNumber(earlyLactationPenalty, 0, 0.25)

  const correctedCapacityUEL = rawIntakeCapacityUEL * (1 - safePenalty)

  return clampNumber(correctedCapacityUEL, minimumDMI, maximumDMI)
}

// ==========================================
// احتياجات المعادن
// ==========================================
export function calculateMineralNeeds(cow: Cow): {
  calcium: number
  phosphorus: number
  magnesium: number
} {
  const isHeifer = isHeiferAnimal(cow)
  const isDryCow = isDryCowAnimal(cow)
  const weight = getSafeWeight(cow)

  if (weight <= 0) {
    return { calcium: 0, phosphorus: 0, magnesium: 0 }
  }

  if (isHeifer) {
    return {
      calcium: getSafeNonNegativeNumber(INRA_STANDARDS.MINERALS.CALCIUM.GROWTH) * weight,
      phosphorus: getSafeNonNegativeNumber(INRA_STANDARDS.MINERALS.PHOSPHORUS.GROWTH) * weight,
      magnesium: getSafeNonNegativeNumber(INRA_STANDARDS.MINERALS.MAGNESIUM.GROWTH) * weight,
    }
  }

  const milkProduction = isDryCow ? 0 : getSafeMilkProduction(cow)

  const calciumMaintenance = getSafeNonNegativeNumber(INRA_STANDARDS.MINERALS.CALCIUM.MAINTENANCE) * weight
  const calciumProduction = getSafeNonNegativeNumber(INRA_STANDARDS.MINERALS.CALCIUM.PRODUCTION) * milkProduction

  const phosphorusMaintenance = getSafeNonNegativeNumber(INRA_STANDARDS.MINERALS.PHOSPHORUS.MAINTENANCE) * weight
  const phosphorusProduction = getSafeNonNegativeNumber(INRA_STANDARDS.MINERALS.PHOSPHORUS.PRODUCTION) * milkProduction

  const magnesiumMinimum = getSafeNonNegativeNumber(INRA_STANDARDS.MINERALS.MAGNESIUM.MIN)
  const magnesiumProduction = getSafeNonNegativeNumber(INRA_STANDARDS.MINERALS.MAGNESIUM.PRODUCTION) * milkProduction

  return {
    calcium: calciumMaintenance + calciumProduction,
    phosphorus: phosphorusMaintenance + phosphorusProduction,
    magnesium: magnesiumMinimum + magnesiumProduction,
  }
}
