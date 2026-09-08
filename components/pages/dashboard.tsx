"use client"

import { motion } from "framer-motion"
import { Users, Droplet, TrendingUp, AlertCircle, Calendar } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import type { Cow, Ration, HealthRecord } from "@/types"

interface DashboardProps {
  cows: Cow[]
  rations: Ration[]
  healthRecords: HealthRecord[]
}

export function Dashboard({ cows, rations, healthRecords }: DashboardProps) {
  // Calculate statistics
  const totalCows = cows.length
  const lactatingCows = cows.filter(c => c.pregnancyStatus !== "dry").length
  const avgMilkProduction = cows.length > 0
    ? cows.reduce((sum, c) => sum + c.dailyMilkProduction, 0) / cows.length
    : 0
  const totalMilkProduction = cows.reduce((sum, c) => sum + c.dailyMilkProduction, 0)
  
  const upcomingCalvings = cows.filter(c => 
    c.pregnancyStatus === "pregnant" && c.daysPregnant && c.daysPregnant > 250
  ).length

  const recentHealthIssues = healthRecords.filter(r => {
    const recordDate = new Date(r.date)
    const weekAgo = new Date()
    weekAgo.setDate(weekAgo.getDate() - 7)
    return recordDate >= weekAgo && r.type === "treatment"
  }).length

  const stats = [
    {
      title: "Total Vaches",
      value: totalCows,
      icon: Users,
      color: "from-blue-500 to-blue-600",
      subtitle: `${lactatingCows} en lactation`
    },
    {
      title: "Production Totale",
      value: `${totalMilkProduction.toFixed(1)} L`,
      icon: Droplet,
      color: "from-green-500 to-emerald-600",
      subtitle: `${avgMilkProduction.toFixed(1)} L/vache/jour`
    },
    {
      title: "Vêlages Prochains",
      value: upcomingCalvings,
      icon: Calendar,
      color: "from-purple-500 to-purple-600",
      subtitle: "< 30 jours"
    },
    {
      title: "Alertes Santé",
      value: recentHealthIssues,
      icon: AlertCircle,
      color: recentHealthIssues > 0 ? "from-red-500 to-red-600" : "from-gray-400 to-gray-500",
      subtitle: "Cette semaine"
    }
  ]

  // Get cows needing attention
  const cowsNeedingAttention = cows.filter(c => {
    return (
      c.bodyConditionScore < 2.5 ||
      c.bodyConditionScore > 4 ||
      (c.pregnancyStatus === "pregnant" && c.daysPregnant && c.daysPregnant > 270) ||
      c.dailyMilkProduction < 10
    )
  }).slice(0, 5)

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-2"
      >
        <h1 className="text-3xl font-bold text-gray-900">Tableau de bord</h1>
        <p className="text-gray-600">Vue d'ensemble de votre exploitation laitière</p>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => {
          const Icon = stat.icon
          return (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="overflow-hidden">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-gray-600">{stat.title}</p>
                      <p className="text-3xl font-bold text-gray-900">{stat.value}</p>
                      <p className="text-xs text-gray-500">{stat.subtitle}</p>
                    </div>
                    <div className={`h-12 w-12 rounded-lg bg-gradient-to-br ${stat.color} flex items-center justify-center`}>
                      <Icon className="h-6 w-6 text-white" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )
        })}
      </div>

      {/* Attention Required */}
      {cowsNeedingAttention.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-orange-500" />
                Vaches nécessitant une attention
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {cowsNeedingAttention.map((cow) => (
                  <div
                    key={cow.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{cow.name}</p>
                      <p className="text-sm text-gray-600">Boucle: {cow.earTag}</p>
                    </div>
                    <div className="flex gap-2">
                      {cow.bodyConditionScore < 2.5 && (
                        <Badge variant="destructive">NEC Faible</Badge>
                      )}
                      {cow.bodyConditionScore > 4 && (
                        <Badge variant="destructive">NEC Élevé</Badge>
                      )}
                      {cow.pregnancyStatus === "pregnant" && cow.daysPregnant && cow.daysPregnant > 270 && (
                        <Badge className="bg-purple-500">Vêlage Imminent</Badge>
                      )}
                      {cow.dailyMilkProduction < 10 && (
                        <Badge variant="secondary">Faible Production</Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Rations Actives</CardTitle>
            </CardHeader>
            <CardContent>
              {rations.length === 0 ? (
                <p className="text-gray-500 text-center py-8">Aucune ration configurée</p>
              ) : (
                <div className="space-y-3">
                  {rations.slice(0, 3).map((ration) => (
                    <div key={ration.id} className="p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-gray-900">{ration.name}</p>
                          <p className="text-sm text-gray-600">{ration.targetGroup}</p>
                        </div>
                        <Badge variant={ration.isBalanced ? "default" : "destructive"}>
                          {ration.isBalanced ? "Équilibrée" : "À ajuster"}
                        </Badge>
                      </div>
                      <div className="mt-2 flex gap-4 text-xs text-gray-600">
                        <span>{ration.totalUFL.toFixed(1)} UFL</span>
                        <span>{ration.totalPDI.toFixed(0)} g PDI</span>
                        <span>{ration.costPerDay.toFixed(2)} €/jour</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Événements Récents</CardTitle>
            </CardHeader>
            <CardContent>
              {healthRecords.length === 0 ? (
                <p className="text-gray-500 text-center py-8">Aucun événement enregistré</p>
              ) : (
                <div className="space-y-3">
                  {healthRecords
                    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                    .slice(0, 5)
                    .map((record) => {
                      const cow = cows.find(c => c.id === record.cowId)
                      return (
                        <div key={record.id} className="p-3 bg-gray-50 rounded-lg">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <p className="font-medium text-gray-900">
                                {cow?.name || "Vache inconnue"}
                              </p>
                              <p className="text-sm text-gray-600">{record.description}</p>
                            </div>
                            <Badge variant="secondary" className="text-xs">
                              {record.type}
                            </Badge>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">
                            {new Date(record.date).toLocaleDateString("fr-FR")}
                          </p>
                        </div>
                      )
                    })}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Quick Tips */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7 }}
      >
        <Card className="bg-gradient-to-r from-green-50 to-emerald-50 border-green-200">
          <CardHeader>
            <CardTitle className="text-green-900">💡 Conseil du jour</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-green-800">
              La note d'état corporel (NEC) optimale pour une vache laitière en production est de 2,5 à 3,5. 
              Surveillez régulièrement vos vaches pour ajuster l'alimentation et maintenir une production optimale.
            </p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
