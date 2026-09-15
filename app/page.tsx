"use client"

import { useState } from "react"
import { Header } from "@/components/header"
import { Sidebar } from "@/components/sidebar"
import { Dashboard } from "@/components/pages/dashboard"
import { HerdManagement } from "@/components/pages/herd-management"
import { FeedLibrary } from "@/components/pages/feed-library"
import { RationFormulation } from "@/components/ration-formulation"
import { DryCowManagement } from "@/components/pages/dry-cow-management"
import { HealthTracking } from "@/components/pages/health-tracking"
import { AIAssistant } from "@/components/pages/ai-assistant"
import { Reports } from "@/components/pages/reports"
import { Guide } from "@/components/pages/guide"
import { CalfManagement } from "@/components/pages/calf-management"
import { CalfNutrition } from "@/components/pages/calf-nutrition"
import { ProductionGroups } from "@/components/pages/production-groups"
import { useLocalStorage } from "@/hooks/use-local-storage"
import type { Cow, FeedIngredient, Ration, HealthRecord, Calf, ProductionGroup } from "@/types"

export default function Home() {
  const [currentPage, setCurrentPage] = useState("dashboard")
  const [sidebarOpen, setSidebarOpen] = useState(false)
  
  const [cows, setCows] = useLocalStorage<Cow[]>("cows", [])
  const [feedLibrary, setFeedLibrary] = useLocalStorage<FeedIngredient[]>("feedLibrary", [])
  const [rations, setRations] = useLocalStorage<Ration[]>("rations", [])
  const [healthRecords, setHealthRecords] = useLocalStorage<HealthRecord[]>("healthRecords", [])
  const [calves, setCalves] = useLocalStorage<Calf[]>("calves", [])
  const [productionGroups, setProductionGroups] = useLocalStorage<ProductionGroup[]>("productionGroups", [])

  const renderPage = () => {
    switch (currentPage) {
      case "dashboard":
        return (
          <Dashboard 
            cows={cows} 
            rations={rations} 
            healthRecords={healthRecords} 
            onNavigate={(page) => setCurrentPage(page)} 
          />
        )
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
      case "drycow":
        return <DryCowManagement cows={cows} feedLibrary={feedLibrary} setCows={setCows} />
      case "health":
        return <HealthTracking healthRecords={healthRecords} setHealthRecords={setHealthRecords} cows={cows} />
      case "ai":
        return (
          <AIAssistant
            cows={cows}
            rations={rations}
            setRations={setRations}
            feedLibrary={feedLibrary}
            groups={productionGroups}
            onNavigateToRations={() => setCurrentPage("ration")}
          />
        )
      case "reports":
        return <Reports />
      case "guide":
        return <Guide />
      default:
        return (
          <Dashboard 
            cows={cows} 
            rations={rations} 
            healthRecords={healthRecords} 
            onNavigate={(page) => setCurrentPage(page)} 
          />
        )
    }
  }

  return (
    <div className="min-h-[100dvh] bg-gradient-to-br from-green-50 via-blue-50 to-emerald-50">
      <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} />
      <Sidebar 
        currentPage={currentPage} 
        setCurrentPage={setCurrentPage}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <main className="lg:ml-64 pt-16 min-h-[100dvh]">
        <div className="p-4 lg:p-8">
          {renderPage()}
        </div>
      </main>
    </div>
  )
}
