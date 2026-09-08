"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Plus, Search, Trash2, Edit, Wheat } from "lucide-react"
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
import { DEFAULT_FEED_LIBRARY } from "@/lib/constants"
import type { FeedIngredient } from "@/types"
import { generateId } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"

interface FeedLibraryProps {
  feedLibrary: FeedIngredient[]
  setFeedLibrary: (feeds: FeedIngredient[]) => void
}

export function FeedLibrary({ feedLibrary, setFeedLibrary }: FeedLibraryProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingFeed, setEditingFeed] = useState<FeedIngredient | null>(null)
  const [selectedType, setSelectedType] = useState<string>("all")

  const [formData, setFormData] = useState<Partial<FeedIngredient>>({
    name: "",
    type: "forage",
    dryMatter: 0,
    crudeProtein: 0,
    digestibleProtein: 0,
    ufl: 0,
    ufv: 0,
    ndf: 0,
    adf: 0,
    calcium: 0,
    phosphorus: 0,
    magnesium: 0,
    potassium: 0,
    sodium: 0,
    price: 0,
    availability: 0,
  })

  const loadDefaultLibrary = () => {
    setFeedLibrary(DEFAULT_FEED_LIBRARY)
    toast({
      title: "Bibliothèque chargée",
      description: "Les aliments INRA par défaut ont été ajoutés",
    })
  }

  const openAddDialog = () => {
    setEditingFeed(null)
    setFormData({
      name: "",
      type: "forage",
      dryMatter: 0,
      crudeProtein: 0,
      digestibleProtein: 0,
      ufl: 0,
      ufv: 0,
      ndf: 0,
      adf: 0,
      calcium: 0,
      phosphorus: 0,
      magnesium: 0,
      potassium: 0,
      sodium: 0,
      price: 0,
      availability: 0,
    })
    setDialogOpen(true)
  }

  const openEditDialog = (feed: FeedIngredient) => {
    setEditingFeed(feed)
    setFormData(feed)
    setDialogOpen(true)
  }

  const handleSave = () => {
    if (!formData.name || !formData.type) {
      toast({
        title: "Erreur",
        description: "Veuillez remplir tous les champs obligatoires",
        variant: "destructive",
      })
      return
    }

    if (editingFeed) {
      setFeedLibrary(
        feedLibrary.map((f) =>
          f.id === editingFeed.id ? { ...formData, id: editingFeed.id } as FeedIngredient : f
        )
      )
      toast({
        title: "Aliment modifié",
        description: `${formData.name} a été mis à jour`,
      })
    } else {
      const newFeed: FeedIngredient = {
        ...formData,
        id: generateId(),
      } as FeedIngredient
      setFeedLibrary([...feedLibrary, newFeed])
      toast({
        title: "Aliment ajouté",
        description: `${formData.name} a été ajouté à la bibliothèque`,
      })
    }

    setDialogOpen(false)
  }

  const handleDelete = (id: string) => {
    const feed = feedLibrary.find(f => f.id === id)
    setFeedLibrary(feedLibrary.filter((f) => f.id !== id))
    toast({
      title: "Aliment supprimé",
      description: `${feed?.name} a été retiré de la bibliothèque`,
    })
  }

  const filteredFeeds = feedLibrary.filter((feed) => {
    const matchesSearch = feed.name.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesType = selectedType === "all" || feed.type === selectedType
    return matchesSearch && matchesType
  })

  const typeColors = {
    forage: "bg-green-100 text-green-800",
    concentrate: "bg-yellow-100 text-yellow-800",
    mineral: "bg-blue-100 text-blue-800",
    supplement: "bg-purple-100 text-purple-800",
  }

  const typeLabels = {
    forage: "Fourrage",
    concentrate: "Concentré",
    mineral: "Minéral",
    supplement: "Supplément",
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Bibliothèque d'Aliments</h1>
          <p className="text-gray-600">Gérez vos ingrédients avec les valeurs INRA</p>
        </div>
        <div className="flex gap-2">
          {feedLibrary.length === 0 && (
            <Button onClick={loadDefaultLibrary} variant="outline">
              <Wheat className="h-4 w-4 mr-2" />
              Charger bibliothèque INRA
            </Button>
          )}
          <Button onClick={openAddDialog}>
            <Plus className="h-4 w-4 mr-2" />
            Ajouter un aliment
          </Button>
        </div>
      </motion.div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-col md:flex-row gap-4"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Rechercher un aliment..."
            value={searchQuery}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={selectedType === "all" ? "default" : "outline"}
            onClick={() => setSelectedType("all")}
            size="sm"
          >
            Tous
          </Button>
          {Object.entries(typeLabels).map(([key, label]) => (
            <Button
              key={key}
              variant={selectedType === key ? "default" : "outline"}
              onClick={() => setSelectedType(key)}
              size="sm"
            >
              {label}
            </Button>
          ))}
        </div>
      </motion.div>

      {/* Feed Grid */}
      {filteredFeeds.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Wheat className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">
              {feedLibrary.length === 0
                ? "Aucun aliment dans la bibliothèque. Ajoutez-en un ou chargez la bibliothèque INRA."
                : "Aucun aliment trouvé avec ces filtres."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFeeds.map((feed, index) => (
            <motion.div
              key={feed.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg">{feed.name}</CardTitle>
                      <Badge className={`mt-2 ${typeColors[feed.type]}`}>
                        {typeLabels[feed.type]}
                      </Badge>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditDialog(feed)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(feed.id)}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">MS:</span>
                      <span className="font-medium">{feed.dryMatter}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">MAT:</span>
                      <span className="font-medium">{feed.crudeProtein}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">UFL:</span>
                      <span className="font-medium">{feed.ufl.toFixed(2)}/kg MS</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">PDI:</span>
                      <span className="font-medium">{feed.digestibleProtein}g/kg</span>
                    </div>
                    <div className="flex justify-between border-t pt-2 mt-2">
                      <span className="text-gray-600">Prix:</span>
                      <span className="font-bold text-green-600">{feed.price.toFixed(2)} €/kg MS</span>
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
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingFeed ? "Modifier l'aliment" : "Ajouter un aliment"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="text-sm font-medium">Nom</label>
                <Input
                  value={formData.name}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">Type</label>
                <select
                  value={formData.type}
                  onChange={(e) =>
                    setFormData({ ...formData, type: e.target.value as FeedIngredient["type"] })
                  }
                  className="w-full h-10 px-3 border border-gray-300 rounded-md"
                >
                  <option value="forage">Fourrage</option>
                  <option value="concentrate">Concentré</option>
                  <option value="mineral">Minéral</option>
                  <option value="supplement">Supplément</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">MS (%)</label>
                <Input
                  type="number"
                  value={formData.dryMatter}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, dryMatter: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">MAT (% MS)</label>
                <Input
                  type="number"
                  value={formData.crudeProtein}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, crudeProtein: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">PDI (g/kg MS)</label>
                <Input
                  type="number"
                  value={formData.digestibleProtein}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, digestibleProtein: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">UFL (/kg MS)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.ufl}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, ufl: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">UFV (/kg MS)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.ufv}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, ufv: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">NDF (% MS)</label>
                <Input
                  type="number"
                  value={formData.ndf}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, ndf: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">ADF (% MS)</label>
                <Input
                  type="number"
                  value={formData.adf}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, adf: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">Calcium (g/kg MS)</label>
                <Input
                  type="number"
                  value={formData.calcium}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, calcium: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">Phosphore (g/kg MS)</label>
                <Input
                  type="number"
                  value={formData.phosphorus}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, phosphorus: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">Prix (€/kg MS)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.price}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">Disponibilité (kg)</label>
                <Input
                  type="number"
                  value={formData.availability}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, availability: parseFloat(e.target.value) || 0 })
                  }
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Annuler
            </Button>
            <Button onClick={handleSave}>
              {editingFeed ? "Modifier" : "Ajouter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
