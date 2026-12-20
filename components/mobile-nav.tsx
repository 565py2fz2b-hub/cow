"use client"

import { LayoutDashboard, Users, Calculator, Wheat, Menu } from "lucide-react"

interface MobileNavProps {
  currentPage: string
  setCurrentPage: (page: string) => void
  onMenuClick: () => void
}

const items = [
  { id: "dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { id: "herd", label: "Troupeau", icon: Users },
  { id: "ration", label: "Rations", icon: Calculator },
  { id: "feed", label: "Aliments", icon: Wheat },
]

export function MobileNav({ currentPage, setCurrentPage, onMenuClick }: MobileNavProps) {
  const menuActive = !items.some((item) => item.id === currentPage)

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-emerald-900/10 bg-[#fbf8f1]/90 shadow-[0_-12px_35px_-20px_hsl(160_35%_20%/0.55)] backdrop-blur-xl lg:hidden print:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto grid max-w-xl grid-cols-5 px-1.5 pb-1.5 pt-1.5">
        {items.map((item) => {
          const Icon = item.icon
          const isActive = currentPage === item.id
          return (
            <button
              key={item.id}
              onClick={() => setCurrentPage(item.id)}
              aria-current={isActive ? "page" : undefined}
              className="flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 transition-all duration-200 active:scale-95"
            >
              <span
                className={`flex h-7 w-12 items-center justify-center rounded-full transition-all duration-200 ${
                  isActive
                    ? "bg-gradient-to-br from-emerald-700 to-emerald-900 text-amber-300 shadow-[0_8px_16px_-8px_hsl(158_72%_27%/0.9)]"
                    : "text-emerald-950/45"
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span
                className={`max-w-full truncate text-[10px] leading-tight ${
                  isActive ? "font-extrabold text-emerald-900" : "font-medium text-emerald-950/50"
                }`}
              >
                {item.label}
              </span>
            </button>
          )
        })}
        <button
          onClick={onMenuClick}
          aria-label="Ouvrir le menu complet"
          className="flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 transition-all duration-200 active:scale-95"
        >
          <span
            className={`flex h-7 w-12 items-center justify-center rounded-full transition-all duration-200 ${
              menuActive
                ? "bg-gradient-to-br from-emerald-700 to-emerald-900 text-amber-300 shadow-[0_8px_16px_-8px_hsl(158_72%_27%/0.9)]"
                : "text-emerald-950/45"
            }`}
          >
            <Menu className="h-5 w-5" />
          </span>
          <span
            className={`text-[10px] leading-tight ${
              menuActive ? "font-extrabold text-emerald-900" : "font-medium text-emerald-950/50"
            }`}
          >
            Menu
          </span>
        </button>
      </div>
    </nav>
  )
}
