"use client"

import { motion } from "framer-motion"
import { FileText } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"

export function Reports() {
  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-2"
      >
        <h1 className="text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl">Rapports</h1>
        <p className="text-gray-600">Générez des rapports détaillés</p>
      </motion.div>

      <Card className="bg-gradient-to-r from-gray-50 to-slate-50 border-gray-200">
        <CardContent className="p-6 text-center">
          <FileText className="h-12 w-12 text-gray-600 mx-auto mb-4" />
          <p className="text-gray-900 font-medium">Module en développement</p>
          <p className="text-gray-700 text-sm mt-2">
            Les rapports seront bientôt disponibles
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
