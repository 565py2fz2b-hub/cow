"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Plus, Search, Trash2, Edit, Users } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import type { Cow, ProductionGroup } from "@/types"
import { generateId, calculateAge } from "@/lib/utils"
import { calculateDaysPregnant } from "@/lib/calculations"
import { toast } from "@/hooks/use-toast"

interface HerdManagementProps {
  cows: Cow[]
  setCows: (cows: Cow[]) => void
  groups?: ProductionGroup[]
}

export function HerdManagement({ cows, setCows, groups = [] }: HerdManagementProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingCow, setEditingCow] = useState<Cow | null>(null)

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
    calvingDate: "",
  })

  const openAddDialog = () => {
    setEditingCow(null)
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
      calvingDate: "",
    })
    setDialogOpen(true)
  }

  const openEditDialog = (cow: Cow) => {
    setEditingCow(cow)
    setFormData(cow)
    setDialogOpen(true)
  }

  const handleSave = () => {
    if (!formData.name || !formData.earTag || !formData.birthDate) {
      toast({
        title: "Erreur",
        description: "Veuillez remplir tous les champs obligatoires",
        type: "error",
      })
      return
    }

    const calculatedDaysPregnant = 
      formData.pregnancyStatus === "pregnant" && formData.calvingDate
        ? calculateDaysPregnant(formData.calvingDate)
        : formData.pregnancyStatus === "pregnant" 
        ? formData.daysPregnant 
        : undefined;

    const isHeifer = (formData.lactationNumber === 1 || formData.lactationNumber === 2);

    const completeCowData = {
      ...formData,
      isHeifer,
      daysPregnant: calculatedDaysPregnant,
      healthStatus: formData.healthStatus || "healthy"
    };

    if (editingCow) {
      setCows(cows.map((c) => (c.id === editingCow.id ? { ...completeCowData, id: editingCow.id } as Cow : c)))
      toast({
        title: "Vache modifiée",
        description: `${formData.name} a été mise à jour`,
        type: "success",
      })
    } else {
      const newCow: Cow = {
        ...completeCowData,
        id: generateId(),
      } as Cow
      setCows([...cows, newCow])
      toast({
        title: "Vache ajoutée",
        description: `${formData.name} a été ajoutée au troupeau`,
        type: "success",
      })
    }

    setDialogOpen(false)
  }

  const handleDelete = (id: string) => {
    const cow = cows.find((c) => c.id === id)
    setCows(cows.filter((c) => c.id !== id))
    toast({
      title: "Vache supprimée",
      description: `${cow?.name} a été retirée du troupeau`,
      type: "success",
    })
  }

  const filteredCows = cows.filter(
    (cow) =>
      cow.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cow.earTag.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Gestion du Troupeau</h1>
          <p className="text-gray-600">Gérez vos vaches laitières</p>
        </div>
        <Button onClick={openAddDialog}>
          <Plus className="h-4 w-4 mr-2" />
          Ajouter une vache
        </Button>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="relative"
      >
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          placeholder="Rechercher par nom ou numéro de boucle..."
          value={searchQuery}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </motion.div>

      {filteredCows.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">
              {cows.length === 0
                ? "Aucune vache dans le troupeau. Ajoutez-en une pour commencer."
                : "Aucune vache trouvée avec cette recherche."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCows.map((cow, index) => (
            <motion.div
              key={cow.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg">{cow.name}</CardTitle>
                      <p className="text-sm text-gray-600">Boucle: {cow.earTag}</p>
                      <div className="flex gap-2 mt-2 flex-wrap">
                        <Badge variant="outline">{cow.breed}</Badge>
                        <Badge
                          className={
                            cow.pregnancyStatus === "pregnant"
                              ? "bg-purple-100 text-purple-800"
                              : cow.pregnancyStatus === "dry"
                              ? "bg-gray-100 text-gray-800"
                              : "bg-green-100 text-green-800"
                          }
                        >
                          {cow.pregnancyStatus === "pregnant"
                            ? "Gestante"
                            : cow.pregnancyStatus === "dry"
                            ? "Tarie"
                            : "Ouverte"}
                        </Badge>
                        {(() => {
                          const group = groups.find((g) => g.id === cow.groupId)
                          if (!group) return null
                          return (
                            <Badge
                              style={{ backgroundColor: `${group.color}20`, color: group.color }}
                              className="border-0"
                            >
                              {group.name}
                            </Badge>
                          )
                        })()}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEditDialog(cow)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(cow.id)}>
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Âge:</span>
                      <span className="font-medium">{calculateAge(cow.birthDate)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Lactation:</span>
                      <span className="font-medium">N°{cow.lactationNumber}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Jours en lait:</span>
                      <span className="font-medium">{cow.daysInMilk} j</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Production:</span>
                      <span className="font-bold text-blue-600">{cow.dailyMilkProduction} L/j</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">NEC:</span>
                      <span
                        className={`font-medium ${
                          cow.bodyConditionScore < 2.5 || cow.bodyConditionScore > 4
                            ? "text-red-600"
                            : "text-green-600"
                        }`}
                      >
                        {cow.bodyConditionScore.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingCow ? "Modifier la vache" : "Ajouter une vache"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Nom *</label>
                <Input
                  value={formData.name}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">Numéro de boucle *</label>
                <Input
                  value={formData.earTag}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, earTag: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">Race</label>
                <select
                  value={formData.breed}
                  onChange={(e) => setFormData({ ...formData, breed: e.target.value })}
                  className="w-full h-10 px-3 border border-gray-300 rounded-md"
                >
                  <option value="Holstein">Holstein</option>
                  <option value="Montbéliarde">Montbéliarde</option>
                  <option value="Normande">Normande</option>
                  <option value="Prim'Holstein">Prim'Holstein</option>
                  <option value="Jersey">Jersey</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Date de naissance *</label>
                <Input
                  type="date"
                  value={formData.birthDate}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, birthDate: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">Poids (kg)</label>
                <Input
                  type="number"
                  value={formData.weight}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, weight: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">N° Lactation</label>
                <Input
                  type="number"
                  value={formData.lactationNumber}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, lactationNumber: parseInt(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">Jours en lait</label>
                <Input
                  type="number"
                  value={formData.daysInMilk}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, daysInMilk: parseInt(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">Production (L/jour)</label>
                <Input
                  type="number"
                  value={formData.dailyMilkProduction}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, dailyMilkProduction: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">TB (%)</label>
                <Input
                  type="number"
                  step="0.1"
                  value={formData.milkFat}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, milkFat: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">TP (%)</label>
                <Input
                  type="number"
                  step="0.1"
                  value={formData.milkProtein}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, milkProtein: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">Note d'État Corporel</label>
                <Input
                  type="number"
                  step="0.25"
                  min="1"
                  max="5"
                  value={formData.bodyConditionScore}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, bodyConditionScore: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">Statut de gestation</label>
                <select
                  value={formData.pregnancyStatus}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      pregnancyStatus: e.target.value as Cow["pregnancyStatus"],
                    })
                  }
                  className="w-full h-10 px-3 border border-gray-300 rounded-md"
                >
                  <option value="open">Ouverte</option>
                  <option value="pregnant">Gestante</option>
                  <option value="dry">Tarie</option>
                </select>
              </div>
              {formData.pregnancyStatus === "pregnant" && (
                <div>
                  <label className="text-sm font-medium">Date de vêlage prévue</label>
                  <Input
                    type="date"
                    value={formData.calvingDate || ""}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, calvingDate: e.target.value || undefined })
                    }
                  />
                  <p className="text-xs text-gray-500 mt-1">يُستخدم لحساب أيام الحمل تلقائياً</p>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Annuler
            </Button>
            <Button onClick={handleSave}>{editingCow ? "Modifier" : "Ajouter"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
