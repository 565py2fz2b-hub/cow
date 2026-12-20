"use client"

import { motion } from "framer-motion"
import { Users, Droplet, AlertCircle, Calendar, Milk, Sparkles, ClipboardList, Activity, Settings2, Wallet } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import type { Cow, Ration, HealthRecord, FarmSettings, CurrencyCode } from "@/types"
import { Input } from "@/components/ui/input"
import { CURRENCY_OPTIONS, calculateIofcLocal, formatMoney } from "@/hooks/use-farm-settings"
import { calculateIntakeCapacity } from "@/lib/calculations" 

interface DashboardProps {
  cows: Cow[]
  rations: Ration[]
  healthRecords: HealthRecord[]
  farmSettings: FarmSettings
  setFarmSettings: (value: FarmSettings | ((previous: FarmSettings) => FarmSettings)) => unknown
}

export function Dashboard({ cows, rations, healthRecords, farmSettings, setFarmSettings }: DashboardProps) {
  const updateSettings = (patch: Partial<FarmSettings>) =>
    setFarmSettings((previous) => ({ ...previous, ...patch }))
  const numberField = (value: string, max?: number): number | undefined => {
    if (value.trim() === "") return undefined
    const parsed = Number(value)
    if (!Number.isFinite(parsed) || parsed < 0) return undefined
    return max !== undefined ? Math.min(parsed, max) : parsed
  }
  const totalCows = cows.length
  const lactatingCows = cows.filter(c => c.pregnancyStatus !== "dry").length
  const avgMilkProduction = lactatingCows > 0
    ? cows.reduce((sum, c) => sum + c.dailyMilkProduction, 0) / lactatingCows
    : 0
  const totalMilkProduction = cows.reduce((sum, c) => sum + c.dailyMilkProduction, 0)
  
  const totalLactatingDMI = cows
    .filter(c => c.pregnancyStatus !== "dry")
    .reduce((sum, c) => sum + calculateIntakeCapacity(c), 0);
  
  const avgFCE = totalLactatingDMI > 0 ? totalMilkProduction / totalLactatingDMI : 0;

  // IOFC: متوسط حليب الحلوب × سعر اللتر − كلفة علف الرأس من أحدث
  // عليقة محفوظة (costPerDay إجمالي مجموعتها ÷ عدد رؤوسها)
  const latestRation = rations.length > 0
    ? [...rations].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0]
    : null
  const feedCostPerHead = latestRation
    ? latestRation.costPerDay / Math.max(1, latestRation.headCount ?? 1)
    : 0
  const iofc = latestRation && lactatingCows > 0
    ? calculateIofcLocal({
        milkLitersPerHead: totalMilkProduction / lactatingCows,
        milkPricePerLiter: farmSettings.milkPricePerLiter,
        feedCostPerHead,
      })
    : null
  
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
      color: "from-emerald-600 to-emerald-800",
      soft: "bg-emerald-700/10 text-emerald-800",
      subtitle: `${lactatingCows} en lactation`
    },
    {
      title: "Production Totale",
      value: `${totalMilkProduction.toFixed(1)} L`,
      icon: Droplet,
      color: "from-teal-500 to-emerald-700",
      soft: "bg-teal-600/10 text-teal-800",
      subtitle: `FCE: ${avgFCE.toFixed(2)} L/kg MS`
    },
    {
      title: "Vêlages Prochains",
      value: upcomingCalvings,
      icon: Calendar,
      color: "from-amber-400 to-amber-600",
      soft: "bg-amber-500/15 text-amber-800",
      subtitle: "< 30 jours"
    },
    {
      title: "Alertes Santé",
      value: recentHealthIssues,
      icon: AlertCircle,
      color: recentHealthIssues > 0 ? "from-red-500 to-red-700" : "from-emerald-500 to-teal-600",
      soft: recentHealthIssues > 0 ? "bg-red-500/10 text-red-700" : "bg-emerald-600/10 text-emerald-800",
      subtitle: "Cette semaine"
    }
  ]

  const cowsNeedingAttention = cows.filter(c => {
    return (
      c.bodyConditionScore < 2.5 ||
      c.bodyConditionScore > 4 ||
      (c.pregnancyStatus === "pregnant" && c.daysPregnant && c.daysPregnant > 270) ||
      (c.dailyMilkProduction < 10 && c.pregnancyStatus !== "dry")
    )
  }).slice(0, 5)

  return (
    <div className="space-y-6">
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 px-5 py-6 text-emerald-50 shadow-[0_24px_45px_-24px_hsl(160_60%_15%/0.75)] sm:px-7 sm:py-8"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -right-14 -top-20 h-56 w-56 rounded-full bg-amber-400/20 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-teal-300/15 blur-3xl"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0">
            <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-300 ring-1 ring-white/15">
              <Sparkles className="h-3.5 w-3.5" />
              Exploitation laitière
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Tableau de bord
            </h1>
            <p className="mt-1 max-w-md text-sm text-emerald-100/80">
              Vue d&apos;ensemble de votre exploitation laitière
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-white/[0.08] px-4 py-3 ring-1 ring-white/15 backdrop-blur-sm">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-400 text-emerald-950">
              <Milk className="h-6 w-6" />
            </span>
            <div className="leading-tight">
              <p dir="ltr" className="numeric-ltr text-xl font-extrabold text-white sm:text-2xl">
                {totalMilkProduction.toFixed(1)} L
              </p>
              <p className="text-[11px] font-medium text-emerald-100/75">
                Production du jour • {lactatingCows} en lactation
              </p>
            </div>
          </div>
        </div>
      </motion.section>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((stat, index) => {
          const Icon = stat.icon
          return (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="h-full overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_35px_-20px_hsl(160_40%_20%/0.5)]">
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${stat.soft}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className={`mt-1 h-1.5 w-8 rounded-full bg-gradient-to-r ${stat.color}`} aria-hidden />
                  </div>
                  <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-muted-foreground sm:text-xs">
                    {stat.title}
                  </p>
                  <p dir="ltr" className="numeric-ltr mt-0.5 truncate text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl">
                    {stat.value}
                  </p>
                  <p className="mt-1 truncate text-xs font-semibold text-muted-foreground">{stat.subtitle}</p>
                </CardContent>
              </Card>
            </motion.div>
          )
        })}
      </div>

      {cowsNeedingAttention.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-amber-600" />
                Vaches nécessitant une attention
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {cowsNeedingAttention.map((cow) => (
                  <div
                    key={cow.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-secondary/50 p-3.5 ring-1 ring-border/60"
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
                        <Badge className="bg-amber-500 text-amber-950 hover:bg-amber-500/85">Vêlage Imminent</Badge>
                      )}
                      {cow.dailyMilkProduction < 10 && cow.pregnancyStatus !== "dry" && (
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
                <div className="flex flex-col items-center gap-2 py-8 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-primary">
                    <ClipboardList className="h-6 w-6" />
                  </span>
                  <p className="text-sm font-medium text-muted-foreground">Aucune ration configurée</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {rations.slice(0, 3).map((ration) => (
                    <div key={ration.id} className="rounded-2xl bg-secondary/50 p-3.5 ring-1 ring-border/60">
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
                        <span dir="ltr" className="numeric-ltr">{formatMoney(ration.costPerDay, farmSettings)}/jour</span>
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
                <div className="flex flex-col items-center gap-2 py-8 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-primary">
                    <Activity className="h-6 w-6" />
                  </span>
                  <p className="text-sm font-medium text-muted-foreground">Aucun événement enregistré</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {healthRecords
                    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                    .slice(0, 5)
                    .map((record) => {
                      const cow = cows.find(c => c.id === record.cowId)
                      return (
                        <div key={record.id} className="rounded-2xl bg-secondary/50 p-3.5 ring-1 ring-border/60">
                          <div className="flex flex-wrap items-start justify-between gap-2">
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


      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-emerald-700" />
              إعدادات المزرعة / Paramètres de l&apos;exploitation
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium">اسم المزرعة</span>
              <Input value={farmSettings.farmName ?? ""} placeholder="مزرعة …"
                onChange={(event) => updateSettings({ farmName: event.target.value || undefined })} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">الاستشاري</span>
              <Input value={farmSettings.consultantName ?? ""} placeholder="اسم الاستشاري"
                onChange={(event) => updateSettings({ consultantName: event.target.value || undefined })} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">العملة</span>
              <select className="h-11 w-full rounded-xl border border-input bg-card/90 px-3 text-sm"
                value={farmSettings.currency}
                onChange={(event) => updateSettings({ currency: event.target.value as CurrencyCode })}>
                {CURRENCY_OPTIONS.map((option) => (
                  <option key={option.code} value={option.code}>{option.label}</option>
                ))}
              </select>
            </label>
            {farmSettings.currency === "CUSTOM" && (
              <label className="block text-sm">
                <span className="mb-1 block font-medium">رمز عملة مخصص</span>
                <Input value={farmSettings.customCurrencySymbol ?? ""} maxLength={12} placeholder="مثال: DA"
                  onChange={(event) => updateSettings({ customCurrencySymbol: event.target.value || undefined })} />
              </label>
            )}
            <label className="block text-sm">
              <span className="mb-1 block font-medium">سعر لتر الحليب</span>
              <Input type="number" inputMode="decimal" min="0" step="0.01" dir="ltr"
                value={farmSettings.milkPricePerLiter ?? ""}
                onChange={(event) => updateSettings({ milkPricePerLiter: numberField(event.target.value) })} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">سعة الخلاطة (kg خام)</span>
              <Input type="number" inputMode="decimal" min="0" step="50" dir="ltr"
                value={farmSettings.mixerCapacityKg ?? ""}
                onChange={(event) => updateSettings({ mixerCapacityKg: numberField(event.target.value) })} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">المرفوضات refus (% فوق الاحتياج)</span>
              <Input type="number" inputMode="decimal" min="0" max="50" step="0.5" dir="ltr"
                value={farmSettings.refusPercent ?? ""}
                onChange={(event) => updateSettings({ refusPercent: numberField(event.target.value, 50) })} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">مدة الحمل (يوم، افتراضي 280)</span>
              <Input type="number" inputMode="numeric" min="260" max="300" step="1" dir="ltr"
                value={farmSettings.gestationDays ?? ""}
                placeholder="280"
                onChange={(event) => updateSettings({ gestationDays: numberField(event.target.value, 300) })} />
            </label>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              تُحفظ فورًا في هذا الجهاز (farmSettings) وتظهر في الهيدر وورقة الخلط والتقرير التقني. مدة الحمل مصدر وحيد لاشتقاق الولادة المتوقعة من تاريخ التلقيح وتنبيهات قرب/تأخر الولادة.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-emerald-700" />
              هامش الحليب فوق العلف IOFC
            </CardTitle>
          </CardHeader>
          <CardContent>
            {iofc ? (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-2xl bg-secondary/50 p-3 ring-1 ring-border/60">
                    <p className="text-[11px] font-bold uppercase text-muted-foreground">دخل الحليب/رأس</p>
                    <p dir="ltr" className="numeric-ltr mt-1 text-lg font-extrabold">{formatMoney(iofc.milkRevenuePerHead, farmSettings)}</p>
                  </div>
                  <div className="rounded-2xl bg-secondary/50 p-3 ring-1 ring-border/60">
                    <p className="text-[11px] font-bold uppercase text-muted-foreground">كلفة العلف/رأس</p>
                    <p dir="ltr" className="numeric-ltr mt-1 text-lg font-extrabold">{formatMoney(iofc.feedCostPerHead, farmSettings)}</p>
                  </div>
                  <div className="rounded-2xl bg-emerald-700/10 p-3 ring-1 ring-emerald-700/20">
                    <p className="text-[11px] font-bold uppercase text-muted-foreground">IOFC/رأس/يوم</p>
                    <p dir="ltr" className={`numeric-ltr mt-1 text-lg font-extrabold ${iofc.iofcPerHead < 0 ? "text-red-700" : "text-emerald-800"}`}>
                      {formatMoney(iofc.iofcPerHead, farmSettings)}
                    </p>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">
                  IOFC للقطيع الحلوب:{" "}
                  <span dir="ltr" className="numeric-ltr font-bold text-foreground">
                    {formatMoney(iofc.iofcPerHead * lactatingCows, farmSettings)}/jour
                  </span>
                  {iofc.iofcPerLiter !== null && (
                    <> • لكل لتر: <span dir="ltr" className="numeric-ltr font-bold text-foreground">{formatMoney(iofc.iofcPerLiter, farmSettings)}/L</span></>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  على أساس أحدث عليقة محفوظة «{latestRation?.name}» ومتوسط إنتاج الحلوب الحالي.
                </p>
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {!farmSettings.milkPricePerLiter
                  ? "أدخل سعر لتر الحليب في إعدادات المزرعة لحساب IOFC."
                  : !latestRation
                    ? "احفظ عليقة أولًا لحساب IOFC من كلفتها."
                    : "لا أبقار حلوب مسجلة حاليًا."}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7 }}
      >
        <Card className="border-amber-300/50 bg-gradient-to-br from-amber-50 via-[#fdf6e3] to-emerald-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-emerald-950"><Sparkles className="h-5 w-5 text-amber-500" />Conseil du jour</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="leading-relaxed text-emerald-900/85">
              L&apos;efficacité de conversion alimentaire (FCE) mesure combien de litres de lait sont produits par kg de matière sèche consommée. Un bon FCE est généralement supérieur à 1.3 L/kg MS.
            </p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
