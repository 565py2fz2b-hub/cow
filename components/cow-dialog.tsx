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
import type { Cow } from "@/types"
import { generateId } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"

interface CowDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  cow?: Cow | null
  onSave: (cow: Cow) => void
}

const BREEDS = [
  "Holstein",
  "Montbéliarde",
  "Normande",
  "Prim'Holstein",
  "Jersey",
  "Brune",
  "Simmental",
  "Tarentaise",
] as const

const PREGNANCY_STATUS = [
  { value: "open", label: "Ouverte" },
  { value: "pregnant", label: "Gestante" },
  { value: "dry", label: "Tarie" },
] as const

export function CowDialog({ open, onOpenChange, cow, onSave }: CowDialogProps) {
  const [formData, setFormData] = useState<Partial<Cow>>({
    name: "",
    earTag: "",
    breed: "Holstein",
    birthDate: "",
    weight: 600,
    lactationNumber: 1,
    daysInMilk: 0,
    dailyMilkProduction: 0,
    milkFat: 4.0,
    milkProtein: 3.2,
    bodyConditionScore: 3.0,
    pregnancyStatus: "open",
    daysPregnant: undefined,
    calvingDate: undefined,
    lastCalvingDate: undefined,
    geneticIndex: undefined,
    notes: "",
  })

  // Reset form when dialog opens/closes or cow changes
  useEffect(() => {
    if (open) {
      if (cow) {
        setFormData(cow)
      } else {
        setFormData({
          name: "",
          earTag: "",
          breed: "Holstein",
          birthDate: "",
          weight: 600,
          lactationNumber: 1,
          daysInMilk: 0,
          dailyMilkProduction: 0,
          milkFat: 4.0,
          milkProtein: 3.2,
          bodyConditionScore: 3.0,
          pregnancyStatus: "open",
          daysPregnant: undefined,
          calvingDate: undefined,
          lastCalvingDate: undefined,
          geneticIndex: undefined,
          notes: "",
        })
      }
    }
  }, [open, cow])

  const handleSave = () => {
    // Validation
    if (!formData.name?.trim()) {
      toast({
        title: "Erreur",
        description: "Le nom de la vache est obligatoire",
        variant: "destructive",
      })
      return
    }

    if (!formData.earTag?.trim()) {
      toast({
        title: "Erreur",
        description: "Le numéro de boucle est obligatoire",
        variant: "destructive",
      })
      return
    }

    if (!formData.birthDate) {
      toast({
        title: "Erreur",
        description: "La date de naissance est obligatoire",
        variant: "destructive",
      })
      return
    }

    // Additional validations
    if (formData.bodyConditionScore && (formData.bodyConditionScore < 1 || formData.bodyConditionScore > 5)) {
      toast({
        title: "Erreur",
        description: "La note d'état corporel doit être entre 1 et 5",
        variant: "destructive",
      })
      return
    }

    if (formData.milkFat && formData.milkFat < 0) {
      toast({
        title: "Erreur",
        description: "Le taux butyreux ne peut pas être négatif",
        variant: "destructive",
      })
      return
    }

    if (formData.milkProtein && formData.milkProtein < 0) {
      toast({
        title: "Erreur",
        description: "Le taux protéique ne peut pas être négatif",
        variant: "destructive",
      })
      return
    }

    // Create complete cow object
    const completeCow: Cow = {
      id: cow?.id || generateId(),
      name: formData.name,
      earTag: formData.earTag,
      breed: formData.breed || "Holstein",
      birthDate: formData.birthDate,
      weight: formData.weight || 600,
      lactationNumber: formData.lactationNumber || 1,
      daysInMilk: formData.daysInMilk || 0,
      dailyMilkProduction: formData.dailyMilkProduction || 0,
      milkFat: formData.milkFat || 4.0,
      milkProtein: formData.milkProtein || 3.2,
      bodyConditionScore: formData.bodyConditionScore || 3.0,
      pregnancyStatus: formData.pregnancyStatus || "open",
      daysPregnant: formData.daysPregnant,
      calvingDate: formData.calvingDate,
      lastCalvingDate: formData.lastCalvingDate,
      geneticIndex: formData.geneticIndex,
      notes: formData.notes,
    }

    onSave(completeCow)
    onOpenChange(false)

    toast({
      title: cow ? "Vache modifiée" : "Vache ajoutée",
      description: `${completeCow.name} a été ${cow ? "mise à jour" : "ajoutée au troupeau"}`,
    })
  }

  const updateField = <K extends keyof Cow>(field: K, value: Cow[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{cow ? "Modifier la vache" : "Ajouter une vache"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Informations de base */}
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
                  placeholder="Ex: Marguerite"
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">
                  Numéro de boucle <span className="text-red-500">*</span>
                </label>
                <Input
                  value={formData.earTag}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateField("earTag", e.target.value)}
                  placeholder="Ex: FR1234567890"
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Race</label>
                <select
                  value={formData.breed}
                  onChange={(e) => updateField("breed", e.target.value)}
                  className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                  Date de naissance <span className="text-red-500">*</span>
                </label>
                <Input
                  type="date"
                  value={formData.birthDate}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateField("birthDate", e.target.value)}
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Poids (kg)</label>
                <Input
                  type="number"
                  min="0"
                  step="10"
                  value={formData.weight}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField("weight", parseFloat(e.target.value) || 0)
                  }
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Index génétique (ISU)</label>
                <Input
                  type="number"
                  step="1"
                  value={formData.geneticIndex || ""}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField("geneticIndex", e.target.value ? parseFloat(e.target.value) : undefined)
                  }
                  placeholder="Optionnel"
                />
              </div>
            </div>
          </div>

          {/* Production et lactation */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-gray-700 uppercase">Production et lactation</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium block mb-1">Numéro de lactation</label>
                <Input
                  type="number"
                  min="1"
                  value={formData.lactationNumber}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField("lactationNumber", parseInt(e.target.value) || 1)
                  }
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Jours en lait</label>
                <Input
                  type="number"
                  min="0"
                  value={formData.daysInMilk}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField("daysInMilk", parseInt(e.target.value) || 0)
                  }
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Production laitière (L/jour)</label>
                <Input
                  type="number"
                  min="0"
                  step="0.1"
                  value={formData.dailyMilkProduction}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField("dailyMilkProduction", parseFloat(e.target.value) || 0)
                  }
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Taux butyreux - TB (%)</label>
                <Input
                  type="number"
                  min="0"
                  step="0.1"
                  value={formData.milkFat}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField("milkFat", parseFloat(e.target.value) || 0)
                  }
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Taux protéique - TP (%)</label>
                <Input
                  type="number"
                  min="0"
                  step="0.1"
                  value={formData.milkProtein}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField("milkProtein", parseFloat(e.target.value) || 0)
                  }
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Note d'état corporel (1-5)</label>
                <Input
                  type="number"
                  min="1"
                  max="5"
                  step="0.25"
                  value={formData.bodyConditionScore}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField("bodyConditionScore", parseFloat(e.target.value) || 3.0)
                  }
                />
              </div>
            </div>
          </div>

          {/* Reproduction */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-gray-700 uppercase">Reproduction</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium block mb-1">Statut de gestation</label>
                <select
                  value={formData.pregnancyStatus}
                  onChange={(e) => updateField("pregnancyStatus", e.target.value as Cow["pregnancyStatus"])}
                  className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {PREGNANCY_STATUS.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </select>
              </div>

              {formData.pregnancyStatus === "pregnant" && (
                <div>
                  <label className="text-sm font-medium block mb-1">Jours de gestation</label>
                  <Input
                    type="number"
                    min="0"
                    max="285"
                    value={formData.daysPregnant || ""}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      updateField("daysPregnant", e.target.value ? parseInt(e.target.value) : undefined)
                    }
                    placeholder="Optionnel"
                  />
                </div>
              )}

              <div>
                <label className="text-sm font-medium block mb-1">Date de vêlage prévue</label>
                <Input
                  type="date"
                  value={formData.calvingDate || ""}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField("calvingDate", e.target.value || undefined)
                  }
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Dernier vêlage</label>
                <Input
                  type="date"
                  value={formData.lastCalvingDate || ""}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateField("lastCalvingDate", e.target.value || undefined)
                  }
                />
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <label className="text-sm font-medium block">Notes</label>
            <textarea
              value={formData.notes || ""}
              onChange={(e) => updateField("notes", e.target.value)}
              className="w-full min-h-[80px] px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Informations complémentaires..."
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button onClick={handleSave}>{cow ? "Modifier" : "Ajouter"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
