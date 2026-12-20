"use client"

// P1 (8/9/12): لوحة تجارية بسيطة في صفحة التقارير —
// استيراد CSV/XLSX بتدقيق، اعتماد نسخ علائق مؤرخة بمقارنة،
// ومخزون/مشتريات بحساسية سعر. المنطق كله في lib/commercial/*
// والحفظ المحلي هنا فقط (قوالب ربط، أرشيف نسخ، مخزون).

import { useEffect, useMemo, useRef, useState } from "react"
import { AlertTriangle, Archive, FileUp, PackageSearch } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { Cow, FarmSettings, FeedIngredient, Ration } from "@/types"
import {
  approveRationVersion,
  createClient,
  createFarm,
  createGroup,
  diffRationVersions,
  parseHierarchy,
  serializeHierarchy,
  versionsForGroup,
  type FarmHierarchy,
} from "@/lib/commercial/farms"
import {
  importCowsFromRows,
  listImportTemplates,
  parseCsv,
  parseXlsxRows,
  saveImportTemplate,
  type ImportResult,
  type ImportTemplate,
} from "@/lib/commercial/importer"
import { buildInventoryPlan } from "@/lib/commercial/inventory"
import { formatMoney } from "@/lib/commercial/economics"

const HIERARCHY_KEY = "commercial-farms-v1"
const STOCK_KEY = "commercial-stock-v1"

interface CommercialP1PanelProps {
  cows: Cow[]
  feedLibrary: FeedIngredient[]
  rations: Ration[]
  farmSettings: FarmSettings
  onImportCows: (cows: Cow[]) => void
}

const slug = (name: string) =>
  name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-") || "default"

const num = (value: number, digits = 2) => (
  <span dir="ltr" className="numeric-ltr">{value.toFixed(digits)}</span>
)

export function CommercialP1Panel({
  cows, feedLibrary, rations, farmSettings, onImportCows,
}: CommercialP1PanelProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [importRows, setImportRows] = useState<string[][] | null>(null)
  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const [templates, setTemplates] = useState<ImportTemplate[]>([])
  const [templateName, setTemplateName] = useState("")
  const [message, setMessage] = useState<string | null>(null)

  const [clientName, setClientName] = useState(farmSettings.consultantName ?? "عميل")
  const [farmName, setFarmName] = useState(farmSettings.farmName ?? "المزرعة")
  const [groupName, setGroupName] = useState("Groupe 1")
  const [rationId, setRationId] = useState("")
  const [milkLiters, setMilkLiters] = useState("30")
  const [hierarchy, setHierarchy] = useState<FarmHierarchy>({
    clients: [], farms: [], groups: [], versions: [],
  })
  const [stockKg, setStockKg] = useState<Record<string, string>>({})

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(HIERARCHY_KEY)
      if (raw) setHierarchy(parseHierarchy(raw))
      const stockRaw = window.localStorage.getItem(STOCK_KEY)
      if (stockRaw) setStockKg(JSON.parse(stockRaw) as Record<string, string>)
      setTemplates(listImportTemplates(window.localStorage))
    } catch {
      // أرشيف تالف لا يكسر الصفحة؛ يبدأ فارغًا
    }
  }, [])

  const runImport = (rows: string[][], earTagColumn?: string) => {
    setImportResult(
      importCowsFromRows(rows, {
        existingEarTags: cows.map((c) => c.earTag),
        mapping: earTagColumn ? { earTag: earTagColumn } : undefined,
      })
    )
  }

  const handleFile = async (file: File) => {
    setMessage(null)
    try {
      const rows = /\.xlsx$/i.test(file.name)
        ? await parseXlsxRows(await file.arrayBuffer())
        : parseCsv(await file.text())
      setImportRows(rows)
      runImport(rows)
    } catch (caught) {
      setImportResult(null)
      setMessage(caught instanceof Error ? caught.message : "تعذّرت قراءة الملف")
    }
  }

  const downloadErrorReport = () => {
    if (!importResult) return
    const url = URL.createObjectURL(
      new Blob([importResult.errorReportCsv], { type: "text/csv;charset=utf-8" })
    )
    const link = document.createElement("a")
    link.href = url
    link.download = "import-errors.csv"
    link.click()
    URL.revokeObjectURL(url)
  }

  const groupId = `grp-${slug(clientName)}-${slug(farmName)}-${slug(groupName)}`
  const groupVersions = versionsForGroup(hierarchy, groupId)
  const lastDiff =
    groupVersions.length >= 2
      ? diffRationVersions(groupVersions[1], groupVersions[0])
      : null

  const approveVersion = () => {
    const ration = rations.find((r) => r.id === rationId) ?? rations[0]
    if (!ration) {
      setMessage("لا عليقة محفوظة لاعتمادها — احفظ عليقة أولًا")
      return
    }
    try {
      const client = createClient({ id: `cli-${slug(clientName)}`, name: clientName })
      const farm = createFarm({
        id: `frm-${slug(clientName)}-${slug(farmName)}`,
        clientId: client.id, name: farmName,
      })
      const group = createGroup({
        id: groupId, farmId: farm.id, name: groupName,
        headCount: ration.headCount ?? Math.max(1, cows.length),
      })
      const version = approveRationVersion({
        client, farm, group,
        label: ration.name,
        milkLitersPerHeadPerDay: Number(milkLiters) || 0,
        milkPricePerLiter: farmSettings.milkPricePerLiter ?? 0,
        currency: farmSettings.currency,
        components: ration.components.flatMap((component) => {
          const feed = feedLibrary.find((f) => f.id === component.ingredientId)
          return feed ? [{ feed, kgMsPerHeadPerDay: component.quantity }] : []
        }),
      })
      const next: FarmHierarchy = {
        clients: [...hierarchy.clients.filter((c) => c.id !== client.id), client],
        farms: [...hierarchy.farms.filter((f) => f.id !== farm.id), farm],
        groups: [...hierarchy.groups.filter((g) => g.id !== group.id), group],
        versions: [...hierarchy.versions, version],
      }
      window.localStorage.setItem(HIERARCHY_KEY, serializeHierarchy(next))
      setHierarchy(next)
      setMessage(`اعتُمدت نسخة «${ration.name}» بتاريخ ${version.approvedAt.slice(0, 10)}`)
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "تعذّر اعتماد النسخة")
    }
  }

  const inventory = useMemo(() => {
    try {
      return buildInventoryPlan(
        rations.map((ration) => ({
          groupId: ration.id,
          groupName: ration.name,
          headCount: ration.headCount ?? 1,
          components: ration.components.flatMap((component) => {
            const feed = feedLibrary.find((f) => f.id === component.ingredientId)
            return feed ? [{ feed, kgMsPerHeadPerDay: component.quantity }] : []
          }),
        })),
        Object.entries(stockKg)
          .filter(([, value]) => value.trim() !== "" && Number.isFinite(Number(value)))
          .map(([feedId, value]) => ({ feedId, kgBrutOnHand: Number(value) })),
        { refusPercent: farmSettings.refusPercent ?? 0 }
      )
    } catch {
      return null
    }
  }, [rations, feedLibrary, stockKg, farmSettings.refusPercent])

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"

  return (
    <div className="space-y-6">
      {message && (
        <p className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
          {message}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileUp className="h-5 w-5 text-emerald-700" />
            استيراد أبقار CSV / Excel
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            ربط أعمدة تلقائي (عربي/فرنسي)، فواصل عشرية وتواريخ متعددة، وتدقيق
            حلقات مكررة وتواريخ مستحيلة وفراغات — يُستورد السليم فقط.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              اختيار ملف CSV/XLSX…
            </Button>
            <input
              ref={fileRef} type="file" accept=".csv,.xlsx,text/csv" className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ""
                if (file) void handleFile(file)
              }}
            />
            {templates.map((template) => (
              <Badge key={template.id} variant="secondary">قالب: {template.name}</Badge>
            ))}
          </div>

          {importResult && (
            <div className="space-y-3 text-sm">
              <p>
                سليم: <b>{num(importResult.stats.imported, 0)}</b> • مرفوض:{" "}
                <b>{num(importResult.stats.rejected, 0)}</b> • تحذيرات فراغات:{" "}
                <b>{num(importResult.warnings.length, 0)}</b>
              </p>
              <p className="text-muted-foreground">
                الربط: {Object.entries(importResult.mapping)
                  .map(([field, column]) => `${field} ← ${column}`).join(" • ") || "لا ربط"}
              </p>
              {!importResult.mapping.earTag && importRows && (
                <label className="block">
                  عمود رقم الحلقة:
                  <select
                    className={inputClass} defaultValue=""
                    onChange={(event) => runImport(importRows, event.target.value)}
                  >
                    <option value="" disabled>اختر العمود…</option>
                    {importResult.headers.map((header) => (
                      <option key={header} value={header}>{header}</option>
                    ))}
                  </select>
                </label>
              )}
              {importResult.errors.slice(0, 8).map((issue, i) => (
                <p key={i} className="text-red-800">
                  سطر {num(issue.row, 0)}: {issue.message}
                </p>
              ))}
              <div className="flex flex-wrap items-end gap-2">
                <Button
                  disabled={importResult.cows.length === 0}
                  onClick={() => {
                    onImportCows(importResult.cows)
                    setMessage(`استُوردت ${importResult.cows.length} بقرة سليمة`)
                    setImportResult(null)
                    setImportRows(null)
                  }}
                >
                  استيراد السليم ({importResult.cows.length})
                </Button>
                <Button variant="outline" onClick={downloadErrorReport}>
                  تنزيل تقرير الأخطاء
                </Button>
                <input
                  className="w-44 rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  placeholder="اسم قالب الربط" value={templateName}
                  onChange={(event) => setTemplateName(event.target.value)}
                />
                <Button
                  variant="ghost" disabled={!templateName.trim()}
                  onClick={() => {
                    setTemplates(saveImportTemplate(window.localStorage, {
                      name: templateName, mapping: importResult.mapping,
                    }))
                    setTemplateName("")
                  }}
                >
                  حفظ القالب
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Archive className="h-5 w-5 text-emerald-700" />
            عملاء/مزارع وأرشيف نسخ العلائق
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input className={inputClass} value={clientName} aria-label="العميل"
              onChange={(e) => setClientName(e.target.value)} placeholder="العميل" />
            <input className={inputClass} value={farmName} aria-label="المزرعة"
              onChange={(e) => setFarmName(e.target.value)} placeholder="المزرعة" />
            <input className={inputClass} value={groupName} aria-label="المجموعة"
              onChange={(e) => setGroupName(e.target.value)} placeholder="المجموعة" />
            <select className={inputClass} value={rationId} aria-label="العليقة"
              onChange={(e) => setRationId(e.target.value)}>
              <option value="">أول عليقة محفوظة</option>
              {rations.map((ration) => (
                <option key={ration.id} value={ration.id}>{ration.name}</option>
              ))}
            </select>
            <input className={inputClass} value={milkLiters} inputMode="decimal"
              aria-label="حليب للرأس لتر/يوم" placeholder="حليب لتر/رأس/يوم"
              onChange={(e) => setMilkLiters(e.target.value)} />
            <Button onClick={approveVersion}>اعتماد نسخة مؤرخة</Button>
          </div>
          <p className="text-xs text-muted-foreground">
            الاعتماد يجمّد أسعار الأعلاف وتحاليلها وقتها؛ تغيّر المكتبة لاحقًا لا يغيّر النسخة.
          </p>
          {groupVersions.slice(0, 5).map((version) => (
            <p key={version.id} className="text-sm">
              <span dir="ltr" className="numeric-ltr">{version.approvedAt.slice(0, 10)}</span>
              {" • "}{version.label ?? version.id} • تكلفة/رأس{" "}
              <span dir="ltr" className="numeric-ltr">
                {formatMoney(version.totals.costPerHeadPerDay, farmSettings)}
              </span>{" "}• IOFC/رأس{" "}
              <span dir="ltr" className="numeric-ltr">
                {formatMoney(version.totals.iofcPerHeadPerDay, farmSettings)}
              </span>
            </p>
          ))}
          {lastDiff && (
            <p className="rounded-2xl bg-secondary/50 p-3 text-sm">
              آخر نسختين: Δ تكلفة/رأس {num(lastDiff.deltaCostPerHeadPerDay)} • Δ حليب{" "}
              {num(lastDiff.deltaMilkLitersPerHeadPerDay, 1)} لتر • Δ IOFC/رأس{" "}
              {num(lastDiff.deltaIofcPerHeadPerDay)} • مكونات متغيرة:{" "}
              {lastDiff.components.filter((c) => c.status !== "unchanged").length}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PackageSearch className="h-5 w-5 text-emerald-700" />
            مشتريات ومخزون وحساسية أسعار (+15%)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!inventory || inventory.lines.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              احفظ عليقة أولًا لتظهر خطة الاستهلاك بالطن والميزانية.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="text-left text-muted-foreground">
                      <th className="p-2">العلف</th>
                      <th className="p-2">طن خام 30/90/365</th>
                      <th className="p-2">ميزانية 365</th>
                      <th className="p-2">مخزون kg خام</th>
                      <th className="p-2">أيام تغطية</th>
                      <th className="p-2">Δ +15%/يوم</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventory.lines.map((line) => (
                      <tr key={line.feedId} className="border-t border-border/60">
                        <td className="p-2 font-medium">{line.feedName}</td>
                        <td className="p-2">
                          {num(line.horizons[0]?.tonnesBrut ?? 0, 1)} /{" "}
                          {num(line.horizons[1]?.tonnesBrut ?? 0, 1)} /{" "}
                          {num(line.horizons[2]?.tonnesBrut ?? 0, 1)}
                        </td>
                        <td className="p-2">
                          <span dir="ltr" className="numeric-ltr">
                            {formatMoney(line.horizons[2]?.budget ?? 0, farmSettings, { decimals: 0 })}
                          </span>
                        </td>
                        <td className="p-2">
                          <input
                            className="w-28 rounded-lg border border-border bg-background px-2 py-1"
                            inputMode="decimal" aria-label={`مخزون ${line.feedName}`}
                            value={stockKg[line.feedId] ?? ""}
                            onChange={(event) => {
                              const next = { ...stockKg, [line.feedId]: event.target.value }
                              setStockKg(next)
                              window.localStorage.setItem(STOCK_KEY, JSON.stringify(next))
                            }}
                          />
                        </td>
                        <td className="p-2">
                          {line.daysCover === null ? "—" : num(line.daysCover, 0)}
                          {line.lowStock && (
                            <Badge variant="destructive" className="ml-2">
                              <AlertTriangle className="mr-1 h-3 w-3" /> أقل من 14 يومًا
                            </Badge>
                          )}
                        </td>
                        <td className="p-2">{num(line.shockDeltaPerDay)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-sm">
                تكلفة/يوم{" "}
                <span dir="ltr" className="numeric-ltr">
                  {formatMoney(inventory.totalCostPerDay, farmSettings)}
                </span>{" "}• عند +15%:{" "}
                <span dir="ltr" className="numeric-ltr">
                  {formatMoney(inventory.shockedCostPerDay, farmSettings)}
                </span>{" "}
                (Δ <span dir="ltr" className="numeric-ltr">
                  {formatMoney(inventory.shockDeltaPerDay, farmSettings)}
                </span>/يوم)
              </p>
              <p className="text-xs text-muted-foreground">
                الاستهلاك مجموع العلائق المحفوظة × رؤوس كل عليقة (غياب العدد = رأس واحد).
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
