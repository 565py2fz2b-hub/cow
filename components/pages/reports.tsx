"use client"

import { useEffect, useRef, useState } from "react"
import { motion } from "framer-motion"
import { ArchiveRestore, Download, FileText, History, Upload } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { FarmSettings } from "@/types"
import { CommercialP1Panel } from "@/components/commercial-p1-panel"
import {
  BACKUP_LABELS,
  downloadBackup,
  listAutoBackups,
  parseBackup,
  readAutoBackup,
  type AutoBackupInfo,
  type BackupData,
  type ParsedBackup,
} from "@/hooks/use-backup"

interface ReportsProps {
  farmSettings: FarmSettings
  backupData: BackupData
  onRestore: (data: BackupData) => void
}

function countsSummary(counts: ParsedBackup["counts"]): string {
  return (Object.keys(counts) as Array<keyof BackupData>)
    .map((key) => `${BACKUP_LABELS[key]}: ${counts[key]}`)
    .join(" • ")
}

export function Reports({ farmSettings, backupData, onRestore }: ReportsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ label: string; parsed: ParsedBackup } | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [autoBackups, setAutoBackups] = useState<AutoBackupInfo[]>([])

  const refreshAutoBackups = () => setAutoBackups(listAutoBackups())
  useEffect(refreshAutoBackups, [])

  const handleImportFile = async (file: File) => {
    setMessage(null)
    setError(null)
    try {
      const parsed = parseBackup(await file.text())
      setPending({ label: file.name, parsed })
    } catch (caught) {
      setPending(null)
      setError(caught instanceof Error ? caught.message : "تعذّرت قراءة الملف.")
    }
  }

  const handleAutoRestore = (key: string) => {
    setMessage(null)
    setError(null)
    try {
      setPending({ label: key, parsed: readAutoBackup(key) })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "تعذّرت قراءة النسخة التلقائية.")
    }
  }

  const confirmRestore = () => {
    if (!pending) return
    onRestore(pending.parsed.data)
    setMessage(`استُعيدت النسخة «${pending.label}»: ${countsSummary(pending.parsed.counts)}`)
    setPending(null)
    // الاستعادة نفسها تغيّر البيانات فتُلتقط نسخة تلقائية جديدة بعد ثوانٍ
    window.setTimeout(refreshAutoBackups, 4500)
  }

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl">Rapports / التقارير</h1>
        <p className="text-gray-600">
          {farmSettings.farmName ? `${farmSettings.farmName} • ` : ""}
          ورقة الخلط والتقرير التقني يُطبعان من زر الطباعة بجانب كل عليقة محفوظة (A4 أبيض/أسود).
        </p>
      </motion.div>

      {message && (
        <p className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">{message}</p>
      )}
      {error && (
        <p className="rounded-2xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>
      )}

      {pending && (
        <Card className="border-amber-400 bg-amber-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ArchiveRestore className="h-5 w-5 text-amber-700" />
              تأكيد الاستعادة
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm">
              ستستبدل نسخة «{pending.label}» البيانات الحالية للمفاتيح الحاضرة فيها فقط:
            </p>
            <p dir="ltr" className="numeric-ltr text-sm font-semibold">{countsSummary(pending.parsed.counts)}</p>
            {pending.parsed.dropped > 0 && (
              <p className="text-sm text-red-800">
                تنبيه: أُسقط {pending.parsed.dropped} سجل تالف الشكل عند التحقق ولن يُستعاد.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button onClick={confirmRestore}>استعادة الآن</Button>
              <Button variant="outline" onClick={() => setPending(null)}>إلغاء</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="h-5 w-5 text-emerald-700" />
              نسخة احتياطية يدوية
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              ملف JSON واحد فيه الأبقار والأعلاف والعلائق والسجلات الصحية والعجول
              ومجموعات الإنتاج وإعدادات المزرعة. احفظه خارج الجهاز قبل إدخال بيانات حقيقية.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => downloadBackup(backupData)}>
                <Download className="mr-1 h-4 w-4" /> تصدير JSON
              </Button>
              <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                <Upload className="mr-1 h-4 w-4" /> استيراد ملف…
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ""
                  if (file) void handleImportFile(file)
                }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              الاستيراد يتحقق من بنية الملف وشكل كل سجل قبل أي استبدال، ويطلب تأكيدًا.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-emerald-700" />
              نسخ تلقائية (آخر 5)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {autoBackups.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                لا نسخ تلقائية بعد؛ تُلتقط واحدة بعد كل تغيّر في البيانات واستقراره ثوانٍ
                (مفاتيح backup-auto-1 إلى backup-auto-5 في هذا الجهاز فقط).
              </p>
            ) : (
              autoBackups.map((backup) => (
                <div
                  key={backup.key}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-secondary/50 p-3 ring-1 ring-border/60"
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-medium">
                      <span dir="ltr" className="numeric-ltr">{backup.key}</span>
                      {backup.key === "backup-auto-1" && <Badge variant="secondary">الأحدث</Badge>}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {backup.savedAt
                        ? new Date(backup.savedAt).toLocaleString("fr-FR")
                        : "تاريخ غير مسجل"}
                      {" • "}
                      {countsSummary(backup.counts)}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleAutoRestore(backup.key)}>
                    استعادة
                  </Button>
                </div>
              ))
            )}
            <Button variant="ghost" size="sm" onClick={refreshAutoBackups}>
              تحديث القائمة
            </Button>
          </CardContent>
        </Card>
      </div>

      <CommercialP1Panel
        cows={backupData.cows ?? []}
        feedLibrary={backupData.feedLibrary ?? []}
        rations={backupData.rations ?? []}
        farmSettings={farmSettings}
        onImportCows={(imported) =>
          onRestore({ ...backupData, cows: [...(backupData.cows ?? []), ...imported] })
        }
      />

      <Card className="border-gray-200 bg-gradient-to-r from-gray-50 to-slate-50">
        <CardContent className="flex items-start gap-3 p-5">
          <FileText className="mt-0.5 h-6 w-6 shrink-0 text-gray-600" />
          <p className="text-sm text-gray-700">
            الطباعة: من «العلائق المحفوظة» زر تحميل PDF يطبع صفحتين — ورقة خلط
            (ترتيب التحميل، أوزان خام وتراكمية، دفعات الخلاطة والمرفوضات) ثم تقريرًا
            تقنيًا بهوية المزرعة وتذييل إخلاء مسؤولية INRA 1988/2007.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
