"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { Cow } from "@/types"
import { generateId } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"

interface CowDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  cow?: Cow | null
  onSave: (cow: Cow) => void
}

type Step = 0 | 1 | 2 | 3
type AnimalCategory = "lactatingCow" | "dryCow" | "heifer"

const BREEDS = [
  "Holstein",
  "Montbéliarde",
  "Normande",
  "Prim'Holstein",
  "Jersey",
  "Brune",
  "Simmental",
  "Tarentaise",
] as const

const PREGNANCY_STATUS = [
  { value: "open", label: "Ouverte" },
  { value: "pregnant", label: "Gestante" },
  { value: "dry", label: "Tarie" },
] as const

const STEP_TITLES = ["Identification", "État corporel", "Production", "Reproduction"] as const

const ANIMAL_CATEGORIES: Array<{ value: AnimalCategory; label: string }> = [
  { value: "lactatingCow", label: "بقرة حلوب / Vache laitière" },
  { value: "dryCow", label: "بقرة جافة / Vache tarie" },
  { value: "heifer", label: "عجلة / Génisse" },
]
const GESTATION_LENGTH_DAYS = 285

const EMPTY_COW: Partial<Cow> = {
  name: "",
  earTag: "",
  breed: "Holstein",
  birthDate: "",
  weight: 600,
  lactationNumber: 1,
  daysInMilk: 0,
  dailyMilkProduction: 0,
  milkFat: 4,
  milkProtein: 3.2,
  bodyConditionScore: 3,
  pregnancyStatus: "open",
  daysPregnant: undefined,
  calvingDate: undefined,
  lastCalvingDate: undefined,
  geneticIndex: undefined,
  notes: "",
}

function startOfLocalDay(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function parseDateInput(value: string) {
  const parsed = new Date(`${value}T00:00:00`)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function calculateDaysInMilk(lastCalvingDate: string, now = new Date()) {
  const calving = parseDateInput(lastCalvingDate)
  if (!calving) return 0
  return Math.max(0, Math.floor((startOfLocalDay(now).getTime() - calving.getTime()) / 86_400_000))
}

function calculateDaysPregnant(expectedCalvingDate: string, now = new Date()) {
  const expectedCalving = parseDateInput(expectedCalvingDate)
  if (!expectedCalving) return undefined
  const daysUntilCalving = Math.ceil((expectedCalving.getTime() - startOfLocalDay(now).getTime()) / 86_400_000)
  return Math.max(0, Math.min(GESTATION_LENGTH_DAYS, GESTATION_LENGTH_DAYS - daysUntilCalving))
}

export function CowDialog({ open, onOpenChange, cow, onSave }: CowDialogProps) {
  const [step, setStep] = useState<Step>(0)
  const [animalCategory, setAnimalCategory] = useState<AnimalCategory>("lactatingCow")
  const [formData, setFormData] = useState<Partial<Cow>>(EMPTY_COW)

  useEffect(() => {
    if (!open) return
    setStep(0)
    const initial = cow ? { ...cow } : { ...EMPTY_COW }
    
    // استنتاج الفئة عند التعديل
    const initialCategory = initial.animalCategory || (initial.isHeifer
        ? "heifer"
        : initial.pregnancyStatus === "dry"
          ? "dryCow"
          : "lactatingCow");
          
    setAnimalCategory(initialCategory)
    
    if (initial.lastCalvingDate) initial.daysInMilk = calculateDaysInMilk(initial.lastCalvingDate)
    if (initial.pregnancyStatus === "pregnant" && initial.calvingDate) {
      initial.daysPregnant = calculateDaysPregnant(initial.calvingDate)
    }
    setFormData(initial)
  }, [open, cow])

  const today = useMemo(() => {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, "0")
    const day = String(now.getDate()).padStart(2, "0")
    return `${year}-${month}-${day}`
  }, [])

  const updateField = <K extends keyof Cow>(field: K, value: Cow[K]) => {
    setFormData((previous) => ({ ...previous, [field]: value }))
  }

  const fail = (description: string) => {
    toast({ title: "Erreur", description, type: "error" })
    return false
  }

  const validateStep = (targetStep: Step) => {
    if (targetStep === 0) {
      if (!formData.name?.trim()) return fail("Le nom de la vache est obligatoire")
      if (!formData.earTag?.trim()) return fail("Le numéro de boucle est obligatoire")
      if (!formData.birthDate) return fail("La date de naissance est obligatoire")
      if (formData.birthDate > today) return fail("La date de naissance ne peut pas être dans le futur")
    }
    if (targetStep === 1) {
      if (!formData.weight || formData.weight < 250 || formData.weight > 1000) return fail("Le poids doit être compris entre 250 et 1000 kg")
      const bcs = formData.bodyConditionScore ?? 0
      if (bcs < 1 || bcs > 5) return fail("La note d'état corporel doit être entre 1 et 5")
    }
    if (targetStep === 2) {
      if (animalCategory === "lactatingCow") {
        if ((formData.lactationNumber ?? 0) < 1) return fail("Le numéro de lactation doit être supérieur ou égal à 1")
        if ((formData.daysInMilk ?? 0) < 0 || (formData.daysInMilk ?? 0) > 730) return fail("Les jours en lait doivent être compris entre 0 et 730")
        if ((formData.dailyMilkProduction ?? 0) < 0 || (formData.dailyMilkProduction ?? 0) > 100) return fail("La production laitière doit être comprise entre 0 et 100 L/jour")
        if ((formData.milkFat ?? 0) < 2 || (formData.milkFat ?? 0) > 8) return fail("Le TB doit être compris entre 2 et 8 %")
        if ((formData.milkProtein ?? 0) < 2 || (formData.milkProtein ?? 0) > 6) return fail("Le TP doit être compris entre 2 et 6 %")
      }
    }
    if (targetStep === 3 && formData.pregnancyStatus === "pregnant") {
      if (!formData.calvingDate && formData.daysPregnant === undefined) return fail("Saisissez la date de vêlage prévue ou les jours de gestation")
      const days = formData.daysPregnant
      if (days !== undefined && (days < 0 || days > GESTATION_LENGTH_DAYS)) return fail("Les jours de gestation doivent être compris entre 0 et 285")
      if (formData.calvingDate && formData.calvingDate < today) return fail("La date de vêlage prévue ne peut pas être dans le passé")
    }
    return true
  }

  const next = () => {
    if (!validateStep(step)) return
    setStep((current) => Math.min(3, current + 1) as Step)
  }

  const previous = () => setStep((current) => Math.max(0, current - 1) as Step)

  const save = () => {
    for (const checkedStep of [0, 1, 2, 3] as Step[]) {
      if (!validateStep(checkedStep)) {
        setStep(checkedStep)
        return
      }
    }

    const daysInMilk = formData.lastCalvingDate ? calculateDaysInMilk(formData.lastCalvingDate) : (formData.daysInMilk ?? 0)
    const daysPregnant = formData.pregnancyStatus === "pregnant"
      ? (formData.calvingDate ? calculateDaysPregnant(formData.calvingDate) : formData.daysPregnant)
      : undefined
    const isHeifer = animalCategory === "heifer"
    const isDryCow = animalCategory === "dryCow"

    const completeCow: Cow = {
      id: cow?.id || generateId(),
      name: formData.name!.trim(),
      earTag: formData.earTag!.trim(),
      breed: formData.breed || "Holstein",
      birthDate: formData.birthDate!,
      weight: formData.weight ?? 600,
      lactationNumber: formData.lactationNumber ?? 1,
      daysInMilk,
      dailyMilkProduction: animalCategory === "lactatingCow" ? (formData.dailyMilkProduction ?? 0) : 0,
      milkFat: formData.milkFat ?? 4,
      milkProtein: formData.milkProtein ?? 3.2,
      bodyConditionScore: formData.bodyConditionScore ?? 3,
      pregnancyStatus: isDryCow ? "dry" : (formData.pregnancyStatus === "dry" ? "open" : (formData.pregnancyStatus ?? "open")),
      daysPregnant,
      calvingDate: formData.pregnancyStatus === "pregnant" ? formData.calvingDate : undefined,
      lastCalvingDate: formData.lastCalvingDate,
      geneticIndex: formData.geneticIndex,
      notes: formData.notes,
      animalCategory, // تم التعديل: حفظ الفئة الجديدة ليقرأها النظام
      isHeifer,
      targetDailyGain: formData.targetDailyGain,
      groupId: formData.groupId,
      dryPhaseOverride: formData.dryPhaseOverride,
      healthStatus: formData.healthStatus ?? "healthy",
    }

    onSave(completeCow)
    toast({
      title: cow ? "Vache modifiée" : "Vache ajoutée",
      description: `${completeCow.name} a été ${cow ? "mise à jour" : "ajoutée au troupeau"}`,
      type: "success",
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto p-0">
        <DialogHeader className="border-b px-5 pb-4 pt-5">
          <DialogTitle>{cow ? "Modifier la vache" : "Ajouter une vache"}</DialogTitle>
          <div className="mt-4 grid grid-cols-4 gap-2" aria-label="Progression du formulaire">
            {STEP_TITLES.map((title, index) => (
              <button key={title} type="button" onClick={() => index <= step && setStep(index as Step)} className={`min-h-11 rounded-lg px-2 text-xs font-medium transition ${index === step ? "bg-green-600 text-white" : index < step ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-500"}`}>
                <span className="block text-base">{index + 1}</span>
                <span className="hidden sm:block">{title}</span>
              </button>
            ))}
          </div>
        </DialogHeader>

        <div className="space-y-5 px-5 py-5">
          <h3 className="text-base font-semibold text-slate-800">{STEP_TITLES[step]}</h3>

          {step === 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="نوع الحيوان / Catégorie animale *">
                <select
                  value={animalCategory}
                  onChange={(event) => {
                    const category = event.target.value as AnimalCategory
                    setAnimalCategory(category)
                    if (category === "heifer") {
                      updateField("isHeifer", true)
                      updateField("pregnancyStatus", "open")
                      updateField("dailyMilkProduction", 0)
                    } else if (category === "dryCow") {
                      updateField("isHeifer", false)
                      updateField("pregnancyStatus", "dry")
                      updateField("dailyMilkProduction", 0)
                    } else {
                      updateField("isHeifer", false)
                      if (formData.pregnancyStatus === "dry") updateField("pregnancyStatus", "open")
                    }
                  }}
                  className="h-10 w-full rounded-md border border-gray-300 px-3"
                >
                  {ANIMAL_CATEGORIES.map((category) => (
                    <option key={category.value} value={category.value}>{category.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Nom *"><Input value={formData.name ?? ""} onChange={(event) => updateField("name", event.target.value)} placeholder="Ex: Marguerite" /></Field>
              <Field label="Numéro de boucle *"><Input value={formData.earTag ?? ""} onChange={(event) => updateField("earTag", event.target.value)} placeholder="Ex: 1042" /></Field>
              <Field label="Race"><select value={formData.breed} onChange={(event) => updateField("breed", event.target.value)} className="h-10 w-full rounded-md border border-gray-300 px-3">{BREEDS.map((breed) => <option key={breed}>{breed}</option>)}</select></Field>
              <Field label="Date de naissance *"><Input type="date" max={today} value={formData.birthDate ?? ""} onChange={(event) => updateField("birthDate", event.target.value)} /></Field>
              <Field label="Index génétique (ISU)"><Input type="number" value={formData.geneticIndex ?? ""} onChange={(event) => updateField("geneticIndex", event.target.value ? Number(event.target.value) : undefined)} placeholder="Optionnel" /></Field>
              <Field label="Notes"><textarea value={formData.notes ?? ""} onChange={(event) => updateField("notes", event.target.value)} className="min-h-20 w-full rounded-md border border-gray-300 px-3 py-2" placeholder="Informations complémentaires..." /></Field>
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Poids vif (kg)"><Input type="number" min={250} max={1000} step={5} value={formData.weight ?? ""} onChange={(event) => updateField("weight", Number(event.target.value))} /></Field>
              <Field label="Note d'état corporel (1 à 5)"><Input type="number" min={1} max={5} step={0.25} value={formData.bodyConditionScore ?? ""} onChange={(event) => updateField("bodyConditionScore", Number(event.target.value))} /></Field>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {animalCategory === "lactatingCow" ? (
                <>
                  <Field label="Numéro de lactation"><Input type="number" min={1} max={15} value={formData.lactationNumber ?? ""} onChange={(event) => updateField("lactationNumber", Number(event.target.value))} /></Field>
                  <Field label="Dernier vêlage">
                    <Input 
                      type="date" 
                      max={today} 
                      value={formData.lastCalvingDate ?? ""} 
                      onChange={(event) => { 
                        const value = event.target.value || undefined; 
                        updateField("lastCalvingDate", value); 
                        if (value) updateField("daysInMilk", calculateDaysInMilk(value)) 
                      }} 
                    />
                  </Field>
                  <Field label={formData.lastCalvingDate ? "Jours en lait (calcul auto)" : "Jours en lait"}>
                    <Input 
                      type="number" 
                      min={0} max={730} 
                      value={formData.daysInMilk ?? ""} 
                      onChange={(e) => updateField("daysInMilk", Number(e.target.value))}
                      className={formData.lastCalvingDate ? "bg-slate-50" : ""}
                      readOnly={!!formData.lastCalvingDate} // تم التعديل: يسمح بالكتابة اليدوية إذا لم يكن هناك تاريخ
                    />
                  </Field>
                  <Field label="Production (L/jour)"><Input type="number" min={0} max={100} step={0.1} value={formData.dailyMilkProduction ?? ""} onChange={(event) => updateField("dailyMilkProduction", Number(event.target.value))} /></Field>
                  <Field label="TB (%)"><Input type="number" min={2} max={8} step={0.1} value={formData.milkFat ?? ""} onChange={(event) => updateField("milkFat", Number(event.target.value))} /></Field>
                  <Field label="TP (%)"><Input type="number" min={2} max={6} step={0.1} value={formData.milkProtein ?? ""} onChange={(event) => updateField("milkProtein", Number(event.target.value))} /></Field>
                </>
              ) : animalCategory === "heifer" ? (
                <Field label="Gain quotidien cible (kg/jour)"><Input type="number" min={0.1} max={1.5} step={0.05} value={formData.targetDailyGain ?? 0.6} onChange={(event) => updateField("targetDailyGain", Number(event.target.value))} /></Field>
              ) : (
                <p className="md:col-span-2 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">Aucune production laitière pendant le tarissement.</p>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Statut de gestation">
                <select 
                  value={formData.pregnancyStatus} 
                  onChange={(event) => { 
                    const status = event.target.value as Cow["pregnancyStatus"]; 
                    updateField("pregnancyStatus", status); 
                    if (status !== "pregnant") { 
                      updateField("daysPregnant", undefined); 
                      updateField("calvingDate", undefined) 
                    } 
                  }} 
                  className="h-10 w-full rounded-md border border-gray-300 px-3"
                >
                  {PREGNANCY_STATUS.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
                </select>
              </Field>
              {formData.pregnancyStatus === "pregnant" && (
                <>
                  <Field label="Date de vêlage prévue">
                    <Input 
                      type="date" 
                      min={today} 
                      value={formData.calvingDate ?? ""} 
                      onChange={(event) => { 
                        const value = event.target.value || undefined; 
                        updateField("calvingDate", value); 
                        if (value) updateField("daysPregnant", calculateDaysPregnant(value)) 
                      }} 
                    />
                  </Field>
                  <Field label={formData.calvingDate ? "Jours de gestation (calcul auto)" : "Jours de gestation"}>
                    <Input 
                      type="number" 
                      min={0} max={285} 
                      value={formData.daysPregnant ?? ""} 
                      onChange={(event) => updateField("daysPregnant", event.target.value ? Number(event.target.value) : undefined)} 
                      className={formData.calvingDate ? "bg-slate-50" : ""}
                      readOnly={!!formData.calvingDate} // تم التعديل: يسمح بالكتابة اليدوية إذا لم يكن هناك تاريخ
                    />
                  </Field>
                </>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="sticky bottom-0 border-t bg-white px-5 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Annuler</Button>
          {step > 0 && <Button variant="outline" onClick={previous}>Précédent</Button>}
          {step < 3 ? <Button onClick={next}>Suivant</Button> : <Button onClick={save}>{cow ? "Modifier" : "Ajouter"}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="mb-1 block text-sm font-medium text-slate-700">{label}</label>{children}</div>
}
