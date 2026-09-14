import type { Cow, FeedIngredient, RationComponent } from "@/types"

import { calculatePreciseNeeds } from "./_advanced-calculations"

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

