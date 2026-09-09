"use client"

import { useState, useMemo } from "react"
import { motion } from "framer-motion"
import { 
  TrendingUp, Scale, Droplets, Activity, Beef, 
  CheckCircle, AlertCircle, Info, Plus, 
  ArrowRight, Target, Thermometer, Calendar,
  Weight, Stethoscope, Zap, Brain, Shield
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { 
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue 
} from "@/components/ui/select"
import type { Calf, CalfGrowthAnalysis } from "@/types"
import { 
  analyzeCalfGrowth, calculateCalfAgeInDays, 
  getNutritionStandardLabel 
} from "@/lib/calculations"
import { 
  CALF_STANDARDS, DEFAULT_CALF_SETTINGS 
} from "@/lib/constants"
import { toast } from "@/hooks/use-toast"
import { generateId, formatDate } from "@/lib/utils"

interface CalfNutritionProps {
  calves: Calf[]
  setCalves: (calves: Calf[]) => void
}

export function CalfNutrition({ calves, setCalves }: CalfNutritionProps) {
  const [selectedCalf, setSelectedCalf] = useState<Calf | null>(null)
  const [showWeightEntry, setShowWeightEntry] = useState(false)
  const [weightToRecord, setWeightToRecord] = useState("")

  const currentCalves = useMemo(() => {
    return calves.filter(c => c.healthStatus !== "critical")
  }, [calves])

  const handleRecordWeight = (calfId: string) => {
    const weight = parseFloat(weightToRecord)
    if (!weight || weight <= 0) {
      toast({
        title: "❌ Erreur / Error",
        description: "Veuillez entrer un poids valide",
        type: "error",
      })
      return
    }

    const calf = calves.find(c => c.id === calfId)
    if (!calf) return

    const updatedCalf: Calf = {
      ...calf,
      currentWeight: weight,
      weightHistory: [
        ...(calf.weightHistory || []),
        {
          date: new Date().toISOString(),
          weight,
          recordedBy: "utilisateur",
        },
      ],
      updatedAt: new Date().toISOString(),
    }

    setCalves(calves.map(c => (c.id === calfId ? updatedCalf : c)))
    setShowWeightEntry(false)
    setWeightToRecord("")
    toast({
      title: "✅ Poids enregistré / Weight recorded",
      description: `${calf.name}: ${weight} kg enregistré`,
      type: "success",
    })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-2"
      >
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
          <Stethoscope className="h-8 w-8 text-green-600" />
          Besoin de Croissance des Veaux (Calf Growth Requirements)
        </h1>
        <p className="text-gray-600">
          Calculez les besoins nutritionnels pour la croissance des nouveaux-nés. 
          Sélectionnez la méthode de référence: INRA 2018 ou NRC 2001
        </p>
      </motion.div>

      {/* Current Calfs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {currentCalves.slice(0, 6).map((calf, index) => (
          <motion.div
            key={calf.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            whileHover={{ scale: 1.02 }}
          >
            <Card 
              className={`cursor-pointer hover:shadow-lg transition-all border-2 ${
                selectedCalf?.id === calf.id ? "border-green-500" : "border-gray-200"
              }`}
              onClick={() => setSelectedCalf(calf)}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-lg text-green-900">{calf.name}</h3>
                  <Badge 
                    className={
                      calf.healthStatus === "healthy"
                        ? "bg-green-100 text-green-800"
                        : "bg-orange-100 text-orange-800"
                    }
                  >
                    {calf.healthStatus === "healthy" ? "Sain" : "Attention"}
                  </Badge>
                </div>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Âge:</span>
                    <span className="font-medium">{calculateCalfAgeInDays(calf.birthDate)} jours</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Poids:</span>
                    <span className="font-bold text-green-700">{calf.currentWeight} kg</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Cible:</span>
                    <span className="font-medium">{calf.targetWeight} kg</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Standard:</span>
                    <Badge variant="outline" className="text-xs">
                      {getNutritionStandardLabel(calf.nutritionStandard)}
                    </Badge>
                  </div>
                </div>
                
                {/* Quick progress bar */}
                <div className="mt-3 pt-3 border-t border-gray-200">
                  <div className="flex justify-between text-xs mb-1">
                    <span>Progression</span>
                    <span className="font-medium">
                      {((calf.currentWeight / calf.targetWeight) * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-gradient-to-r from-green-400 to-green-600 h-2 rounded-full"
                      style={{ width: `${Math.min(100, (calf.currentWeight / calf.targetWeight) * 100)}%` }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Detailed Analysis for Selected Calf */}
      {selectedCalf && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <CalfGrowthAnalysisView
            calf={selectedCalf}
            onRecordWeight={(calfId, weight) => {
              const calf = calves.find(c => c.id === calfId)
              if (calf) {
                const updatedCalf: Calf = {
                  ...calf,
                  currentWeight: weight,
                  weightHistory: [
                    ...(calf.weightHistory || []),
                    { date: new Date().toISOString(), weight },
                  ],
                }
                setCalves(calves.map(c => (c.id === calfId ? updatedCalf : c)))
              }
            }}
          />
        </motion.div>
      )}

      {/* Add Weight Entry Modal */}
      {showWeightEntry && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-xl max-w-sm w-full mx-4">
            <h3 className="text-lg font-bold mb-4">Enregistrer le poids</h3>
            <Input
              type="number"
              placeholder="Poids en kg"
              value={weightToRecord}
              onChange={(e) => setWeightToRecord(e.target.value)}
              className="mb-4"
            />
            <div className="flex gap-2">
              <Button 
                onClick={() => {
                  if (selectedCalf) {
                    handleRecordWeight(selectedCalf.id)
                  }
                }}
                className="bg-green-600"
              >
                Enregistrer
              </Button>
              <Button 
                variant="outline" 
                onClick={() => {
                  setShowWeightEntry(false)
                  setWeightToRecord("")
                }}
              >
                Annuler
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Sub-component for detailed growth analysis
function CalfGrowthAnalysisView({ 
  calf, 
  onRecordWeight 
}: { 
  calf: Calf
  onRecordWeight: (calfId: string, weight: number) => void 
}) {
  const analysis = useMemo(() => analyzeCalfGrowth(calf), [calf])
  const [weightToRecord, setWeightToRecord] = useState("")

  return (
    <Card className="border-2 border-green-200 shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-3">
          <Stethoscope className="h-6 w-6 text-green-600" />
          {calf.name} - Besoin de Croissance / Growth Requirements
          <Badge variant="outline">
            {getNutritionStandardLabel(calf.nutritionStandard)}
          </Badge>
        </CardTitle>
        <div className="flex gap-2">
          <Badge>Âge: {analysis.ageInDays} jours</Badge>
          <Badge variant="secondary">Poids: {calf.currentWeight} kg</Badge>
          <Badge variant="secondary">Cible: {calf.targetWeight} kg</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Main Requirements Display */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Maintenance Requirements */}
          <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-blue-900">
                <Activity className="h-5 w-5 text-blue-600" />
                Besoins de Maintenance / Maintenance Needs
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-white p-4 rounded-lg border border-blue-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-blue-900">Énergie / Energy</span>
                  <Badge variant="outline">UFL/jour</Badge>
                </div>
                <p className="text-2xl font-bold text-blue-900">
                  {analysis.maintenance.energy.toFixed(1)}
                </p>
                <p className="text-xs text-blue-700">
                  Formule: {calf.nutritionStandard === "INRA2018" 
                    ? `0.07 × ${calf.currentWeight}kg^0.75` 
                    : `0.081 × ${calf.currentWeight}kg^0.75`}
                </p>
              </div>

              <div className="bg-white p-4 rounded-lg border border-red-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-red-900">Protéines / Protein</span>
                  <Badge variant="outline">g PDI/jour</Badge>
                </div>
                <p className="text-2xl font-bold text-red-900">
                  {analysis.maintenance.protein.toFixed(0)}
                </p>
                <p className="text-xs text-red-700">
                  Formule: {calf.nutritionStandard === "INRA2018" ? "2.9 × BW^0.75" : "2.9 × BW^0.75"}
                </p>
              </div>

              <div className="bg-white p-4 rounded-lg border border-cyan-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-cyan-900">Calcium / Ca</span>
                  <Badge variant="outline">g/jour</Badge>
                </div>
                <p className="text-2xl font-bold text-cyan-900">
                  {analysis.maintenance.calcium.toFixed(2)}
                </p>
              </div>

              <div className="bg-white p-4 rounded-lg border border-purple-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-purple-900">Phosphore / P</span>
                  <Badge variant="outline">g/jour</Badge>
                </div>
                <p className="text-2xl font-bold text-purple-900">
                  {analysis.maintenance.phosphorus.toFixed(2)}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Growth Requirements */}
          <Card className="border-green-200 bg-gradient-to-br from-green-50 to-emerald-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-green-900">
                <TrendingUp className="h-5 w-5 text-green-600" />
                Besoins de Croissance / Growth Requirements (KEY FEATURE)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-white p-4 rounded-lg border border-green-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-green-900">Énergie / Energy</span>
                  <Badge variant="outline">UFL/jour</Badge>
                </div>
                <p className="text-2xl font-bold text-green-900">
                  {analysis.growth.energy.toFixed(1)}
                </p>
                <p className="text-xs text-green-700">
                  Formule: {calf.nutritionStandard === "INRA2018" ? "4.6 × ADG" : "5.62 × ADG"}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  ADG cible: {calf.targetDailyGain.toFixed(2)} kg/jour
                </p>
              </div>

              <div className="bg-white p-4 rounded-lg border border-red-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-red-900">Protéines / Protein</span>
                  <Badge variant="outline">g PDI/jour</Badge>
                </div>
                <p className="text-2xl font-bold text-red-900">
                  {analysis.growth.protein.toFixed(0)}
                </p>
                <p className="text-xs text-green-700 mt-1">
                  ADG cible: {calf.targetDailyGain.toFixed(2)} kg/jour
                </p>
              </div>

              <div className="bg-white p-4 rounded-lg border border-cyan-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-cyan-900">Calcium / Ca</span>
                  <Badge variant="outline">g/jour</Badge>
                </div>
                <p className="text-2xl font-bold text-cyan-900">
                  {analysis.growth.calcium.toFixed(2)}
                </p>
              </div>

              <div className="bg-white p-4 rounded-lg border border-purple-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-purple-900">Phosphore / P</span>
                  <Badge variant="outline">g/jour</Badge>
                </div>
                <p className="text-2xl font-bold text-purple-900">
                  {analysis.growth.phosphorus.toFixed(2)}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Totals Summary */}
        <Card className="border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-900">
              <Target className="h-5 w-5 text-amber-600" />
              Total des Besoins / Total Requirements (Consolidated)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-3 bg-blue-100 rounded-lg">
                <p className="text-xs text-blue-700">Énergie Totale</p>
                <p className="text-2xl font-bold text-blue-900">
                  {analysis.totals.energy.toFixed(1)} <span className="text-sm">UFL/jour</span>
                </p>
                <p className="text-xs text-blue-600">Maintenance + Croissance</p>
              </div>
              <div className="text-center p-3 bg-red-100 rounded-lg">
                <p className="text-xs text-red-700">Protéines Totales</p>
                <p className="text-2xl font-bold text-red-900">
                  {analysis.totals.protein.toFixed(0)} <span className="text-sm">g PDI/jour</span>
                </p>
                <p className="text-xs text-red-600">Maintenance + Croissance</p>
              </div>
              <div className="text-center p-3 bg-cyan-100 rounded-lg">
                <p className="text-xs text-cyan-700">Calcium Total</p>
                <p className="text-2xl font-bold text-cyan-900">
                  {analysis.totals.calcium.toFixed(2)} <span className="text-sm">g/jour</span>
                </p>
              </div>
              <div className="text-center p-3 bg-purple-100 rounded-lg">
                <p className="text-xs text-purple-700">Phosphore Total</p>
                <p className="text-2xl font-bold text-purple-900">
                  {analysis.totals.phosphorus.toFixed(2)} <span className="text-sm">g/jour</span>
                </p>
              </div>
            </div>
            <div className="mt-4 p-3 bg-white rounded-lg border border-amber-200">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm text-gray-600">Consommation Estimée</span>
                  <p className="text-lg font-bold text-amber-900">
                    {analysis.totals.estimatedDMI.toFixed(1)} kg MS/jour
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-sm text-gray-600">Progression Pondérale</span>
                  <p className="text-lg font-bold text-amber-900">
                    {analysis.weightProgress.toFixed(0)}%
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Weight Entry */}
        <Card className="border-green-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Scale className="h-5 w-5 text-green-600" />
              Enregistrer le poids actuel / Record Current Weight
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Input
                type="number"
                placeholder="Poids en kg"
                value={weightToRecord}
                onChange={(e) => setWeightToRecord(e.target.value)}
                className="flex-1"
              />
              <Button 
                onClick={() => {
                  onRecordWeight(calf.id, parseFloat(weightToRecord))
                  setWeightToRecord("")
                }}
                className="bg-green-600"
              >
                <Plus className="h-4 w-4 mr-2" />
                Enregistrer
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Alerts and Recommendations */}
        <div className="grid md:grid-cols-2 gap-4">
          {analysis.alerts.length > 0 && (
            <Card className="border-l-4 border-l-orange-500">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-orange-600" />
                  Alertes / Alerts ({analysis.alerts.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {analysis.alerts.map((alert, idx) => (
                  <div 
                    key={idx} 
                    className={`p-3 rounded-lg border-l-4 ${
                      alert.type === "critical" ? "bg-red-50 border-red-500" :
                      alert.type === "warning" ? "bg-orange-50 border-orange-500" :
                      "bg-blue-50 border-blue-500"
                    }`}
                  >
                    <p className={`text-sm font-medium ${
                      alert.type === "critical" ? "text-red-900" :
                      alert.type === "warning" ? "text-orange-900" :
                      "text-blue-900"
                    }`}>
                      {alert.message}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card className="border-l-4 border-l-green-500">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                Recommandations / Recommendations
              </CardTitle>
            </CardHeader>
            <CardContent>
              {analysis.recommendations.length > 0 ? (
                <ul className="space-y-2">
                  {analysis.recommendations.map((rec, idx) => (
                    <li key={idx} className="text-sm text-green-800 flex items-start gap-2">
                      <span className="text-green-600 flex-shrink-0">•</span>
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-green-700">Aucune recommandation spéciale nécessaire</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Formula Reference */}
        <Card className="bg-gray-50 border-gray-300">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-gray-900">
              <Info className="h-5 w-5 text-gray-600" />
              Formules Utilisées / Formulas Used (Reference)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-gray-700">
            <p>
              <strong>Énergie de Maintenance:</strong> {calf.nutritionStandard === "INRA2018" ? "0.07" : "0.081"} × BW^0.75 UFL/jour
              <br/>
              (INRA 2018: adapted from heifer formulas, conservative estimate)
            </p>
            <p>
              <strong>Énergie de Croissance:</strong> {calf.nutritionStandard === "INRA2018" ? "4.6" : "5.62"} × ADG UFL/jour
              <br/>
              (INRA 2018: 4.6 UFL/kg gain; NRC 2001: 5.62 UFL/kg gain)
            </p>
            <p>
              <strong>Protéines de Maintenance:</strong> {calf.nutritionStandard === "INRA2018" ? "2.9" : "2.9"} × BW^0.75 g PDI/jour
            </p>
            <p>
              <strong>Protéines de Croissance:</strong> {calf.nutritionStandard === "INRA2018" ? "270" : "230"} × ADG g PDI/jour
            </p>
            <p>
              <strong>Consommation Estimée:</strong> {calf.nutritionStandard === "INRA2018" ? "2.5" : "3.0"}% du poids corporel (kg MS/jour)
            </p>
          </CardContent>
        </Card>
      </CardContent>
    </Card>
  )
}