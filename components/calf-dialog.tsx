"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import type { Calf } from "@/types"
import { generateId } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"
import { 
  validateCalfData, calculateCalfAgeInDays, calculateCurrentADG 
} from "@/lib/calculations"
import { CALF_STANDARDS, DEFAULT_CALF_SETTINGS } from "@/lib/constants"

interface CalfDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  calf?: Calf | null
  onSave: (calf: Calf) => void
}

const BREEDS = Object.keys(CALF_STANDARDS.INRA2018.BREED_FACTORS) as (keyof typeof CALF_STANDARDS.INRA2018.BREED_FACTORS)[]

export function CalfDialog({ open, onOpenChange, calf, onSave }: CalfDialogProps) {
  const [formData, setFormData] = useState<Partial<Calf>>({
    name: "",
    breed: BREEDS[0] || "Holstein",
    sex: "male",
    birthDate: "",
    birthWeight: 30,
    currentWeight: 30,
    targetWeight: 40,
    targetDailyGain: 0.8,
    healthStatus: "healthy",
    nutritionStandard: "INRA2018",
  })

  // Reset form when dialog opens/closes or calf changes
  useEffect(() => {
    if (open) {
      if (calf) {
        setFormData(calf)
      } else {
        setFormData({
          name: "",
          breed: BREEDS[0] || "Holstein",
          sex: "male",
          birthDate: "",
          birthWeight: 30,
          currentWeight: 30,
          targetWeight: 40,
          targetDailyGain: 0.8,
          healthStatus: "healthy",
          nutritionStandard: "INRA2018",
        })
      }
    }
  }, [open, calf])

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
    const autoGain = calculateCurrentADG(formData as any) || getTargetDailyGainByAge(ageInDays)

    const calfToSave: Calf = {
      id: calf?.id || generateId(),
      name: formData.name || "",
      breed: formData.breed || "Holstein",
      sex: formData.sex || "male",
      birthDate: formData.birthDate || "",
      birthWeight: formData.birthWeight || 30,
      currentWeight: formData.currentWeight || 30,
      targetWeight: formData.targetWeight || 40,
      targetDailyGain: formData.targetDailyGain || autoGain,
      healthStatus: formData.healthStatus || "healthy",
      notes: formData.notes,
      nutritionStandard: formData.nutritionStandard || "INRA2018",
      weightHistory: calf?.weightHistory || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    onSave(calfToSave)
    onOpenChange(false)

    toast({
      title: calf ? "Veau mis à jour / Calf updated" : "Veau ajouté / Calf added",
      description: `${calfToSave.name} a été ${calf ? "mis à jour" : "ajouté au troupeau"}`,
      type: "success",
    })
  }

  const updateField = <K extends keyof Calf>(field: K, value: Calf[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  // Auto-calculate target daily gain when birth date changes
  useEffect(() => {
    if (formData.birthDate) {
      const ageInDays = calculateCalfAgeInDays(formData.birthDate)
      const targetGain = getTargetDailyGainByAge(ageInDays)
      setFormData(prev => ({
        ...prev,
        targetDailyGain: targetGain,
      }))
    }
  }, [formData.birthDate])

  const handleDelete = () => {
    onOpenChange(false)
    toast({
      title: "Veau supprimé / Calf removed",
      description: `Le veau ${formData.name} a été retiré`,
      type: "error",
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {calf ? "Modifier le veau / Edit calf" : "Ajouter un veau / Add calf"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Basic Information */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-gray-700 uppercase">Informations de base</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium block mb-1">
                  Nom <span className="text-red-500">*</span>
                </label>
                <Input
                  value={formData.name}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateField("name", e.target.value)}
                  placeholder="Ex: Bousséra"
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">
                  Race <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.breed}
                  onChange={(e) => updateField("breed", e.target.value as Calf["breed"])}
                  className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  {BREEDS.map((breed) => (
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
                  onChange={(e) => updateField("sex", e.target.value as Calf["sex"])}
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
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateField("birthDate", e.target.value)}
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Poids de naissance (kg)</label>
                <Input
                  type="number"
                  min="0"
                  step="10"
                  value={formData.birthWeight}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField("birthWeight", parseFloat(e.target.value) || 0)
                  }
                  placeholder="30"
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Poids actuel (kg)</label>
                <Input
                  type="number"
                  min="0"
                  step="10"
                  value={formData.currentWeight}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField("currentWeight", parseFloat(e.target.value) || 0)
                  }
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Poids cible (kg)</label>
                <Input
                  type="number"
                  min="0"
                  step="10"
                  value={formData.targetWeight}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField("targetWeight", parseFloat(e.target.value) || 0)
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
                    updateField("targetDailyGain", parseFloat(e.target.value) || 0)
                  }
                  placeholder="0.8"
                />
                <p className="text-xs text-green-600 mt-1">
                  Déterminé automatiquement par la date de naissance / Determined automatically by birth date
                </p>
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Statut de santé</label>
                <select
                  value={formData.healthStatus}
                  onChange={(e) => updateField("healthStatus", e.target.value as Calf["healthStatus"])}
                  className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="healthy">Sain / Healthy</option>
                  <option value="sick">Malade / Sick</option>
                  <option value="quarantine">Quarantaine / Quarantine</option>
                  <option value="critical">Critique / Critical</option>
                </select>
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Méthode de référence</label>
                <select
                  value={formData.nutritionStandard}
                  onChange={(e) => updateField("nutritionStandard", e.target.value as Calf["nutritionStandard"])}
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
              <strong>💡 Aide à la saisie:</strong> La date de naissance détermine automatiquement le gain quotidien cible. 
              Standards appliqués: {"INRA 2007 (جداول العجول/العجلات)"}. 
              Nouveaux-nés: 0.8-0.9 kg/jour, Après 30 jours: 0.7-0.8 kg/jour.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Annuler / Cancel / Annuler
            </Button>
            <Button onClick={handleSave}>
              {calf ? "Modifier / Edit" : "Ajouter / Add"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Helper function: get target daily gain by age
 */
function getTargetDailyGainByAge(ageInDays: number): number {
  for (const setting of DEFAULT_CALF_SETTINGS.TARGET_ADG_BY_AGE) {
    if (ageInDays <= setting.maxAgeDays) return setting.target
  }
  return 0.3
}
