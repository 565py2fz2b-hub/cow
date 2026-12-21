import type { Cow, FeedIngredient, RationComponent } from "@/types"

import { calculatePreciseNeeds } from "./production"
import { getSafeNonNegativeNumber } from "./numeric"
import { dedupeFeeds } from "./ration-totals"
import { excludeSeededLabLots, getRumenStarchDegradability } from "./feed-classification"
import { getEffectiveStarchCaps } from "./clinical-risk"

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
  
  // فلترة الأعلاف المتوفرة فقط، مع رفض القيم غير المنتهية/السالبة
  // (سعر ‎-0.1‎ مثلًا كان يجعل مقام نقاط الاختيار صفرًا)
  const safeFeedLibrary = dedupeFeeds(Array.isArray(feedLibrary) ? feedLibrary.filter(Boolean) : [])
  const availableFeeds = excludeSeededLabLots(safeFeedLibrary)
    .filter(f => Number.isFinite(f.availability) && f.availability > 0)
    .map(f => ({
      ...f,
      ufl: getSafeNonNegativeNumber(f.ufl),
      digestibleProtein: getSafeNonNegativeNumber(f.digestibleProtein),
      price: getSafeNonNegativeNumber(f.price),
    }))
  
  if (availableFeeds.length === 0) {
    return []
  }

  // سقوف نشا فعالة (مشددة لبقرة طازجة كيتوزية): كمية أي
  // مكوّن تُقصّ حتى لا يتجاوز النشا المعروف السقف على
  // مرجع سعة الاستهلاك، بدل سدّ الطاقة بذرة عدوانية
  const starchCaps = getEffectiveStarchCaps([cow])
  const capQuantityByStarch = (
    feed: FeedIngredient,
    quantity: number
  ): number => {
    if (quantity <= 0 || feed.starch === undefined || !Number.isFinite(feed.starch)) {
      return quantity
    }
    const starchFraction = Math.min(100, getSafeNonNegativeNumber(feed.starch)) / 100
    if (starchFraction <= 0) return quantity
    let currentStarchKg = 0
    let currentRumenStarchKg = 0
    for (const component of optimized) {
      const ingredient = availableFeeds.find((f) => f.id === component.ingredientId)
      if (!ingredient || ingredient.starch === undefined || !Number.isFinite(ingredient.starch)) continue
      const kg = component.quantity * (Math.min(100, getSafeNonNegativeNumber(ingredient.starch)) / 100)
      currentStarchKg += kg
      const degradability = getRumenStarchDegradability(ingredient)
      if (degradability !== null) currentRumenStarchKg += kg * degradability
    }
    const referenceDm = Math.max(0.01, needs.intakeCapacity)
    let capped = Math.min(
      quantity,
      Math.max(
        0,
        (referenceDm * (starchCaps.starchMaxPercent / 100) - currentStarchKg) /
          starchFraction
      )
    )
    const degradability = getRumenStarchDegradability(feed)
    if (degradability !== null && degradability > 0) {
      capped = Math.min(
        capped,
        Math.max(
          0,
          (referenceDm *
            (starchCaps.rumenDegradableStarchMaxPercent / 100) -
            currentRumenStarchKg) /
            (starchFraction * degradability)
        )
      )
    }
    return capped
  }
  
  const forages = availableFeeds.filter(f => f.type === "forage")
  const concentrates = availableFeeds.filter(f => f.type === "concentrate")
  const minerals = availableFeeds.filter(f => f.type === "mineral")
  const supplements = availableFeeds.filter(f => f.type === "supplement")
  
  
  // 1. اختيار العلف الخشن الأساسي (50-70% من المادة الجافة)
  const forageShare = preferences.preferForage ? 0.65 : 0.55
  const forageDMTarget = needs.intakeCapacity * forageShare
  const maxConcentrateShare =
    preferences.maxConcentratePercent !== undefined &&
    Number.isFinite(preferences.maxConcentratePercent)
      ? Math.min(1, Math.max(0, preferences.maxConcentratePercent / 100))
      : 1
  let concentrateDM = 0
  
  if (forages.length > 0) {
    // اختيار أفضل علف خشن (حسب UFL وتوفره)
    const bestForage = forages.sort((a, b) => {
      const scoreA = a.ufl * 0.7 + (a.digestibleProtein / 100) * 0.3 - (a.price * 0.05)
      const scoreB = b.ufl * 0.7 + (b.digestibleProtein / 100) * 0.3 - (b.price * 0.05)
      return scoreB - scoreA
    })[0]
    
    const forageQuantity = Math.min(forageDMTarget, bestForage.availability, needs.intakeCapacity * 0.7)
    
    if (forageQuantity > 0) {
      optimized.push({
        ingredientId: bestForage.id,
        quantity: parseFloat(forageQuantity.toFixed(2)),
      })
    }
    
  }
  
  // حساب ما تم توفيره من الأعلاف الخشنة
  let currentEnergy = 0
  let currentProtein = 0
  let currentDM = 0
  
  optimized.forEach(comp => {
    const ing = availableFeeds.find(f => f.id === comp.ingredientId)
    if (ing) {
      currentEnergy += ing.ufl * comp.quantity
      currentProtein += ing.digestibleProtein * comp.quantity
      currentDM += comp.quantity
    }
  })
  
  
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
      
      const cappedProteinQuantity = capQuantityByStarch(
        proteinSource,
        Math.min(
          proteinQuantity,
          Math.max(0, needs.intakeCapacity * maxConcentrateShare - concentrateDM)
        )
      )
      if (cappedProteinQuantity > 0.1) {
        const rounded = parseFloat(cappedProteinQuantity.toFixed(2))
        optimized.push({
          ingredientId: proteinSource.id,
          quantity: rounded,
        })
        concentrateDM += rounded
        currentEnergy += proteinSource.ufl * rounded
        currentProtein += proteinSource.digestibleProtein * rounded
        currentDM += rounded
        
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
      
      const cappedEnergyQuantity = capQuantityByStarch(
        energySource,
        Math.min(
          energyQuantity,
          Math.max(0, needs.intakeCapacity * maxConcentrateShare - concentrateDM)
        )
      )
      if (cappedEnergyQuantity > 0.1) {
        const rounded = parseFloat(cappedEnergyQuantity.toFixed(2))
        optimized.push({
          ingredientId: energySource.id,
          quantity: rounded,
        })
        concentrateDM += rounded
        currentEnergy += energySource.ufl * rounded
        currentProtein += energySource.digestibleProtein * rounded
        currentDM += rounded
        
      }
    }
  }
  
  // 4. إضافة مكمل معدني (100-150g)
  if (minerals.length > 0) {
    const mineralSupplement = minerals[0]
    const mineralQuantity = Math.min(0.12, mineralSupplement.availability, Math.max(0, needs.intakeCapacity - currentDM))
    if (mineralQuantity > 0) {
      optimized.push({
        ingredientId: mineralSupplement.id,
        quantity: mineralQuantity, // حتى 120 غرامًا، دون تجاوز المتوفر أو سعة الاستهلاك
      })
      currentDM += mineralQuantity
    }
  }
  
  // 5. إضافة بيكربونات صوديوم للوقاية من الحماض (إذا كانت مركزات عالية)
  const concentratePercent = currentDM > 0 ? (concentrateDM / currentDM) * 100 : 0
  if (concentratePercent > 40 && supplements.length > 0) {
    const bicarb = supplements.find(s => s.name.toLowerCase().includes("bicarb"))
    if (bicarb) {
      optimized.push({
        ingredientId: bicarb.id,
        quantity: Math.min(0.15, bicarb.availability, Math.max(0, needs.intakeCapacity - currentDM)), // حتى 150 غرامًا
      })
    }
  }
  
  // 6. للإنتاج العالي: إضافة دهون محمية
  const remainingEnergyDeficit = needs.energy.total - currentEnergy
  if (cow.dailyMilkProduction > 35 && remainingEnergyDeficit > 2 && supplements.length > 0) {
    const protectedFat = supplements.find(s => 
      s.name.toLowerCase().includes("gras") || 
      s.name.toLowerCase().includes("fat") ||
      s.name.toLowerCase().includes("دهون")
    )
    if (protectedFat) {
      optimized.push({
        ingredientId: protectedFat.id,
        quantity: Math.min(0.30, protectedFat.availability, Math.max(0, needs.intakeCapacity - currentDM)), // حتى 300 غرام
      })
    }
  }
  
  
  if (Number.isFinite(maxCost) && maxCost >= 0) {
    const totalCost = optimized.reduce((sum, component) => {
      const ingredient = availableFeeds.find((f) => f.id === component.ingredientId)
      return sum + (ingredient ? ingredient.price * component.quantity : 0)
    }, 0)
    if (totalCost > maxCost && totalCost > 0) {
      const scale = maxCost / totalCost
      return optimized
        .map((component) => ({
          ...component,
          quantity: Math.floor(component.quantity * scale * 1000) / 1000,
        }))
        .filter((component) => component.quantity > 0)
    }
  }

  return optimized.filter((component) => component.quantity > 0)
}

