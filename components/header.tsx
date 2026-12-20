"use client"

import { Menu, Leaf } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandLogo, BrandWordmark } from "@/components/brand-logo"

interface HeaderProps {
  onMenuClick: () => void
  farmName?: string
  consultantName?: string
}

export function Header({ onMenuClick, farmName, consultantName }: HeaderProps) {
  return (
    <header className="fixed left-0 right-0 top-0 z-50 h-16 border-b border-emerald-900/10 bg-[#fbf8f1]/80 shadow-[0_8px_30px_-18px_hsl(160_35%_20%/0.45)] backdrop-blur-xl lg:pl-64 print:hidden">
      <div className="flex h-full items-center justify-between gap-2 px-3 sm:px-4 lg:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 text-emerald-950 hover:bg-emerald-900/5 lg:hidden"
            onClick={onMenuClick}
            aria-label="Ouvrir le menu"
          >
            <Menu className="h-6 w-6" />
          </Button>
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandLogo />
            <h1 className="sr-only">Dairy Pro Suite V7</h1>
            <BrandWordmark farmName={farmName} consultantName={consultantName} />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-emerald-800/15 bg-emerald-700/[0.07] px-2.5 py-1.5 sm:px-3">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
            </span>
            <Leaf className="hidden h-3.5 w-3.5 text-emerald-700 sm:block" />
            <span className="text-xs font-bold text-emerald-800 sm:text-sm">
              <span className="hidden sm:inline">Système </span>INRA
            </span>
          </div>
        </div>
      </div>
    </header>
  )
}
