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
  validateCalfData,
  calculateCalfAgeInDays,
} from "@/lib/calculations"
import { CALF_STANDARDS } from "@/lib/constants"

interface CalfDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  calf?: Calf | null
  onSave: (calf: Calf) => void
}

const BREEDS = Object.keys(
  CALF_STANDARDS.INRA2018.BREED_FACTORS
) as (keyof typeof CALF_STANDARDS.INRA2018.BREED_FACTORS)[]

export function CalfDialog({
  open,
  onOpenChange,
  calf,
  onSave,
}: CalfDialogProps) {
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

  useEffect(() => {
    if (!open) return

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

    const ageInDays = calculateCalfAgeInDays(formData.birthDate as string)
    const autoGain = getTargetDailyGainByAge(ageInDays)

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
      createdAt: calf?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    onSave(calfToSave)
    onOpenChange(false)

    toast({
      title: calf
        ? "Veau mis à jour / Calf updated"
        : "Veau ajouté / Calf added",
      description: `${calfToSave.name} a été ${
        calf ? "mis à jour" : "ajouté au troupeau"
      }`,
      type: "success",
    })
  }

  const updateField = <K extends keyof Calf>(
    field: K,
    value: Calf[K]
  ) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  useEffect(() => {
    if (!formData.birthDate) return

    const ageInDays = calculateCalfAgeInDays(formData.birthDate)
    const targetGain = getTargetDailyGainByAge(ageInDays)

    setFormData((previous) => ({
      ...previous,
      targetDailyGain: targetGain,
    }))
  }, [formData.birthDate])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {calf
              ? "Modifier le veau / Edit calf"
              : "Ajouter un veau / Add calf"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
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
                  value={formData.name || ""}
                  onChange={(event) =>
                    updateField("name", event.target.value)
                  }
                  placeholder="Ex: Bousséra"
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">
                  Race <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.breed || ""}
                  onChange={(event) =>
                    updateField(
                      "breed",
                      event.target.value as Calf["breed"]
                    )
                  }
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
                <label className="text-sm font-medium block mb-1">
                  Sexe
                </label>
                <select
                  value={formData.sex || "male"}
                  onChange={(event) =>
                    updateField(
                      "sex",
                      event.target.value as Calf["sex"]
                    )
                  }
                  className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="male">Mâle / Male</option>
                  <option value="female">Femelle / Female</option>
                </select>
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">
                  Date de naissance{" "}
                  <span className="text-red-500">*</span>
                </label>
                <Input
                  type="date"
                  value={formData.birthDate || ""}
                  onChange={(event) =>
                    updateField("birthDate", event.target.value)
                  }
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">
                  Poids de naissance (kg)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="10"
                  value={formData.birthWeight ?? 30}
                  onChange={(event) =>
                    updateField(
                      "birthWeight",
                      parseFloat(event.target.value) || 0
                    )
                  }
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">
                  Poids actuel (kg)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="10"
                  value={formData.currentWeight ?? 30}
                  onChange={(event) =>
                    updateField(
                      "currentWeight",
                      parseFloat(event.target.value) || 0
                    )
                  }
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">
                  Poids cible (kg)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="10"
                  value={formData.targetWeight ?? 40}
                  onChange={(event) =>
                    updateField(
                      "targetWeight",
                      parseFloat(event.target.value) || 0
                    )
                  }
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">
                  Gain quotidien cible (kg/jour)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.targetDailyGain ?? 0.8}
                  onChange={(event) =>
                    updateField(
                      "targetDailyGain",
                      parseFloat(event.target.value) || 0
                    )
                  }
                  placeholder="0.8"
                />
                <p className="text-xs text-green-600 mt-1">
                  Déterminé automatiquement par la date de naissance /
                  Determined automatically by birth date
                </p>
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">
                  Statut de santé
                </label>
                <select
                  value={formData.healthStatus || "healthy"}
                  onChange={(event) =>
                    updateField(
                      "healthStatus",
                      event.target.value as Calf["healthStatus"]
                    )
                  }
                  className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="healthy">Sain / Healthy</option>
                  <option value="sick">Malade / Sick</option>
                  <option value="quarantine">
                    Quarantaine / Quarantine
                  </option>
                  <option value="critical">Critique / Critical</option>
                </select>
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">
                  Méthode de référence
                </label>
                <select
                  value={formData.nutritionStandard || "INRA2018"}
                  onChange={(event) =>
                    updateField(
                      "nutritionStandard",
                      event.target.value as Calf["nutritionStandard"]
                    )
                  }
                  className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="INRA2018">INRA 2018</option>
                  <option value="NRC2001">NRC 2001</option>
                </select>
              </div>
            </div>
          </div>

          <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded">
            <p className="text-sm text-green-900">
              <strong>Aide à la saisie:</strong> La date de naissance
              détermine automatiquement le gain quotidien cible. Standards
              appliqués:{" "}
              {formData.nutritionStandard === "INRA2018"
                ? "INRA 2018"
                : "NRC 2001"}
              . Nouveaux-nés: 0.8-0.9 kg/jour, après 30 jours:
              0.7-0.8 kg/jour.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Annuler / Cancel
          </Button>

          <Button onClick={handleSave}>
            {calf ? "Modifier / Edit" : "Ajouter / Add"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function getTargetDailyGainByAge(ageInDays: number): number {
  if (ageInDays <= 30) return 0.85
  if (ageInDays <= 60) return 0.75
  if (ageInDays <= 90) return 0.65
  return 0.3
}
