"use client"

import { useState } from "react"
import { motion } from "framer-motion"

import {
  Plus,
  Search,
  Edit,
  Trash2,
  Weight,
  AlertCircle,
  CheckCircle,
  TrendingUp,
  Activity,
  Beef,
  Droplet,
  Stethoscope,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, 
  DialogFooter, DialogDescription 
} from "@/components/ui/dialog"
import type { Calf } from "@/types"
import { 
  analyzeCalfGrowth, validateCalfData, getNutritionStandardLabel,
  calculateCalfAgeInDays
} from "@/lib/calculations"
import { toast } from "@/hooks/use-toast"
import { CALF_STANDARDS, DEFAULT_CALF_SETTINGS } from "@/lib/constants"
import { generateId } from "@/lib/utils"

interface CalfManagementProps {
  calves: Calf[]
  setCalves: (calves: Calf[]) => void
}

export function CalfManagement({ calves, setCalves }: CalfManagementProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingCalf, setEditingCalf] = useState<Calf | null>(null)
  const [selectedCalf, setSelectedCalf] = useState<Calf | null>(null)
  const [showGrowthAnalysis, setShowGrowthAnalysis] = useState(false)

  const [formData, setFormData] = useState<Partial<Calf>>({
    name: "",
    breed: "Holstein",
    sex: "male",
    birthDate: "",
    birthWeight: 30,
    currentWeight: 30,
    targetWeight: 40,
    targetDailyGain: 0.8,
    healthStatus: "healthy",
    nutritionStandard: "INRA2018",
  })

  const openAddDialog = () => {
    setEditingCalf(null)
    setFormData({
      name: "",
      breed: "Holstein",
      sex: "male",
      birthDate: "",
      birthWeight: 30,
      currentWeight: 30,
      targetWeight: 40,
      targetDailyGain: 0.8,
      healthStatus: "healthy",
      nutritionStandard: "INRA2018",
    })
    setDialogOpen(true)
  }

  const openEditDialog = (calf: Calf) => {
    setEditingCalf(calf)
    setFormData(calf)
    setDialogOpen(true)
  }

  const handleSave = () => {
    const errors = validateCalfData(formData as Calf)
    if (errors.length > 0) {
      toast({
        title: "❌ Erreur / Error",
        description: errors.join("\n"),
        type: "error",
      })
      return
    }

    // Calculate age-based target daily gain if auto-selected
    const ageInDays = calculateCalfAgeInDays(formData.birthDate as string)
    const autoGain = getTargetDailyGainByAge(ageInDays)

    const calfToSave: Calf = {
      ...formData,
      id: editingCalf?.id || generateId(),
      targetDailyGain: formData.targetDailyGain || autoGain,
      createdAt: editingCalf?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      weightHistory: editingCalf?.weightHistory || [],
    } as Calf

    if (editingCalf) {
      setCalves(calves.map(c => (c.id === editingCalf.id ? calfToSave : c)))
      toast({
        title: "✅ Veau modifié / Calf modified",
        description: `${calfToSave.name} a été mis à jour`,
        type: "success",
      })
    } else {
      setCalves([...calves, calfToSave])
      toast({
        title: "✅ Veau ajouté / Calf added",
        description: `${calfToSave.name} a été ajouté à l'effectif`,
        type: "success",
      })
    }

    setDialogOpen(false)
  }

  const handleDelete = (id: string) => {
    const calf = calves.find(c => c.id === id)
    setCalves(calves.filter(c => c.id !== id))
    toast({
      title: "✅ Veau supprimé / Calf removed",
      description: `${calf?.name} a été retiré de l'effectif`,
      type: "success",
    })
  }

  const filteredCalves = calves.filter(
    (calf) =>
      calf.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      calf.breed.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (calf as any).sex?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl flex items-center gap-3">
            <Beef className="h-8 w-8 text-blue-600" />
            Gestion des Veaux (Naissance à 3 Mois)
          </h1>
          <p className="text-gray-600">Gestion professionnelle des animaux de naissance à 3 mois</p>
        </div>
        <Button onClick={openAddDialog} className="bg-green-600 hover:bg-green-700">
          <Plus className="h-4 w-4 mr-2" />
          Ajouter un veau / Add calf
        </Button>
      </motion.div>

      {/* Search */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="relative"
      >
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          placeholder="Rechercher par nom, race ou sexe..."
          value={searchQuery}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </motion.div>

      {/* Calf Grid */}
      {filteredCalves.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Beef className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">
              {calves.length === 0
                ? "Aucun veau dans l'effectif. Ajoutez-en un pour commencer."
                : "Aucun veau trouvé avec cette recherche."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCalves.map((calf, index) => (
            <motion.div
              key={calf.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Card className="hover:shadow-lg transition-all duration-200 border-2 hover:border-green-200">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg font-bold text-green-900">
                        {calf.name}
                      </CardTitle>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-xs">
                          {calf.breed}
                        </Badge>
                        <Badge 
                          className={
                            calf.healthStatus === "healthy"
                              ? "bg-green-100 text-green-800"
                              : calf.healthStatus === "sick"
                              ? "bg-orange-100 text-orange-800"
                              : calf.healthStatus === "critical"
                              ? "bg-red-100 text-red-800"
                              : "bg-blue-100 text-blue-800"
                          }
                        >
                          {calf.healthStatus === "healthy" ? "Sain / Healthy" :
                           calf.healthStatus === "sick" ? "Malade / Sick" :
                           calf.healthStatus === "critical" ? "Critique / Critical" :
                           "Quarantaine / Quarantine"}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => {
                          setSelectedCalf(calf)
                          setShowGrowthAnalysis(true)
                        }}
                        className="hover:bg-green-100"
                      >
                        <Activity className="h-4 w-4 text-green-600" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => openEditDialog(calf)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(calf.id)}>
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Âge:</span>
                      <span className="font-medium">{(calculateCalfAgeInDays(calf.birthDate) / 30).toFixed(0)} mois</span>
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
                      <span className="text-gray-600">Gain cible:</span>
                      <span className="font-medium">{(calf.targetDailyGain * 30).toFixed(1)} kg/mois</span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-gray-200">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs text-gray-600">Progression pondérale:</span>
                      <span className="text-xs font-medium">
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
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingCalf ? "Modifier le veau / Edit calf" : "Ajouter un veau / Add calf"}
            </DialogTitle>
            <DialogDescription>
              Remplissez les informations du veau. Tous les champs sauf les notes sont obligatoires.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Basic Information */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-700 uppercase">
                Informations de base
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium block mb-1">
                    Nom <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={formData.name}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder="Ex: Bousséra"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">Race</label>
                  <select
                    value={formData.breed}
                    onChange={(e) => setFormData({ ...formData, breed: e.target.value })}
                    className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    {Object.keys(CALF_STANDARDS.INRA2018.BREED_FACTORS).map((breed) => (
                      <option key={breed} value={breed}>
                        {breed}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">Sexe</label>
                  <select
                    value={formData.sex}
                    onChange={(e) => setFormData({ ...formData, sex: e.target.value as "male" | "female" })}
                    className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    <option value="male">Mâle / Male</option>
                    <option value="female">Femelle / Female</option>
                  </select>
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">
                    Date de naissance <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="date"
                    value={formData.birthDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                      const ageInDays = calculateCalfAgeInDays(e.target.value)
                      const newGain = getTargetDailyGainByAge(ageInDays)
                      setFormData({
                        ...formData,
                        birthDate: e.target.value,
                        currentWeight: formData.birthWeight || 30,
                        targetDailyGain: formData.targetDailyGain || newGain,
                      })
                    }}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">Poids de naissance (kg)</label>
                  <Input
                    type="number"
                    min="0"
                    step="0.1"
                    value={formData.birthWeight}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                      const newBirthWeight = parseFloat(e.target.value) || 0
                      setFormData({
                        ...formData,
                        birthWeight: newBirthWeight,
                        currentWeight: newBirthWeight,
                      })
                    }}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">Poids actuel (kg)</label>
                  <Input
                    type="number"
                    min="0"
                    step="0.1"
                    value={formData.currentWeight}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, currentWeight: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">Poids cible (kg)</label>
                  <Input
                    type="number"
                    min="0"
                    step="0.1"
                    value={formData.targetWeight}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, targetWeight: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">Gain quotidien cible (kg/jour)</label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.targetDailyGain}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, targetDailyGain: parseFloat(e.target.value) || 0 })
                    }
                    placeholder="Ex: 0.8"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">Statut de santé</label>
                  <select
                    value={formData.healthStatus}
                    onChange={(e) => setFormData({ ...formData, healthStatus: e.target.value as Calf["healthStatus"] })}
                    className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    {Object.entries(DEFAULT_CALF_SETTINGS.HEALTH_STATUS_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">Méthode de nutrition</label>
                  <select
                    value={formData.nutritionStandard}
                    onChange={(e) => setFormData({ ...formData, nutritionStandard: e.target.value as "INRA2018" | "NRC2001" })}
                    className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    <option value="INRA2018">INRA 2007 (جداول العجول/العجلات)</option>
                    <option value="NRC2001">INRA 2007 (جداول العجول/العجلات)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded">
              <p className="text-sm text-green-900">
                <strong>💡 Aide à la saisie:</strong> La date de naissance détermine automatiquement le gain quotidien cible selon les tables INRA 2007 veaux/génisses.
                Les objectifs de gain varient selon l&apos;âge : nouveau-né (0-30 jours): 0.8-0.9 kg/jour, Jeune (30-60 jours): 0.7-0.8 kg/jour, Adulte (60-90 jours): 0.6-0.7 kg/jour.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Annuler / Cancel
            </Button>
            <Button onClick={handleSave} className="bg-green-600 hover:bg-green-700">
              {editingCalf ? "Modifier / Edit" : "Ajouter / Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Growth Analysis Dialog */}
      {selectedCalf && showGrowthAnalysis && (
        <Dialog open={showGrowthAnalysis} onOpenChange={(open) => {
          if (!open) {
            setSelectedCalf(null)
            setShowGrowthAnalysis(false)
          }
        }}>
          <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Stethoscope className="h-5 w-5 text-green-600" />
                Besoin de croissance - {selectedCalf.name}
              </DialogTitle>
              <DialogDescription>
                Calculatez et visualisez les besoins énergétiques et protéiques pour la croissance.
                Version de référence: {getNutritionStandardLabel(selectedCalf.nutritionStandard)}
              </DialogDescription>
            </DialogHeader>

            {(() => {
              const analysis = analyzeCalfGrowth(selectedCalf)
              return (
                <div className="space-y-6">
                  {/* Summary Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <TrendingUp className="h-5 w-5 text-blue-600" />
                          <h3 className="font-semibold text-blue-900">Total Énergie</h3>
                        </div>
                        <p className="text-2xl font-bold text-blue-900">
                          {analysis.totals.energy.toFixed(1)} <span className="text-sm">UFL/jour</span>
                        </p>
                        <div className="mt-2 space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span className="text-blue-700">Entretien:</span>
                            <span className="font-medium">{analysis.maintenance.energy.toFixed(1)} UFL</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-blue-700">Croissance:</span>
                            <span className="font-medium">{analysis.growth.energy.toFixed(1)} UFL</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="bg-gradient-to-br from-red-50 to-pink-50 border-red-200">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Beef className="h-5 w-5 text-red-600" />
                          <h3 className="font-semibold text-red-900">Total Protéines</h3>
                        </div>
                        <p className="text-2xl font-bold text-red-900">
                          {analysis.totals.protein.toFixed(0)} <span className="text-sm">g PDI/jour</span>
                        </p>
                        <div className="mt-2 space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span className="text-red-700">Entretien:</span>
                            <span className="font-medium">{analysis.maintenance.protein.toFixed(0)} g</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-red-700">Croissance:</span>
                            <span className="font-medium">{analysis.growth.protein.toFixed(0)} g</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="bg-gradient-to-br from-cyan-50 to-teal-50 border-cyan-200">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Droplet className="h-5 w-5 text-cyan-600" />
                          <h3 className="font-semibold text-cyan-900">Minéraux Totaux</h3>
                        </div>
                        <p className="text-lg font-bold text-cyan-900">
                          Ca: {analysis.totals.calcium.toFixed(1)} g | P: {analysis.totals.phosphorus.toFixed(1)} g
                        </p>
                        <div className="mt-2 space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span className="text-cyan-700">Ca:</span>
                            <span className="font-medium">{analysis.maintenance.calcium.toFixed(1)} g</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-cyan-700">P:</span>
                            <span className="font-medium">{analysis.maintenance.phosphorus.toFixed(1)} g</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Activity className="h-5 w-5 text-amber-600" />
                          <h3 className="font-semibold text-amber-900">Consommation</h3>
                        </div>
                        <p className="text-2xl font-bold text-amber-900">
                          {analysis.totals.estimatedDMI.toFixed(1)} <span className="text-sm">kg MS/jour</span>
                        </p>
                        <div className="mt-2 space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span className="text-amber-700">Poids actuel:</span>
                            <span className="font-medium">{analysis.calf.currentWeight} kg</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-amber-700">Cible:</span>
                            <span className="font-medium">{analysis.calf.targetWeight} kg</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Weight Progress */}
                  <Card className="bg-gradient-to-r from-green-50 to-emerald-50 border-green-200">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Weight className="h-5 w-5 text-green-600" />
                        Progression pondérale - {analysis.calf.name}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div className="flex justify-between items-end">
                          <div>
                            <p className="text-sm text-gray-600">Poids actuel</p>
                            <p className="text-2xl font-bold text-green-900">{analysis.calf.currentWeight} kg</p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Poids cible</p>
                            <p className="text-xl font-bold text-green-800">{analysis.calf.targetWeight} kg</p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Progression</p>
                            <p className="text-2xl font-bold text-green-900">{analysis.weightProgress.toFixed(0)}%</p>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span>0 kg</span>
                            <span>{analysis.calf.targetWeight / 2} kg</span>
                            <span>{analysis.calf.targetWeight} kg</span>
                          </div>
                          <div className="w-full bg-gray-300 rounded-full h-4">
                            <div 
                              className="bg-gradient-to-r from-green-500 to-green-600 h-4 rounded-full transition-all duration-500"
                              style={{ width: `${Math.min(100, analysis.weightProgress)}%` }}
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-4 pt-4 border-t border-green-300">
                          <div className="text-center">
                            <p className="text-xs text-gray-600">Âge</p>
                            <p className="text-lg font-bold text-green-900">{analysis.ageInDays} jours</p>
                          </div>
                          <div className="text-center">
                            <p className="text-xs text-gray-600">Gain actuel</p>
                            <p className="text-lg font-bold text-green-900">{(analysis.currentADG * 30).toFixed(1)} kg/mois</p>
                          </div>
                          <div className="text-center">
                            <p className="text-xs text-gray-600">Gain cible</p>
                            <p className="text-lg font-bold text-green-900">{(analysis.targetADG * 30).toFixed(1)} kg/mois</p>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Alerts and Recommendations */}
                  <div className="grid md:grid-cols-2 gap-6">
                    {analysis.alerts.length > 0 && (
                      <Card className="border-l-4 border-l-orange-500">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <AlertCircle className="h-5 w-5 text-orange-600" />
                            Alertes et Recommandations
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {analysis.alerts.map((alert, idx) => (
                            <div 
                              key={idx} 
                              className={`p-3 rounded-lg border-l-4 
                                ${alert.type === "critical" ? "bg-red-50 border-red-500" :
                                 alert.type === "warning" ? "bg-orange-50 border-orange-500" :
                                 "bg-blue-50 border-blue-500"}
                              `}
                            >
                              <p className={`text-sm font-medium 
                                ${alert.type === "critical" ? "text-red-900" :
                                 alert.type === "warning" ? "text-orange-900" :
                                 "text-blue-900"}
                              `}
                              >
                                {alert.message}
                              </p>
                              <p className="text-xs mt-1">
                                Catégorie: {alert.category}
                              </p>
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    )}

                    {analysis.recommendations.length > 0 && (
                      <Card className="border-l-4 border-l-green-500">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <CheckCircle className="h-5 w-5 text-green-600" />
                            Recommandations
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <ul className="space-y-2">
                            {analysis.recommendations.map((rec, idx) => (
                              <li key={idx} className="text-sm text-green-800 flex items-start gap-2">
                                <span className="text-green-600 flex-shrink-0">•</span>
                                <span>{rec}</span>
                              </li>
                            ))}
                          </ul>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                </div>
              )
            })()}

            <DialogFooter>
              <Button 
                onClick={() => {
                  setSelectedCalf(null)
                  setShowGrowthAnalysis(false)
                }}
              >
                Fermer / Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

// Helper function to get target daily gain by age
function getTargetDailyGainByAge(ageInDays: number): number {
  for (const setting of DEFAULT_CALF_SETTINGS.TARGET_ADG_BY_AGE) {
    if (ageInDays <= setting.maxAgeDays) return setting.target
  }
  return 0.3
}