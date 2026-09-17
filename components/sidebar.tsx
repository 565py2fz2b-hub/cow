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
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={onClose}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        initial={{ x: -280 }}
        animate={{ x: isOpen ? 0 : -280 }}
        transition={{ type: "spring", damping: 25, stiffness: 200 }}
        className="fixed left-0 top-0 h-full w-64 bg-white border-r border-gray-200 z-50 lg:translate-x-0"
      >
        <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center">
              <Users className="h-5 w-5 text-white" />
            </div>
            <span className="font-bold text-gray-900">Menu</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <nav className="p-4 space-y-1 overflow-y-auto h-[calc(100vh-4rem)] scrollbar-hide">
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
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-green-500 to-emerald-600 text-white shadow-md"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="font-medium">{item.label}</span>
              </button>
            )
          })}
          <div className="pt-6 mt-6 border-t border-gray-200 text-center">
            <p className="text-xs text-gray-400">Développé par Alaeddine</p>
          </div>
        </nav>
      </motion.aside>

      {/* Desktop spacer */}
      <div className="hidden lg:block w-64" />
    </>
  )
}
