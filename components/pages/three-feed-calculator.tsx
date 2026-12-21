"use client"

import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import {
  Calculator,
  Info,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
} from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import type { Cow, FeedIngredient } from "@/types"
import {
  calculateEnergyNeeds,
  calculateProteinNeeds,
  calculateIntakeCapacityUEL,
  calculateMineralNeeds,
} from "@/lib/nutrition"
import {
  calculateThreeFeedRation,
  getDefaultSubstitutionRate,
  resolveManualCorrectionE,
  type ThreeFeedResult,
} from "@/lib/nutrition/three-feed-ration-calculator"

interface ThreeFeedCalculatorProps {
  cows: Cow[]
  feedLibrary: FeedIngredient[]
}

const STEP_LABELS: Record<string, string> = {
  forage_only: "✅ العلف الخشن وحده يكفي لتغطية الطاقة",
  needs_concentrate1: "➕ احتاج مركّز طاقة (C1) لتغطية الطاقة",
  protein_covered_by_f_c1: "✅ البروتين مغطّى من الخشن والمركّز الأول، بدون حاجة لمركّز ثانٍ",
  protein_case_c1_zero: "➕ أُضيف مركّز بروتين (C2) مباشرة (بدون مركّز طاقة أصلاً)",
  protein_case_similar_uf: "➕ أُضيف مركّز بروتين (C2) بديل جزئي عن مركّز الطاقة (قيمهما الطاقية متقاربة)",
  protein_case_full_system: "➕ حُلّ نظام معادلتين لضبط كمية المركّزين معاً (طاقة + بروتين)",
  protein_case_no_unique_solution: "⚠️ لا يوجد حل وحيد بهذا التوليف من الأعلاف",
}

export function ThreeFeedCalculator({
  cows,
  feedLibrary,
}: ThreeFeedCalculatorProps) {
  const forages = useMemo(
    () => feedLibrary.filter((f) => f.type === "forage"),
    [feedLibrary]
  )
  const concentrates = useMemo(
    () => feedLibrary.filter((f) => f.type === "concentrate"),
    [feedLibrary]
  )

  const [selectedCowId, setSelectedCowId] = useState<string>("")
  const [manualMode, setManualMode] = useState(false)

  const [manualBesUF, setManualBesUF] = useState<number>(18)
  const [manualBesPDI, setManualBesPDI] = useState<number>(1800)
  const [manualCI, setManualCI] = useState<number>(20)
  const [manualBesCa, setManualBesCa] = useState<number>(80)
  const [manualBesP, setManualBesP] = useState<number>(55)
  // خطوتا 4 و5: مدخلات اختيارية (فارغ = غير مدخل)
  const [manualBesCaAbs, setManualBesCaAbs] = useState<string>("")
  const [manualBesPAbs, setManualBesPAbs] = useState<string>("")
  const [manualMilkKg, setManualMilkKg] = useState<string>("")

  const [forageId, setForageId] = useState<string>("")
  const [concentrate1Id, setConcentrate1Id] = useState<string>("")
  const [concentrate2Id, setConcentrate2Id] = useState<string>("")
  const [correctionE, setCorrectionE] = useState<number>(0)
  const [customSg, setCustomSg] = useState<number | null>(null)

  const [result, setResult] = useState<ThreeFeedResult | null>(null)

  const selectedCow = cows.find((c) => c.id === selectedCowId)

  const computedNeeds = useMemo(() => {
    if (!selectedCow || manualMode) return null
    const energy = calculateEnergyNeeds(selectedCow)
    const protein = calculateProteinNeeds(selectedCow)
    // CI في منهجية F+C1+C2 بوحدات الإشغال UEL (INRA)، لا كغ مادة جافة
    const intake = calculateIntakeCapacityUEL(selectedCow)
    const minerals = calculateMineralNeeds(selectedCow)
    return {
      besUF: energy.total,
      besPDI: protein.total,
      ci: intake,
      besCa: minerals.calcium,
      besP: minerals.phosphorus,
    }
  }, [selectedCow, manualMode])

  const forage = forages.find((f) => f.id === forageId)
  const concentrate1 = concentrates.find((f) => f.id === concentrate1Id)
  const concentrate2 = concentrates.find((f) => f.id === concentrate2Id)

  const effectiveSg =
    customSg ??
    forage?.substitutionRate ??
    (forage ? getDefaultSubstitutionRate(forage.nameFr || forage.name) : 0.55)

  const canCompute = Boolean(
    forage &&
      concentrate1 &&
      concentrate2 &&
      (manualMode || computedNeeds)
  )

  const handleCompute = () => {
    if (!forage || !concentrate1 || !concentrate2) return

    const besUF = manualMode ? manualBesUF : computedNeeds?.besUF ?? 0
    const besPDI = manualMode ? manualBesPDI : computedNeeds?.besPDI ?? 0
    const ci = manualMode ? manualCI : computedNeeds?.ci ?? 0
    const besCa = manualMode ? manualBesCa : computedNeeds?.besCa
    const besP = manualMode ? manualBesP : computedNeeds?.besP
    const parseOptional = (v: string) =>
      v.trim() === "" ? undefined : parseFloat(v)
    const besCaAbs = parseOptional(manualBesCaAbs)
    const besPAbs = parseOptional(manualBesPAbs)
    const milkKg = manualMode
      ? parseOptional(manualMilkKg)
      : selectedCow?.dailyMilkProduction

    const output = calculateThreeFeedRation({
      forageUFL: forage.ufl,
      forageVE: forage.fillValue ?? 1.0,
      foragePDIE: forage.digestibleProtein,
      forageCalcium: forage.calcium,
      foragePhosphorus: forage.phosphorus,
      foragePDIN: forage.pdin,
      forageCalciumAbsorbable: forage.calciumAbsorbable,
      foragePhosphorusAbsorbable: forage.phosphorusAbsorbable,
      substitutionRate: effectiveSg,

      concentrate1UFL: concentrate1.ufl,
      concentrate1PDIE: concentrate1.digestibleProtein,
      concentrate1Calcium: concentrate1.calcium,
      concentrate1Phosphorus: concentrate1.phosphorus,
      concentrate1PDIN: concentrate1.pdin,
      concentrate1CalciumAbsorbable: concentrate1.calciumAbsorbable,
      concentrate1PhosphorusAbsorbable: concentrate1.phosphorusAbsorbable,

      concentrate2UFL: concentrate2.ufl,
      concentrate2PDIE: concentrate2.digestibleProtein,
      concentrate2Calcium: concentrate2.calcium,
      concentrate2Phosphorus: concentrate2.phosphorus,
      concentrate2PDIN: concentrate2.pdin,
      concentrate2CalciumAbsorbable: concentrate2.calciumAbsorbable,
      concentrate2PhosphorusAbsorbable: concentrate2.phosphorusAbsorbable,

      besoinUF: besUF,
      besoinPDI: besPDI,
      capaciteIngestion: ci,
      besoinCalcium: besCa,
      besoinPhosphorus: besP,
      besoinCalciumAbsorbable: besCaAbs,
      besoinPhosphorusAbsorbable: besPAbs,
      milkProductionKg: milkKg,
      // في وضع البقرة BesUF شامل E أصلًا، فالهامش اليدوي يُصفَّر حتى لا يُحتسب مرتين
      correctionEnergetique: resolveManualCorrectionE(manualMode, correctionE),
    })

    setResult(output)
  }

  return (
    <div className="space-y-6 pb-20">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-2"
      >
        <h1 className="text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl flex items-center gap-3">
          <Calculator className="h-8 w-8 text-teal-600" />
          حاسبة خشن + مركّزين / Calcul rapide (F + C1 + C2)
        </h1>
        <p className="text-gray-600">
          طريقة INRA الكلاسيكية (Agabriel et al., 2007): علف خشن واحد + مركّز
          طاقة + مركّز بروتين
        </p>
      </motion.div>

      <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800 flex gap-2">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          هذي حاسبة مخصّصة لحالة &quot;خشن واحد + مركّزين&quot; بالضبط. لتكوين وجبة
          كاملة بعدة أعلاف، استخدم صفحة &quot;تكوين الوجبات&quot; العادية.
        </span>
      </div>

      {/* 1. الاحتياجات */}
      <Card>
        <CardHeader>
          <CardTitle>1️⃣ الاحتياجات (BesUF, BesPDI, CI)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Button
              variant={manualMode ? "outline" : "default"}
              size="sm"
              onClick={() => setManualMode(false)}
              className={!manualMode ? "bg-teal-600 hover:bg-teal-700" : ""}
            >
              من بيانات بقرة
            </Button>
            <Button
              variant={manualMode ? "default" : "outline"}
              size="sm"
              onClick={() => setManualMode(true)}
              className={manualMode ? "bg-teal-600 hover:bg-teal-700" : ""}
            >
              إدخال يدوي
            </Button>
          </div>

          {!manualMode ? (
            <div>
              <label className="text-sm font-medium block mb-1">اختر البقرة</label>
              <select
                value={selectedCowId}
                onChange={(e) => setSelectedCowId(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 bg-white text-sm"
              >
                <option value="">-- اختر --</option>
                {cows.map((cow) => (
                  <option key={cow.id} value={cow.id}>
                    {cow.name} ({cow.earTag})
                  </option>
                ))}
              </select>

              {computedNeeds && (
                <div className="grid grid-cols-3 gap-3 mt-3 text-center text-xs">
                  <div className="bg-green-50 rounded p-2">
                    <p className="text-gray-600">BesUF</p>
                    <p className="font-bold text-green-900">{computedNeeds.besUF.toFixed(1)}</p>
                  </div>
                  <div className="bg-purple-50 rounded p-2">
                    <p className="text-gray-600">BesPDI</p>
                    <p className="font-bold text-purple-900">{computedNeeds.besPDI.toFixed(0)} g</p>
                  </div>
                  <div className="bg-yellow-50 rounded p-2">
                    <p className="text-gray-600">CI</p>
                    <p className="font-bold text-yellow-900">{computedNeeds.ci.toFixed(1)} UEL</p>
                  </div>
                </div>
              )}
              {computedNeeds && (
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <div>
                    <label className="text-xs font-medium block mb-1">BesCa_abs (g) - خطوة 5 اختياري</label>
                    <Input type="number" value={manualBesCaAbs} placeholder="اختياري" onChange={(e) => setManualBesCaAbs(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs font-medium block mb-1">BesP_abs (g) - خطوة 5 اختياري</label>
                    <Input type="number" value={manualBesPAbs} placeholder="اختياري" onChange={(e) => setManualBesPAbs(e.target.value)} />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium block mb-1">BesUF (UFL)</label>
                <Input
                  type="number"
                  value={manualBesUF}
                  onChange={(e) => setManualBesUF(parseFloat(e.target.value) || 0)}
                />
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">BesPDI (g)</label>
                <Input
                  type="number"
                  value={manualBesPDI}
                  onChange={(e) => setManualBesPDI(parseFloat(e.target.value) || 0)}
                />
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">CI (UEL)</label>
                <Input
                  type="number"
                  value={manualCI}
                  onChange={(e) => setManualCI(parseFloat(e.target.value) || 0)}
                />
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">BesCa (g) - اختياري</label>
                <Input
                  type="number"
                  value={manualBesCa}
                  onChange={(e) => setManualBesCa(parseFloat(e.target.value) || 0)}
                />
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">BesP (g) - اختياري</label>
                <Input
                  type="number"
                  value={manualBesP}
                  onChange={(e) => setManualBesP(parseFloat(e.target.value) || 0)}
                />
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">إنتاج الحليب (كغ/يوم) - لعتبة Rmic</label>
                <Input
                  type="number"
                  value={manualMilkKg}
                  placeholder="اختياري"
                  onChange={(e) => setManualMilkKg(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">BesCa_abs (g) - خطوة 5</label>
                <Input
                  type="number"
                  value={manualBesCaAbs}
                  placeholder="اختياري"
                  onChange={(e) => setManualBesCaAbs(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">BesP_abs (g) - خطوة 5</label>
                <Input
                  type="number"
                  value={manualBesPAbs}
                  placeholder="اختياري"
                  onChange={(e) => setManualBesPAbs(e.target.value)}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. الأعلاف */}
      <Card>
        <CardHeader>
          <CardTitle>2️⃣ اختر الأعلاف الثلاثة</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium block mb-1">
              العلف الخشن (F)
            </label>
            <select
              value={forageId}
              onChange={(e) => {
                setForageId(e.target.value)
                setCustomSg(null)
              }}
              className="w-full border border-gray-300 rounded-md px-3 py-2 bg-white text-sm"
            >
              <option value="">-- اختر علف خشن --</option>
              {forages.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nameAr || f.name} (UFL {f.ufl}, PDI {f.digestibleProtein})
                </option>
              ))}
            </select>
            {forage && (
              <div className="flex items-center gap-2 mt-2">
                <span className="text-xs text-gray-500">معامل الاستبدال Sg:</span>
                <Input
                  type="number"
                  step="0.01"
                  value={effectiveSg}
                  onChange={(e) => setCustomSg(parseFloat(e.target.value) || 0)}
                  className="w-24 h-8 text-xs"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium block mb-1">
                مركّز الطاقة (C1)
              </label>
              <select
                value={concentrate1Id}
                onChange={(e) => setConcentrate1Id(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 bg-white text-sm"
              >
                <option value="">-- اختر --</option>
                {concentrates.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nameAr || f.name} (UFL {f.ufl}, PDI {f.digestibleProtein})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">
                مركّز البروتين (C2)
              </label>
              <select
                value={concentrate2Id}
                onChange={(e) => setConcentrate2Id(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 bg-white text-sm"
              >
                <option value="">-- اختر --</option>
                {concentrates.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nameAr || f.name} (UFL {f.ufl}, PDI {f.digestibleProtein})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium block mb-1">
              هامش تصحيح E (اختياري، افتراضي 0)
            </label>
            <Input
              type="number"
              step="0.1"
              value={manualMode ? correctionE : 0}
              disabled={!manualMode}
              onChange={(e) => setCorrectionE(parseFloat(e.target.value) || 0)}
              className="w-32"
            />
            {!manualMode && (
              <p className="text-xs text-gray-500 mt-1">
                في وضع اختيار البقرة احتياج الطاقة (BesUF) يشمل تصحيح E
                التقديري أصلًا، فالحقل معطّل حتى لا يُحتسب E مرتين. الهامش
                اليدوي متاح في الوضع اليدوي فقط حيث BesUF خام.
              </p>
            )}
          </div>

          <Button
            onClick={handleCompute}
            disabled={!canCompute}
            className="w-full bg-teal-600 hover:bg-teal-700"
          >
            <Sparkles className="h-4 w-4 mr-2" />
            احسب الكميات
          </Button>
        </CardContent>
      </Card>

      {/* 3. النتيجة */}
      {result && (
        <Card className={result.warnings.length === 0 ? "border-green-300" : "border-orange-300"}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {result.warnings.length === 0 ? (
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-orange-600" />
              )}
              النتيجة
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              {result.steps.map((step, idx) => (
                <p key={idx} className="text-sm text-gray-700">
                  {STEP_LABELS[step] || step}
                </p>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-teal-50 rounded-lg p-3">
                <p className="text-xs text-gray-600">العلف الخشن (F)</p>
                <p className="text-xl font-bold text-teal-900">{result.qiForage}</p>
                <p className="text-xs text-gray-500">كغ MS</p>
              </div>
              <div className="bg-blue-50 rounded-lg p-3">
                <p className="text-xs text-gray-600">مركّز الطاقة (C1)</p>
                <p className="text-xl font-bold text-blue-900">{result.qiConcentrate1}</p>
                <p className="text-xs text-gray-500">كغ MS</p>
              </div>
              <div className="bg-purple-50 rounded-lg p-3">
                <p className="text-xs text-gray-600">مركّز البروتين (C2)</p>
                <p className="text-xl font-bold text-purple-900">{result.qiConcentrate2}</p>
                <p className="text-xs text-gray-500">كغ MS</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex justify-between p-2 bg-gray-50 rounded">
                <span className="text-gray-600">UFL متوفر:</span>
                <span className="font-medium">
                  {result.apportsUFL}{" "}
                  <span
                    className={
                      Math.abs(result.energyBalancePercent) < 5
                        ? "text-green-600"
                        : "text-orange-600"
                    }
                  >
                    ({result.energyBalancePercent > 0 ? "+" : ""}
                    {result.energyBalancePercent.toFixed(1)}%)
                  </span>
                </span>
              </div>
              <div className="flex justify-between p-2 bg-gray-50 rounded">
                <span className="text-gray-600">PDI متوفر:</span>
                <span className="font-medium">
                  {result.apportsPDIE} g{" "}
                  <span
                    className={
                      Math.abs(result.proteinBalancePercent) < 5
                        ? "text-green-600"
                        : "text-orange-600"
                    }
                  >
                    ({result.proteinBalancePercent > 0 ? "+" : ""}
                    {result.proteinBalancePercent.toFixed(1)}%)
                  </span>
                </span>
              </div>
            </div>

            {/* خطوة 4: توازن الكرش */}
            <div className={`text-sm border rounded p-3 space-y-1 ${result.rumenStatus === "ok" ? "bg-green-50 border-green-200 text-green-800" : result.rumenStatus === "not_available" ? "bg-gray-50 border-gray-200 text-gray-600" : "bg-orange-50 border-orange-200 text-orange-800"}`}>
              <p className="font-semibold">خطوة 4 — توازن الكرش (Rmic)</p>
              {result.rmic !== undefined ? (
                <p>
                  Rmic = {result.rmic.toFixed(1)} g/UFL
                  {result.seuilPDI !== undefined && <> مقابل العتبة {result.seuilPDI} g/UFL</>}
                  {result.apportsPDIN !== undefined && <> (PDIN متوفر {result.apportsPDIN} g)</>}
                </p>
              ) : null}
              <p>{result.rumenNote}</p>
            </div>

            {/* خطوة 5: المعادن */}
            {result.mineralRatioNote && (
              <div className="text-sm bg-cyan-50 border border-cyan-200 rounded p-3 text-cyan-800 space-y-1">
                <p className="font-semibold">
                  خطوة 5 — الكالسيوم والفوسفور ({result.mineralBasis === "absorbable" ? "أساس امتصاصي" : "أساس إجمالي"})
                </p>
                {result.mineralBasis === "absorbable" && (
                  <p>
                    Ca_abs متوفر {result.apportsCalciumAbsorbable} g (عجز {result.deficitCalciumAbsorbable} g) ·
                    P_abs متوفر {result.apportsPhosphorusAbsorbable} g (عجز {result.deficitPhosphorusAbsorbable} g)
                    {result.rMineral !== undefined && <> · R_minéral = {result.rMineral}</>}
                  </p>
                )}
                <p>🧪 {result.mineralRatioNote}</p>
              </div>
            )}

            {result.warnings.length > 0 && (
              <div className="space-y-1">
                {result.warnings.map((w, idx) => (
                  <p key={idx} className="text-sm text-orange-700 bg-orange-50 p-2 rounded">
                    {w}
                  </p>
                ))}
              </div>
            )}

            <div className="text-xs text-gray-400 border-t pt-2">
              DERm = {result.derMinimale} UFL/UEL · DEF الخشن = {result.densiteEnergetiqueForage} UFL/UEL
              — خطوتا 4 و5 تحتاجان PDIN وCa_abs/P_abs مسجلة في مكتبة الأعلاف.
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
