"use client"

import { Menu } from "lucide-react"
import Image from "next/image"
import { Button } from "@/components/ui/button"

interface HeaderProps {
  onMenuClick: () => void
}

export function Header({ onMenuClick }: HeaderProps) {
  return (
    <header className="fixed top-0 left-0 right-0 h-16 bg-white border-b border-gray-200 z-50 lg:pl-64">
      <div className="flex items-center justify-between h-full px-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={onMenuClick}
          >
            <Menu className="h-6 w-6" />
          </Button>
          <div className="flex items-center gap-2">
            <div className="h-10 w-10 relative flex items-center justify-center">
              <Image src="/logo-mark.png" alt="Alae Kerrad" fill className="object-contain" priority />
            </div>
            <div className="hidden sm:block">
              <h1 className="text-xl font-bold text-gray-900">Dairy Pro Suite</h1>
              <p className="text-xs text-gray-500">Professional Edition v6 • by Alaeddine</p>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-1 px-3 py-1.5 bg-green-50 rounded-full">
            <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-sm font-medium text-green-700">Système INRA 2018</span>
          </div>
        </div>
      </div>
    </header>
  )
}
