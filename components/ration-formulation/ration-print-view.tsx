"use client"

import { formatMoney } from "@/hooks/use-farm-settings"
import {
  buildMixingSheet,
  MIXING_CATEGORY_LABELS,
} from "@/lib/commercial/mixing-sheet"

/**
 * طباعة عليقة محفوظة: صفحتان A4 أبيض/أسود.
 * 1) ورقة خلط: ترتيب تحميل (خشن ← مركّز ← مكمل ← معدن، وداخل
 *    النوع)، أوزان خام للتحميل شاملة المرفوضات (% فوق الاحتياج)،
 *    تراكمي على الميزان، ودفعات الخلاطة.
 * 2) تقرير تقني: التركيبة والقيم ومتوسط الرأس والكثافة والتحذيرات.
 * ورقة الخلط من lib/commercial/mixing-sheet buildMixingSheet
 * (ترتيب خشن جاف ← سيلاج ← مركّز ← معدن، تقريب ميزان، تراكمي،
 * مرفوضات % فوق الاحتياج، دفعات سعة الخلاطة)؛ عند رفضها مدخلًا
 * (مادة جافة خارج 10–99%) سقوط لترتيب محلي بسيط مع تنبيه مطبوع.
 */

const TYPE_ORDER: Record<string, number> = {
  forage: 0,
  concentrate: 1,
  supplement: 2,
  mineral: 3,
}

const cell = { padding: "6px 4px" } as const
const numCell = { padding: "6px 4px", textAlign: "left" } as const
const headRow = { borderBottom: "2px solid #000" } as const
const bodyRow = { borderBottom: "1px solid #bbb" } as const
const tableStyle = {
  width: "100%",
  borderCollapse: "collapse",
  marginBottom: "20px",
} as const
const h2Style = { fontSize: "16px", fontWeight: "bold", marginBottom: "8px" } as const

function PrintHeader({ farmSettings, title, subtitle }: any) {
  return (
    <div style={{ borderBottom: "2px solid #000", paddingBottom: "8px", marginBottom: "14px" }}>
      <p style={{ fontSize: "13px", margin: 0 }}>
        {farmSettings?.farmName || "Dairy Pro Suite"}
        {farmSettings?.consultantName ? ` • الاستشاري: ${farmSettings.consultantName}` : ""}
      </p>
      <h1 style={{ fontSize: "22px", fontWeight: "bold", margin: "2px 0" }}>{title}</h1>
      <p style={{ fontSize: "13px", color: "#333", margin: 0 }}>
        {subtitle}
        {" • "}
        {new Date().toLocaleDateString("fr-FR")}
        {" • Dairy Pro Suite V7"}
      </p>
    </div>
  )
}

function PrintFooter() {
  return (
    <p
      style={{
        borderTop: "1px solid #000",
        paddingTop: "6px",
        fontSize: "11px",
        color: "#333",
      }}
    >
      إخلاء مسؤولية: الحسابات على أساس نظام INRA 1988/2007 (Agabriel et al.) وقيم
      الأعلاف المدخلة في المكتبة؛ تحقق من المادة الجافة الفعلية للسيلاج/الأعلاف
      الرطبة قبل الخلط وعدّل الأوزان الخام عند تغيّرها. هذه الورقة أداة مساعدة
      ولا تغني عن متابعة الحالة الصحية والإنتاجية للقطيع مع الاستشاري/البيطري.
    </p>
  )
}

export function RationPrintView(props: any) {
  const {
    printRationId,
    rations,
    getRationFormulaRows,
    getFreshWeight,
    formatQuantity,
    formatFreshWeight,
    farmSettings,
  } = props

  const printRation = printRationId
    ? rations.find((ration: any) => ration.id === printRationId)
    : null

  return (
    <>
      <style>{`
        @media print {
          @page { size: A4; margin: 12mm; }
          body * { visibility: hidden; }
          #ration-print-area, #ration-print-area * { visibility: visible; }
          #ration-print-area {
            position: absolute; top: 0; left: 0; width: 100%;
            color: #000; background: #fff;
          }
          #ration-print-area * {
            color: #000 !important; background: #fff !important;
            box-shadow: none !important;
          }
          #ration-print-area table { page-break-inside: auto; }
          #ration-print-area tr { page-break-inside: avoid; }
          .print-page-break { break-before: page; page-break-before: always; }
        }
        @media screen {
          #ration-print-area { display: none; }
        }
      `}</style>

      {printRation &&
        (() => {
          const rows = getRationFormulaRows(printRation)
          const headCount =
            Number.isFinite(printRation.headCount) && (printRation.headCount ?? 0) > 0
              ? (printRation.headCount as number)
              : 1
          const refusPercent = Math.min(50, Math.max(0, farmSettings?.refusPercent ?? 0))
          const mixerCapacityKg = farmSettings?.mixerCapacityKg ?? 0

          // ورقة الخلط التجارية؛ سقوط محلي عند مدخل ترفضه
          // (مادة جافة خارج 10–99% مثلًا) حتى لا تتعطل الطباعة
          let mixingWarning: string | null = null
          let mixingRows: Array<{
            name: string
            categoryLabel: string
            loadKg: number
            cumulativeKg: number
            quantity: number
            percent: number
          }>
          let totalLoadKg: number
          let batches: number
          try {
            const sheet = buildMixingSheet({
              components: rows
                .filter((row: any) => row.feed)
                .map((row: any) => ({
                  feed: row.feed,
                  kgMsPerHead: row.quantity / headCount,
                })),
              headCount,
              refusPercent,
              mixerCapacityKg: mixerCapacityKg > 0 ? mixerCapacityKg : undefined,
            })
            mixingRows = sheet.rows.map((row) => ({
              name: row.feedName,
              categoryLabel: MIXING_CATEGORY_LABELS[row.category].ar,
              loadKg: row.kgBrutTotal,
              cumulativeKg: row.cumulativeKgBrut,
              quantity: row.kgMsPerHead * headCount,
              percent:
                sheet.totalKgMsPerHead > 0
                  ? (row.kgMsPerHead / sheet.totalKgMsPerHead) * 100
                  : 0,
            }))
            totalLoadKg = sheet.totalKgBrut
            batches = sheet.suggestedBatches
            if (sheet.warnings.length > 0) mixingWarning = sheet.warnings.join(" • ")
          } catch (caught) {
            mixingWarning = `تعذّر بناء ورقة الخلط القياسية (${caught instanceof Error ? caught.message : "مدخل غير صالح"}) — ترتيب تقريبي محلي، تحقق من المادة الجافة.`
            let cumulative = 0
            mixingRows = [...rows]
              .map((row: any) => ({
                ...row,
                freshKg: getFreshWeight(row.quantity, row.dryMatter),
              }))
              .sort(
                (a: any, b: any) =>
                  (TYPE_ORDER[a.type] ?? 4) - (TYPE_ORDER[b.type] ?? 4) ||
                  b.freshKg - a.freshKg
              )
              .map((row: any) => {
                const loadKg = row.freshKg * (1 + refusPercent / 100)
                cumulative += loadKg
                return {
                  name: row.name,
                  categoryLabel: "",
                  loadKg,
                  cumulativeKg: cumulative,
                  quantity: row.quantity,
                  percent: row.percent,
                }
              })
            totalLoadKg = cumulative
            batches =
              mixerCapacityKg > 0 && totalLoadKg > mixerCapacityKg
                ? Math.ceil(totalLoadKg / mixerCapacityKg)
                : 1
          }
          const totalFreshWeight = rows.reduce(
            (total: number, row: any) => total + getFreshWeight(row.quantity, row.dryMatter),
            0
          )

          const magnesiumTotal = rows.reduce(
            (total: number, row: any) =>
              total + (Number.isFinite(row.magnesium) ? row.quantity * row.magnesium : 0),
            0
          )
          const perHead = (value: number) => value / headCount
          const energyDensity =
            printRation.totalDryMatter > 0
              ? printRation.totalUFL / printRation.totalDryMatter
              : 0
          const proteinDensity =
            printRation.totalDryMatter > 0
              ? printRation.totalPDI / printRation.totalDryMatter
              : 0
          const subtitle = `${printRation.name} • ${printRation.targetGroup} • ${headCount} ${headCount > 1 ? "رؤوس" : "رأس"}`

          const totals: Array<[string, string]> = [
            ["المادة الجافة / MS", `${printRation.totalDryMatter.toFixed(1)} kg`],
            ["الطاقة / UFL", printRation.totalUFL.toFixed(1)],
            ["البروتين / PDI", `${printRation.totalPDI.toFixed(0)} g`],
            ["الألياف / NDF", `${printRation.totalNDF.toFixed(1)}%`],
            ["الكالسيوم / Ca", `${printRation.totalCalcium.toFixed(1)} g`],
            ["الفوسفور / P", `${printRation.totalPhosphorus.toFixed(1)} g`],
            ["المغنيسيوم / Mg", `${magnesiumTotal.toFixed(1)} g`],
            ["التكلفة اليومية", formatMoney(printRation.costPerDay, farmSettings)],
          ]
          const perHeadRows: Array<[string, string]> = [
            ["MS / tête", `${perHead(printRation.totalDryMatter).toFixed(2)} kg MS`],
            ["UFL / tête", `${perHead(printRation.totalUFL).toFixed(2)} UFL`],
            ["PDI / tête", `${perHead(printRation.totalPDI).toFixed(0)} g PDI`],
            ["Ca / tête", `${perHead(printRation.totalCalcium).toFixed(1)} g`],
            ["P / tête", `${perHead(printRation.totalPhosphorus).toFixed(1)} g`],
            ["Mg / tête", `${perHead(magnesiumTotal).toFixed(1)} g`],
            ["تكلفة / رأس", formatMoney(perHead(printRation.costPerDay), farmSettings)],
            ...(printRation.costPerLiter
              ? [["تكلفة / لتر", `${formatMoney(printRation.costPerLiter, farmSettings)}/L`] as [string, string]]
              : []),
            ["الكثافة الطاقية", `${energyDensity.toFixed(2)} UFL/kg MS`],
            ["الكثافة البروتينية", `${proteinDensity.toFixed(0)} g PDI/kg MS`],
          ]

          return (
            <div id="ration-print-area" dir="rtl">
              {/* ===== الصفحة 1: ورقة الخلط ===== */}
              <PrintHeader
                farmSettings={farmSettings}
                title="ورقة خلط / Feuille de mélange"
                subtitle={subtitle}
              />
              <p style={{ fontSize: "13px", marginBottom: "10px" }}>
                {mixerCapacityKg > 0
                  ? `سعة الخلاطة: ${mixerCapacityKg} kg خام • عدد الدفعات: ${batches}`
                  : "سعة الخلاطة غير مدخلة في إعدادات المزرعة"}
                {refusPercent > 0
                  ? ` • المرفوضات ${refusPercent}% فوق الاحتياج داخل أوزان التحميل`
                  : " • بدون نسبة مرفوضات"}
                {` • إجمالي الخام المستهلَك: ${totalFreshWeight.toFixed(1)} kg • إجمالي التحميل: ${totalLoadKg.toFixed(1)} kg`}
              </p>

              {mixingWarning && (
                <p style={{ fontSize: "13px", fontWeight: "bold", marginBottom: "10px" }}>
                  تنبيه: {mixingWarning}
                </p>
              )}
              <table style={tableStyle}>
                <thead>
                  <tr style={headRow}>
                    <th style={cell}>#</th>
                    <th style={{ ...cell, textAlign: "right" }}>المكوّن (بترتيب التحميل)</th>
                    <th style={numCell}>خام للتحميل kg</th>
                    {batches > 1 && <th style={numCell}>لكل دفعة kg</th>}
                    <th style={numCell}>تراكمي kg</th>
                    <th style={numCell}>MS kg</th>
                    <th style={numCell}>% MS</th>
                  </tr>
                </thead>
                <tbody>
                  {mixingRows.map((row: any, index: number) => (
                    <tr key={`mix-${index}`} style={bodyRow}>
                      <td dir="ltr" style={numCell}>{index + 1}</td>
                      <td style={cell}>{row.name}{row.categoryLabel ? ` (${row.categoryLabel})` : ""}</td>
                      <td dir="ltr" style={numCell}>{row.loadKg.toFixed(1)}</td>
                      {batches > 1 && (
                        <td dir="ltr" style={numCell}>{(row.loadKg / batches).toFixed(1)}</td>
                      )}
                      <td dir="ltr" style={numCell}>{row.cumulativeKg.toFixed(1)}</td>
                      <td dir="ltr" style={numCell}>{row.quantity.toFixed(2)}</td>
                      <td dir="ltr" style={numCell}>{row.percent.toFixed(1)}%</td>
                    </tr>
                  ))}
                  <tr style={{ borderTop: "2px solid #000", fontWeight: "bold" }}>
                    <td style={cell} />
                    <td style={cell}>الإجمالي</td>
                    <td dir="ltr" style={numCell}>{totalLoadKg.toFixed(1)}</td>
                    {batches > 1 && (
                      <td dir="ltr" style={numCell}>{(totalLoadKg / batches).toFixed(1)}</td>
                    )}
                    <td dir="ltr" style={numCell}>{totalLoadKg.toFixed(1)}</td>
                    <td dir="ltr" style={numCell}>{printRation.totalDryMatter.toFixed(2)}</td>
                    <td dir="ltr" style={numCell}>100%</td>
                  </tr>
                </tbody>
              </table>
              <PrintFooter />

              {/* ===== الصفحة 2: التقرير التقني ===== */}
              <div className="print-page-break">
                <PrintHeader
                  farmSettings={farmSettings}
                  title="تقرير تقني / Rapport technique"
                  subtitle={`${subtitle} • أُنشئت ${new Date(printRation.createdAt).toLocaleDateString("fr-FR")}`}
                />

                <h2 style={h2Style}>
                  التركيبة / Formule{headCount > 1 ? " (إجمالي المجموعة)" : ""}
                </h2>
                <table style={tableStyle}>
                  <thead>
                    <tr style={headRow}>
                      <th style={{ ...cell, textAlign: "right" }}>المكوّن</th>
                      <th style={numCell}>MS إجمالي</th>
                      <th style={numCell}>طازج / as-fed</th>
                      <th style={numCell}>MS / رأس</th>
                      <th style={numCell}>%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row: any, index: number) => (
                      <tr key={`formula-${index}`} style={bodyRow}>
                        <td style={cell}>{row.name}</td>
                        <td dir="ltr" style={numCell}>{formatQuantity(row.quantity)}</td>
                        <td dir="ltr" style={numCell}>
                          {formatFreshWeight(row.quantity, row.dryMatter)}
                        </td>
                        <td dir="ltr" style={numCell}>
                          {formatQuantity(row.quantity / headCount)}
                        </td>
                        <td dir="ltr" style={numCell}>{row.percent.toFixed(1)}%</td>
                      </tr>
                    ))}
                    <tr style={{ borderTop: "2px solid #000", fontWeight: "bold" }}>
                      <td style={cell}>الإجمالي</td>
                      <td dir="ltr" style={numCell}>
                        {formatQuantity(printRation.totalDryMatter)}
                      </td>
                      <td dir="ltr" style={numCell}>{formatQuantity(totalFreshWeight)}</td>
                      <td dir="ltr" style={numCell}>
                        {formatQuantity(perHead(printRation.totalDryMatter))}
                      </td>
                      <td dir="ltr" style={numCell}>100%</td>
                    </tr>
                  </tbody>
                </table>

                <h2 style={h2Style}>القيم الغذائية الإجمالية / Valeurs totales</h2>
                <table style={tableStyle}>
                  <tbody>
                    {totals.map(([label, value]) => (
                      <tr key={label} style={bodyRow}>
                        <td style={cell}>{label}</td>
                        <td dir="ltr" style={numCell}>{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <h2 style={h2Style}>متوسط الرأس الواحد والكثافة / Moyenne par tête</h2>
                <table style={tableStyle}>
                  <tbody>
                    {perHeadRows.map(([label, value]) => (
                      <tr key={label} style={bodyRow}>
                        <td style={cell}>{label}</td>
                        <td dir="ltr" style={{ ...numCell, fontWeight: "bold" }}>{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {printRation.warnings.length > 0 && (
                  <>
                    <h2 style={h2Style}>تحذيرات / Avertissements</h2>
                    <ul style={{ marginBottom: "20px", paddingRight: "18px" }}>
                      {printRation.warnings.map((warning: string, index: number) => (
                        <li key={`warning-${index}`} style={{ marginBottom: "4px", fontSize: "13px" }}>
                          {warning}
                        </li>
                      ))}
                    </ul>
                  </>
                )}

                {printRation.recommendations.length > 0 && (
                  <>
                    <h2 style={h2Style}>توصيات / Recommandations</h2>
                    <ul style={{ paddingRight: "18px" }}>
                      {printRation.recommendations.map(
                        (recommendation: string, index: number) => (
                          <li key={`rec-${index}`} style={{ marginBottom: "4px", fontSize: "13px" }}>
                            {recommendation}
                          </li>
                        )
                      )}
                    </ul>
                  </>
                )}

                <PrintFooter />
              </div>
            </div>
          )
        })()}
    </>
  )
}
