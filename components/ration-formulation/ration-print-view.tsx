"use client"

import { AnimatePresence, motion } from "framer-motion"
import { AlertCircle, Brain, Calculator, CheckCircle, ChevronDown, ChevronUp, Download, Info, Plus, Save, Sparkles, Trash2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { QuantityUnitInput } from "./quantity-unit-input"

export function RationPrintView(props: any) {
  const { printRationId, rations, getRationFormulaRows, getFreshWeight, formatQuantity, formatFreshWeight } = props

  return (
    <>
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }

          #ration-print-area,
          #ration-print-area * {
            visibility: visible;
          }

          #ration-print-area {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            padding: 24px;
          }
        }

        @media screen {
          #ration-print-area {
            display: none;
          }
        }
      `}</style>

      {printRationId &&
        (() => {
          const printRation =
            rations.find(
              (ration: any) =>
                ration.id ===
                printRationId
            )

          if (!printRation) {
            return null
          }

          const rows =
            getRationFormulaRows(
              printRation
            )

          const headCountForPrint =
            Number.isFinite(
              printRation.headCount
            ) &&
            (
              printRation.headCount ??
              0
            ) > 0
              ? (printRation.headCount as number)
              : 1

          const dryMatterPerHead =
            printRation.totalDryMatter /
            headCountForPrint

          const uflPerHead =
            printRation.totalUFL /
            headCountForPrint

          const pdiPerHead =
            printRation.totalPDI /
            headCountForPrint

          const calciumPerHead =
            printRation.totalCalcium /
            headCountForPrint

          const phosphorusPerHead =
            printRation.totalPhosphorus /
            headCountForPrint

          const costPerHead =
            printRation.costPerDay /
            headCountForPrint

          const printedEnergyDensity =
            printRation.totalDryMatter >
            0
              ? printRation.totalUFL /
                printRation.totalDryMatter
              : 0

          const printedProteinDensity =
            printRation.totalDryMatter >
            0
              ? printRation.totalPDI /
                printRation.totalDryMatter
              : 0

          const totalFreshWeight =
            rows.reduce(
              (
                total: number,
                row: any
              ) =>
                total +
                getFreshWeight(
                  row.quantity,
                  row.dryMatter
                ),
              0
            )

          return (
            <div
              id="ration-print-area"
              dir="rtl"
            >
              <h1
                style={{
                  fontSize: "22px",
                  fontWeight:
                    "bold",
                  marginBottom:
                    "4px",
                }}
              >
                {printRation.name}
              </h1>

              <p
                style={{
                  fontSize: "14px",
                  color: "#555",
                  marginBottom:
                    "16px",
                }}
              >
                {printRation.targetGroup}
                {" • "}
                {new Date(
                  printRation.createdAt
                ).toLocaleDateString(
                  "fr-FR"
                )}
                {" • "}
                {headCountForPrint}{" "}
                {headCountForPrint >
                1
                  ? "رؤوس"
                  : "رأس"}
              </p>

              <h2
                style={{
                  fontSize: "16px",
                  fontWeight:
                    "bold",
                  marginBottom:
                    "8px",
                }}
              >
                التركيبة / Formule
                {headCountForPrint >
                1
                  ? " (إجمالي المجموعة)"
                  : ""}
              </h2>

              <table
                style={{
                  width: "100%",
                  borderCollapse:
                    "collapse",
                  marginBottom:
                    "20px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      borderBottom:
                        "2px solid #333",
                    }}
                  >
                    <th
                      style={{
                        textAlign:
                          "right",
                        padding:
                          "6px 4px",
                      }}
                    >
                      المكوّن
                    </th>

                    <th
                      style={{
                        textAlign:
                          "left",
                        padding:
                          "6px 4px",
                      }}
                    >
                      MS إجمالي
                    </th>

                    <th
                      style={{
                        textAlign:
                          "left",
                        padding:
                          "6px 4px",
                      }}
                    >
                      طازج / as-fed
                    </th>

                    <th
                      style={{
                        textAlign:
                          "left",
                        padding:
                          "6px 4px",
                      }}
                    >
                      MS / رأس
                    </th>

                    <th
                      style={{
                        textAlign:
                          "left",
                        padding:
                          "6px 4px",
                      }}
                    >
                      %
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {rows.map(
                    (
                      row: any,
                      index: number
                    ) => (
                      <tr
                        key={`${printRation.id}-${index}`}
                        style={{
                          borderBottom:
                            "1px solid #ddd",
                        }}
                      >
                        <td
                          style={{
                            padding:
                              "6px 4px",
                          }}
                        >
                          {row.name}
                        </td>

                        <td
                          style={{
                            padding:
                              "6px 4px",
                            textAlign:
                              "left",
                          }}
                        >
                          {formatQuantity(
                            row.quantity
                          )}
                        </td>

                        <td
                          style={{
                            padding:
                              "6px 4px",
                            textAlign:
                              "left",
                          }}
                        >
                          {formatFreshWeight(
                            row.quantity,
                            row.dryMatter
                          )}
                        </td>

                        <td
                          style={{
                            padding:
                              "6px 4px",
                            textAlign:
                              "left",
                          }}
                        >
                          {formatQuantity(
                            row.quantity /
                              headCountForPrint
                          )}
                        </td>

                        <td
                          style={{
                            padding:
                              "6px 4px",
                            textAlign:
                              "left",
                          }}
                        >
                          {row.percent.toFixed(
                            1
                          )}
                          %
                        </td>
                      </tr>
                    )
                  )}

                  <tr
                    style={{
                      borderTop:
                        "2px solid #333",
                      fontWeight:
                        "bold",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      الإجمالي
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {formatQuantity(
                        printRation.totalDryMatter
                      )}
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {formatQuantity(
                        totalFreshWeight
                      )}
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {formatQuantity(
                        dryMatterPerHead
                      )}
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      100%
                    </td>
                  </tr>
                </tbody>
              </table>

              <h2
                style={{
                  fontSize: "16px",
                  fontWeight:
                    "bold",
                  marginBottom:
                    "8px",
                }}
              >
                القيم الغذائية الإجمالية /
                Valeurs totales
              </h2>

              <table
                style={{
                  width: "100%",
                  borderCollapse:
                    "collapse",
                  marginBottom:
                    "20px",
                }}
              >
                <tbody>
                  <tr
                    style={{
                      borderBottom:
                        "1px solid #ddd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      المادة الجافة / MS
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {printRation.totalDryMatter.toFixed(
                        1
                      )}{" "}
                      kg
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #ddd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      الطاقة / UFL
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {printRation.totalUFL.toFixed(
                        1
                      )}
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #ddd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      البروتين / PDI
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {printRation.totalPDI.toFixed(
                        0
                      )}{" "}
                      g
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #ddd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      الألياف / NDF
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {printRation.totalNDF.toFixed(
                        1
                      )}
                      %
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #ddd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      الكالسيوم / Ca
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {printRation.totalCalcium.toFixed(
                        1
                      )}{" "}
                      g
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #ddd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      الفوسفور / P
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {printRation.totalPhosphorus.toFixed(
                        1
                      )}{" "}
                      g
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #ddd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "6px 4px",
                      }}
                    >
                      التكلفة اليومية
                    </td>

                    <td
                      style={{
                        padding:
                          "6px 4px",
                        textAlign:
                          "left",
                      }}
                    >
                      {printRation.costPerDay.toFixed(
                        2
                      )}{" "}
                      €
                    </td>
                  </tr>
                </tbody>
              </table>

              <h2
                style={{
                  fontSize: "16px",
                  fontWeight:
                    "bold",
                  marginBottom:
                    "8px",
                }}
              >
                متوسط الرأس الواحد /
                Moyenne par tête
              </h2>

              <table
                style={{
                  width: "100%",
                  borderCollapse:
                    "collapse",
                  marginBottom:
                    "20px",
                  background:
                    "#ecfeff",
                  border:
                    "1px solid #a5f3fc",
                }}
              >
                <tbody>
                  <tr
                    style={{
                      borderBottom:
                        "1px solid #bae6fd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      MS / tête
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {dryMatterPerHead.toFixed(
                        2
                      )}{" "}
                      kg MS
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #bae6fd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      UFL / tête
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {uflPerHead.toFixed(
                        2
                      )}{" "}
                      UFL
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #bae6fd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      PDI / tête
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {pdiPerHead.toFixed(
                        0
                      )}{" "}
                      g PDI
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #bae6fd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      Ca / tête
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {calciumPerHead.toFixed(
                        1
                      )}{" "}
                      g
                    </td>
                  </tr>

                  <tr
                    style={{
                      borderBottom:
                        "1px solid #bae6fd",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      P / tête
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {phosphorusPerHead.toFixed(
                        1
                      )}{" "}
                      g
                    </td>
                  </tr>

                  <tr>
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      تكلفة / رأس
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {costPerHead.toFixed(
                        2
                      )}{" "}
                      €
                    </td>
                  </tr>
                </tbody>
              </table>

              <h2
                style={{
                  fontSize: "16px",
                  fontWeight:
                    "bold",
                  marginBottom:
                    "8px",
                }}
              >
                كثافة العليقة /
                Densité nutritionnelle
              </h2>

              <table
                style={{
                  width: "100%",
                  borderCollapse:
                    "collapse",
                  marginBottom:
                    "20px",
                  background:
                    "#eff6ff",
                  border:
                    "1px solid #bfdbfe",
                }}
              >
                <tbody>
                  <tr
                    style={{
                      borderBottom:
                        "1px solid #bfdbfe",
                    }}
                  >
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      الكثافة الطاقية
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {printedEnergyDensity.toFixed(
                        2
                      )}{" "}
                      UFL/kg MS
                    </td>
                  </tr>

                  <tr>
                    <td
                      style={{
                        padding:
                          "7px 6px",
                      }}
                    >
                      الكثافة البروتينية
                    </td>

                    <td
                      style={{
                        padding:
                          "7px 6px",
                        textAlign:
                          "left",
                        fontWeight:
                          "bold",
                      }}
                    >
                      {printedProteinDensity.toFixed(
                        0
                      )}{" "}
                      g PDI/kg MS
                    </td>
                  </tr>
                </tbody>
              </table>

              {printRation.warnings.length >
                0 && (
                <>
                  <h2
                    style={{
                      fontSize:
                        "16px",
                      fontWeight:
                        "bold",
                      marginBottom:
                        "8px",
                    }}
                  >
                    تحذيرات /
                    Avertissements
                  </h2>

                  <ul
                    style={{
                      marginBottom:
                        "20px",
                      paddingRight:
                        "18px",
                    }}
                  >
                    {printRation.warnings.map(
                      (
                        warning: string,
                        index: number
                      ) => (
                        <li
                          key={`print-warning-${index}`}
                          style={{
                            marginBottom:
                              "4px",
                            fontSize:
                              "13px",
                          }}
                        >
                          {warning}
                        </li>
                      )
                    )}
                  </ul>
                </>
              )}

              {printRation.recommendations.length >
                0 && (
                <>
                  <h2
                    style={{
                      fontSize:
                        "16px",
                      fontWeight:
                        "bold",
                      marginBottom:
                        "8px",
                    }}
                  >
                    توصيات /
                    Recommandations
                  </h2>

                  <ul
                    style={{
                      paddingRight:
                        "18px",
                    }}
                  >
                    {printRation.recommendations.map(
                      (
                        recommendation: string,
                        index: number
                      ) => (
                        <li
                          key={`print-recommendation-${index}`}
                          style={{
                            marginBottom:
                              "4px",
                            fontSize:
                              "13px",
                          }}
                        >
                          {recommendation}
                        </li>
                      )
                    )}
                  </ul>
                </>
              )}
            </div>
          )
        })()}

    </>
  )
}
