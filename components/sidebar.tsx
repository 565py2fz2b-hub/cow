"use client"

import { motion, AnimatePresence } from "framer-motion"
import {
  LayoutDashboard,
  Users,
  Baby,
  Layers,
  Wheat,
  Calculator,
  Heart,
  FileText,
  BookOpen,
  X,
  Brain,
  Moon,
  Milk,
} from "lucide-react"
import { Button } from "@/components/ui/button"

interface SidebarProps {
  currentPage: string
  setCurrentPage: (page: string) => void
  isOpen: boolean
  onClose: () => void
}

const menuItems = [
  { id: "dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { id: "herd", label: "Gestion du troupeau", icon: Users },
  { id: "groups", label: "Groupes de production", icon: Layers },
  { id: "calf", label: "Gestion des veaux", icon: Baby },
  { id: "calfnutrition", label: "Nutrition des veaux", icon: Wheat },
  { id: "feed", label: "Bibliothèque aliments", icon: Wheat },
  { id: "ration", label: "Formulation rations", icon: Calculator },
  { id: "quickcalc", label: "Calcul rapide (F+C1+C2)", icon: Calculator },
  { id: "drycow", label: "Gestion du tarissement", icon: Moon },
  { id: "health", label: "Suivi sanitaire", icon: Heart },
  { id: "ai", label: "Assistant IA", icon: Brain },
  { id: "reports", label: "Rapports", icon: FileText },
  { id: "guide", label: "Guide INRA", icon: BookOpen },
]

export function Sidebar({ currentPage, setCurrentPage, isOpen, onClose }: SidebarProps) {
  return (
    <>
      {/* Mobile overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-emerald-950/55 backdrop-blur-[2px] lg:hidden"
            onClick={onClose}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        initial={{ x: -280 }}
        animate={{ x: isOpen ? 0 : -280 }}
        transition={{ type: "spring", damping: 25, stiffness: 200 }}
        className="fixed left-0 top-0 z-50 flex h-full w-64 flex-col overflow-hidden bg-gradient-to-b from-emerald-950 via-[#0b3d2c] to-[#07271c] text-emerald-50 shadow-[24px_0_50px_-30px_hsl(160_60%_8%/0.8)] lg:translate-x-0 print:hidden"
      >
        {/* هالة كهرمانية خفيفة أعلى الشريط */}
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-amber-400/15 blur-3xl"
        />
        <div className="relative flex items-center justify-between gap-2 px-4 pb-4 pt-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-emerald-950 shadow-[0_10px_20px_-8px_hsl(38_92%_50%/0.8)]">
              <Milk className="h-6 w-6" />
            </div>
            <div className="leading-tight">
              <p className="text-[15px] font-extrabold tracking-tight text-white">
                Dairy Pro Suite
              </p>
              <p className="text-[11px] font-medium text-emerald-200/70">
                Gestion laitière • INRA
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="text-emerald-100 hover:bg-white/10 hover:text-white lg:hidden"
            onClick={onClose}
            aria-label="Fermer le menu"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <nav className="scrollbar-hide relative flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {menuItems.map((item) => {
            const Icon = item.icon
            const isActive = currentPage === item.id
            return (
              <button
                key={item.id}
                onClick={() => {
                  setCurrentPage(item.id)
                  onClose()
                }}
                aria-current={isActive ? "page" : undefined}
                className={`group flex min-h-[44px] w-full items-center gap-3 rounded-full px-3.5 py-2.5 text-left transition-all duration-200 active:scale-[0.98] ${
                  isActive
                    ? "bg-gradient-to-r from-amber-300 to-amber-400 font-bold text-emerald-950 shadow-[0_10px_22px_-10px_hsl(38_92%_50%/0.9)]"
                    : "font-medium text-emerald-100/80 hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                    isActive
                      ? "bg-emerald-950/10 text-emerald-950"
                      : "bg-white/[0.06] text-emerald-200/80 group-hover:bg-white/10 group-hover:text-amber-300"
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="truncate text-sm">{item.label}</span>
              </button>
            )
          })}
          <div className="mt-6 border-t border-white/10 px-2 pt-4 text-center">
            <p className="text-[11px] font-medium text-emerald-200/50">
              Développé par Alaeddine
            </p>
          </div>
        </nav>
      </motion.aside>

      {/* Desktop spacer */}
      <div className="hidden w-64 lg:block" />
    </>
  )
}
