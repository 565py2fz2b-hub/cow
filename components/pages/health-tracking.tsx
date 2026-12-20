"use client"

import { motion } from "framer-motion"
import { Heart } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import type { HealthRecord, Cow } from "@/types"

interface HealthTrackingProps {
  healthRecords: HealthRecord[]
  setHealthRecords: (records: HealthRecord[]) => void
  cows: Cow[]
}

export function HealthTracking({
  healthRecords,
  setHealthRecords,
  cows,
}: HealthTrackingProps) {
  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-2"
      >
        <h1 className="text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl">Suivi Sanitaire</h1>
        <p className="text-gray-600">Gérez la santé de votre troupeau</p>
      </motion.div>

      <Card className="bg-gradient-to-r from-pink-50 to-red-50 border-pink-200">
        <CardContent className="p-6 text-center">
          <Heart className="h-12 w-12 text-pink-600 mx-auto mb-4" />
          <p className="text-pink-900 font-medium">Module en développement</p>
          <p className="text-pink-700 text-sm mt-2">
            Le suivi sanitaire sera bientôt disponible
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
