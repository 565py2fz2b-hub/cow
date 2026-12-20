"use client"

import { useState } from "react"
import { Header } from "@/components/header"
import { Sidebar } from "@/components/sidebar"
import { MobileNav } from "@/components/mobile-nav"
import { Dashboard } from "@/components/pages/dashboard"
import { HerdManagement } from "@/components/pages/herd-management"
import { FeedLibrary } from "@/components/pages/feed-library"
import { RationFormulation } from "@/components/ration-formulation"
import { ThreeFeedCalculator } from "@/components/pages/three-feed-calculator"
import { DryCowManagement } from "@/components/pages/dry-cow-management"
import { HealthTracking } from "@/components/pages/health-tracking"
import { AIAssistant } from "@/components/pages/ai-assistant"
import { Reports } from "@/components/pages/reports"
import { Guide } from "@/components/pages/guide"
import { CalfManagement } from "@/components/pages/calf-management"
import { CalfNutrition } from "@/components/pages/calf-nutrition"
import { ProductionGroups } from "@/components/pages/production-groups"
import { useLocalStorage } from "@/hooks/use-local-storage"
import {
  validateStoredCalves,
  validateStoredCows,
  validateStoredFeedLibrary,
  validateStoredHealthRecords,
  validateStoredProductionGroups,
  validateStoredRations,
} from "@/lib/storage-schema"
import type { Cow, FeedIngredient, Ration, HealthRecord, Calf, ProductionGroup } from "@/types"

export default function Home() {
  const [currentPage, setCurrentPage] = useState("dashboard")
  const [sidebarOpen, setSidebarOpen] = useState(false)
  
  // مفاتيح localStorage ثابتة كما هي؛ المدققات تحمي من بيانات تالفة الشكل
  const [cows, setCows, cowsReady] = useLocalStorage<Cow[]>("cows", [], validateStoredCows)
  const [feedLibrary, setFeedLibrary, feedReady] = useLocalStorage<FeedIngredient[]>("feedLibrary", [], validateStoredFeedLibrary)
  const [rations, setRations, rationsReady] = useLocalStorage<Ration[]>("rations", [], validateStoredRations)
  const [healthRecords, setHealthRecords, healthReady] = useLocalStorage<HealthRecord[]>("healthRecords", [], validateStoredHealthRecords)
  const [calves, setCalves, calvesReady] = useLocalStorage<Calf[]>("calves", [], validateStoredCalves)
  const [productionGroups, setProductionGroups, groupsReady] = useLocalStorage<ProductionGroup[]>("productionGroups", [], validateStoredProductionGroups)

  const dataReady =
    cowsReady && feedReady && rationsReady && healthReady && calvesReady && groupsReady

  const renderPage = () => {
    switch (currentPage) {
      case "dashboard":
        return <Dashboard cows={cows} rations={rations} healthRecords={healthRecords} />
      case "herd":
        return <HerdManagement cows={cows} setCows={setCows} groups={productionGroups} />
      case "groups":
        return (
          <ProductionGroups
            cows={cows}
            setCows={setCows}
            groups={productionGroups}
            setGroups={setProductionGroups}
          />
        )
      case "calf":
        return <CalfManagement calves={calves} setCalves={setCalves} />
      case "calfnutrition":
        return <CalfNutrition calves={calves} setCalves={setCalves} />
      case "feed":
        return <FeedLibrary feedLibrary={feedLibrary} setFeedLibrary={setFeedLibrary} />
      case "ration":
        return (
          <RationFormulation 
            rations={rations} 
            setRations={setRations} 
            feedLibrary={feedLibrary}
            setFeedLibrary={setFeedLibrary}
            cows={cows}
            groups={productionGroups}
          />
        )
      case "quickcalc":
        return (
          <ThreeFeedCalculator
            cows={cows}
            feedLibrary={feedLibrary}
          />
        )
      case "drycow":
        return <DryCowManagement cows={cows} feedLibrary={feedLibrary} setCows={setCows} />
      case "health":
        return <HealthTracking healthRecords={healthRecords} setHealthRecords={setHealthRecords} cows={cows} />
      case "ai":
        return <AIAssistant cows={cows} rations={rations} setRations={setRations} feedLibrary={feedLibrary} />
      case "reports":
        return <Reports />
      case "guide":
        return <Guide />
      default:
        return <Dashboard cows={cows} rations={rations} healthRecords={healthRecords} />
    }
  }

  return (
    <div className="min-h-[100dvh]">
      <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} />
      <Sidebar 
        currentPage={currentPage} 
        setCurrentPage={setCurrentPage}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <main className="min-h-[100dvh] pt-16 lg:ml-64">
        <div className="mx-auto w-full max-w-[1400px] p-4 pb-28 sm:p-5 lg:p-8 lg:pb-10">
          {dataReady ? (
            renderPage()
          ) : (
            <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
              جارٍ تحميل البيانات المحفوظة…
            </div>
          )}
        </div>
      </main>
      <MobileNav
        currentPage={currentPage}
        setCurrentPage={setCurrentPage}
        onMenuClick={() => setSidebarOpen(true)}
      />
    </div>
  )
}
