"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Plus, Search, Trash2, Edit, Users } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { CowDialog } from "@/components/cow-dialog"
import type { Cow, ProductionGroup } from "@/types"
import { calculateAge } from "@/lib/utils"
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

  const openAddDialog = () => {
    setEditingCow(null)
    setDialogOpen(true)
  }

  const openEditDialog = (cow: Cow) => {
    setEditingCow(cow)
    setDialogOpen(true)
  }

  const handleSave = (savedCow: Cow) => {
    if (editingCow) {
      setCows(cows.map((currentCow) => currentCow.id === savedCow.id ? savedCow : currentCow))
    } else {
      setCows([...cows, savedCow])
    }
    setDialogOpen(false)
    setEditingCow(null)
  }

  const handleDelete = (id: string) => {
    const cow = cows.find((currentCow) => currentCow.id === id)
    if (!cow) return
    if (!window.confirm(`Supprimer ${cow.name} du troupeau ?`)) return

    setCows(cows.filter((currentCow) => currentCow.id !== id))
    toast({
      title: "Vache supprimée",
      description: `${cow.name} a été retirée du troupeau`,
      type: "success",
    })
  }

  const normalizedSearch = searchQuery.trim().toLocaleLowerCase("fr")
  const filteredCows = cows.filter((cow) =>
    cow.name.toLocaleLowerCase("fr").includes(normalizedSearch) ||
    cow.earTag.toLocaleLowerCase("fr").includes(normalizedSearch)
  )

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
      >
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl">Gestion du troupeau</h1>
          <p className="text-gray-600">Gérez vos vaches laitières</p>
        </div>
        <Button onClick={openAddDialog} className="min-h-11">
          <Plus className="mr-2 h-4 w-4" />
          Ajouter une vache
        </Button>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="relative"
      >
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <Input
          placeholder="Rechercher par nom ou numéro de boucle..."
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          className="min-h-11 pl-10"
        />
      </motion.div>

      {filteredCows.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="mx-auto mb-4 h-12 w-12 text-gray-400" />
            <p className="text-gray-500">
              {cows.length === 0
                ? "Aucune vache dans le troupeau. Ajoutez-en une pour commencer."
                : "Aucune vache trouvée avec cette recherche."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredCows.map((cow, index) => {
            const group = groups.find((candidate) => candidate.id === cow.groupId)
            return (
              <motion.div
                key={cow.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card className="h-full transition-shadow hover:shadow-lg">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <CardTitle className="truncate text-lg">{cow.name}</CardTitle>
                        <p className="text-sm text-gray-600">Boucle : {cow.earTag}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Badge variant="outline">{cow.breed}</Badge>
                          <Badge className={cow.pregnancyStatus === "pregnant" ? "bg-purple-100 text-purple-800" : cow.pregnancyStatus === "dry" ? "bg-gray-100 text-gray-800" : "bg-green-100 text-green-800"}>
                            {cow.pregnancyStatus === "pregnant" ? "Gestante" : cow.pregnancyStatus === "dry" ? "Tarie" : "Ouverte"}
                          </Badge>
                          {group && (
                            <Badge style={{ backgroundColor: `${group.color}20`, color: group.color }} className="border-0">
                              {group.name}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Modifier ${cow.name}`} onClick={() => openEditDialog(cow)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label={`Supprimer ${cow.name}`} onClick={() => handleDelete(cow.id)}>
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 text-sm">
                      <Row label="Âge" value={calculateAge(cow.birthDate)} />
                      <Row label="Lactation" value={`N°${cow.lactationNumber}`} />
                      <Row label="Jours en lait" value={`${cow.daysInMilk} j`} />
                      <Row label="Production" value={`${cow.dailyMilkProduction} L/j`} valueClass="font-bold text-blue-600" />
                      <Row label="NEC" value={cow.bodyConditionScore.toFixed(1)} valueClass={cow.bodyConditionScore <= 2.5 || cow.bodyConditionScore > 4 ? "font-medium text-red-600" : "font-medium text-green-600"} />
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}

      <CowDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open)
          if (!open) setEditingCow(null)
        }}
        cow={editingCow}
        onSave={handleSave}
      />
    </div>
  )
}

function Row({ label, value, valueClass = "font-medium" }: { label: string; value: React.ReactNode; valueClass?: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-gray-600">{label} :</span>
      <span className={valueClass}>{value}</span>
    </div>
  )
}
