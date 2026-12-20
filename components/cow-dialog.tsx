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
import { DEFAULT_GESTATION_DAYS } from "@/lib/nutrition/dates"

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

const STEP_TITLES = [
  "Identification",
  "État corporel",
  "Production",
  "Reproduction",
] as const

const ANIMAL_CATEGORIES: Array<{
  value: AnimalCategory
  label: string
}> = [
  {
    value: "lactatingCow",
    label: "بقرة حلوب / Vache laitière",
  },
  {
    value: "dryCow",
    label: "بقرة جافة / Vache tarie",
  },
  {
    value: "heifer",
    label: "عجلة / Génisse",
  },
]

const GESTATION_LENGTH_DAYS = DEFAULT_GESTATION_DAYS
const DAY_MS = 86_400_000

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
  animalCategory: "lactatingCow",
  isHeifer: false,
  healthStatus: "healthy",
  housingSystem: undefined,
  calvingBodyConditionScore: undefined,
  potential305MilkKg: undefined,
  dailyWeightChangeKg: undefined,
  minTemperatureC: undefined,
}

function startOfLocalDay(date = new Date()) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  )
}

function parseDateInput(value?: string) {
  if (!value) return null

  const parsed = new Date(`${value}T00:00:00`)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function formatDateInput(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function calculateDaysInMilk(
  lastCalvingDate: string,
  now = new Date()
) {
  const calving = parseDateInput(lastCalvingDate)
  if (!calving) return 0

  return Math.max(
    0,
    Math.floor(
      (startOfLocalDay(now).getTime() - calving.getTime()) /
        DAY_MS
    )
  )
}

function calculateDaysPregnant(
  expectedCalvingDate: string,
  now = new Date()
) {
  const expectedCalving = parseDateInput(expectedCalvingDate)
  if (!expectedCalving) return undefined

  const daysUntilCalving = Math.ceil(
    (expectedCalving.getTime() - startOfLocalDay(now).getTime()) /
      DAY_MS
  )

  return Math.max(
    0,
    Math.min(
      GESTATION_LENGTH_DAYS,
      GESTATION_LENGTH_DAYS - daysUntilCalving
    )
  )
}

function calculateExpectedCalvingDate(
  daysPregnant: number,
  now = new Date()
) {
  const safeDays = Math.max(
    0,
    Math.min(GESTATION_LENGTH_DAYS, daysPregnant)
  )

  const expected = startOfLocalDay(now)
  expected.setDate(
    expected.getDate() +
      (GESTATION_LENGTH_DAYS - safeDays)
  )

  return formatDateInput(expected)
}

export function CowDialog({
  open,
  onOpenChange,
  cow,
  onSave,
}: CowDialogProps) {
  const [step, setStep] = useState<Step>(0)
  const [animalCategory, setAnimalCategory] =
    useState<AnimalCategory>("lactatingCow")
  const [formData, setFormData] =
    useState<Partial<Cow>>(EMPTY_COW)

  const today = useMemo(
    () => formatDateInput(new Date()),
    []
  )

  useEffect(() => {
    if (!open) return

    setStep(0)

    const initial: Partial<Cow> = cow
      ? { ...cow }
      : { ...EMPTY_COW }

    const initialCategory: AnimalCategory =
      initial.animalCategory ||
      (initial.isHeifer
        ? "heifer"
        : initial.pregnancyStatus === "dry"
          ? "dryCow"
          : "lactatingCow")

    initial.animalCategory = initialCategory
    initial.isHeifer = initialCategory === "heifer"

    if (initial.lastCalvingDate) {
      initial.daysInMilk = calculateDaysInMilk(
        initial.lastCalvingDate
      )
    }

    // مزامنة تاريخ الولادة وأيام الحمل عند فتح سجل موجود.
    // يشمل الأبقار الجافة لأنها تبقى حاملاً رغم أن الحالة المخزنة "dry".
    if (initial.calvingDate) {
      initial.daysPregnant = calculateDaysPregnant(
        initial.calvingDate
      )
    } else if (
      typeof initial.daysPregnant === "number"
    ) {
      initial.calvingDate = calculateExpectedCalvingDate(
        initial.daysPregnant
      )
    }

    setAnimalCategory(initialCategory)
    setFormData(initial)
  }, [open, cow])

  const isGestating =
    animalCategory === "dryCow" ||
    formData.pregnancyStatus === "pregnant"

  const updateField = <K extends keyof Cow>(
    field: K,
    value: Cow[K]
  ) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  const updateCalvingDate = (value: string) => {
    setFormData((previous) => {
      if (!value) {
        return {
          ...previous,
          calvingDate: undefined,
          daysPregnant: undefined,
        }
      }

      return {
        ...previous,
        calvingDate: value,
        daysPregnant: calculateDaysPregnant(value),
      }
    })
  }

  const updateDaysPregnant = (value: string) => {
    setFormData((previous) => {
      if (value === "") {
        return {
          ...previous,
          daysPregnant: undefined,
          calvingDate: undefined,
        }
      }

      const parsed = Number(value)
      if (!Number.isFinite(parsed)) return previous

      const daysPregnant = Math.max(
        0,
        Math.min(GESTATION_LENGTH_DAYS, parsed)
      )

      return {
        ...previous,
        daysPregnant,
        calvingDate: calculateExpectedCalvingDate(
          daysPregnant
        ),
      }
    })
  }

  const fail = (description: string) => {
    toast({
      title: "Erreur",
      description,
      type: "error",
    })
    return false
  }

  const validateStep = (targetStep: Step) => {
    if (targetStep === 0) {
      if (!formData.name?.trim()) {
        return fail("Le nom de la vache est obligatoire")
      }
      if (!formData.earTag?.trim()) {
        return fail("Le numéro de boucle est obligatoire")
      }
      if (!formData.birthDate) {
        return fail("La date de naissance est obligatoire")
      }
      if (formData.birthDate > today) {
        return fail(
          "La date de naissance ne peut pas être dans le futur"
        )
      }
    }

    if (targetStep === 1) {
      if (
        !formData.weight ||
        formData.weight < 250 ||
        formData.weight > 1000
      ) {
        return fail(
          "Le poids doit être compris entre 250 et 1000 kg"
        )
      }

      const bcs = formData.bodyConditionScore ?? 0
      if (bcs < 1 || bcs > 5) {
        return fail(
          "La note d'état corporel doit être entre 1 et 5"
        )
      }
    }

    if (
      targetStep === 2 &&
      animalCategory === "lactatingCow"
    ) {
      if ((formData.lactationNumber ?? 0) < 1) {
        return fail(
          "Le numéro de lactation doit être supérieur ou égal à 1"
        )
      }
      if (
        (formData.daysInMilk ?? 0) < 0 ||
        (formData.daysInMilk ?? 0) > 730
      ) {
        return fail(
          "Les jours en lait doivent être compris entre 0 et 730"
        )
      }
      if (
        (formData.dailyMilkProduction ?? 0) < 0 ||
        (formData.dailyMilkProduction ?? 0) > 100
      ) {
        return fail(
          "La production laitière doit être comprise entre 0 et 100 L/jour"
        )
      }
      if (
        (formData.milkFat ?? 0) < 2 ||
        (formData.milkFat ?? 0) > 8
      ) {
        return fail("Le TB doit être compris entre 2 et 8 %")
      }
      if (
        (formData.milkProtein ?? 0) < 2 ||
        (formData.milkProtein ?? 0) > 6
      ) {
        return fail("Le TP doit être compris entre 2 et 6 %")
      }
    }

    if (targetStep === 3 && isGestating) {
      if (
        !formData.calvingDate &&
        formData.daysPregnant === undefined
      ) {
        return fail(
          "Saisissez la date de vêlage prévue ou les jours de gestation"
        )
      }

      const days = formData.daysPregnant
      if (
        days !== undefined &&
        (days < 0 || days > GESTATION_LENGTH_DAYS)
      ) {
        return fail(
          `Les jours de gestation doivent être compris entre 0 et ${GESTATION_LENGTH_DAYS}`
        )
      }

      if (
        formData.calvingDate &&
        formData.calvingDate < today
      ) {
        return fail(
          "La date de vêlage prévue ne peut pas être dans le passé"
        )
      }
    }

    return true
  }

  const next = () => {
    if (!validateStep(step)) return
    setStep(
      (current) =>
        Math.min(3, current + 1) as Step
    )
  }

  const previous = () => {
    setStep(
      (current) =>
        Math.max(0, current - 1) as Step
    )
  }

  const save = () => {
    for (const checkedStep of [0, 1, 2, 3] as Step[]) {
      if (!validateStep(checkedStep)) {
        setStep(checkedStep)
        return
      }
    }

    const isHeifer = animalCategory === "heifer"
    const isDryCow = animalCategory === "dryCow"

    const daysInMilk = formData.lastCalvingDate
      ? calculateDaysInMilk(formData.lastCalvingDate)
      : formData.daysInMilk ?? 0

    const daysPregnant = isGestating
      ? formData.calvingDate
        ? calculateDaysPregnant(formData.calvingDate)
        : formData.daysPregnant
      : undefined

    const completeCow: Cow = {
      id: cow?.id || generateId(),
      name: formData.name!.trim(),
      earTag: formData.earTag!.trim(),
      breed: formData.breed || "Holstein",
      birthDate: formData.birthDate!,
      weight: formData.weight ?? 600,
      lactationNumber: formData.lactationNumber ?? 1,
      daysInMilk,
      dailyMilkProduction:
        animalCategory === "lactatingCow"
          ? formData.dailyMilkProduction ?? 0
          : 0,
      milkFat: formData.milkFat ?? 4,
      milkProtein: formData.milkProtein ?? 3.2,
      bodyConditionScore:
        formData.bodyConditionScore ?? 3,
      pregnancyStatus: isDryCow
        ? "dry"
        : formData.pregnancyStatus === "dry"
          ? "open"
          : formData.pregnancyStatus ?? "open",
      daysPregnant,
      calvingDate: isGestating
        ? formData.calvingDate
        : undefined,
      lastCalvingDate: formData.lastCalvingDate,
      geneticIndex: formData.geneticIndex,
      notes: formData.notes,
      animalCategory,
      isHeifer,
      targetDailyGain: formData.targetDailyGain,
      groupId: formData.groupId,
      dryPhaseOverride: isDryCow
        ? formData.dryPhaseOverride
        : undefined,
      healthStatus: formData.healthStatus ?? "healthy",
      housingSystem: formData.housingSystem,
      calvingBodyConditionScore:
        formData.calvingBodyConditionScore,
      potential305MilkKg: formData.potential305MilkKg,
      dailyWeightChangeKg: formData.dailyWeightChangeKg,
      minTemperatureC: formData.minTemperatureC,
    }

    onSave(completeCow)

    toast({
      title: cow ? "Vache modifiée" : "Vache ajoutée",
      description: `${completeCow.name} a été ${
        cow ? "mise à jour" : "ajoutée au troupeau"
      }`,
      type: "success",
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto p-0">
        <DialogHeader className="border-b px-5 pb-4 pt-5">
          <DialogTitle>
            {cow ? "Modifier la vache" : "Ajouter une vache"}
          </DialogTitle>

          <div
            className="mt-4 grid grid-cols-4 gap-2"
            aria-label="Progression du formulaire"
          >
            {STEP_TITLES.map((title, index) => (
              <button
                key={title}
                type="button"
                onClick={() =>
                  index <= step && setStep(index as Step)
                }
                className={`min-h-11 rounded-lg px-2 text-xs font-medium transition ${
                  index === step
                    ? "bg-green-600 text-white"
                    : index < step
                      ? "bg-green-100 text-green-800"
                      : "bg-slate-100 text-slate-500"
                }`}
              >
                <span className="block text-base">{index + 1}</span>
                <span className="hidden sm:block">{title}</span>
              </button>
            ))}
          </div>
        </DialogHeader>

        <div className="space-y-5 px-5 py-5">
          <h3 className="text-base font-semibold text-slate-800">
            {STEP_TITLES[step]}
          </h3>

          {step === 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="نوع الحيوان / Catégorie animale *">
                <select
                  value={animalCategory}
                  onChange={(event) => {
                    const category = event.target.value as AnimalCategory
                    setAnimalCategory(category)

                    setFormData((previous) => {
                      if (category === "heifer") {
                        return {
                          ...previous,
                          animalCategory: category,
                          isHeifer: true,
                          pregnancyStatus:
                            previous.pregnancyStatus === "dry"
                              ? "open"
                              : previous.pregnancyStatus,
                          dailyMilkProduction: 0,
                          dryPhaseOverride: undefined,
                        }
                      }

                      if (category === "dryCow") {
                        return {
                          ...previous,
                          animalCategory: category,
                          isHeifer: false,
                          pregnancyStatus: "dry",
                          dailyMilkProduction: 0,
                        }
                      }

                      return {
                        ...previous,
                        animalCategory: category,
                        isHeifer: false,
                        pregnancyStatus:
                          previous.pregnancyStatus === "dry"
                            ? "open"
                            : previous.pregnancyStatus,
                        dryPhaseOverride: undefined,
                      }
                    })
                  }}
                  className="h-10 w-full rounded-md border border-gray-300 px-3"
                >
                  {ANIMAL_CATEGORIES.map((category) => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Nom *">
                <Input
                  value={formData.name ?? ""}
                  onChange={(event) =>
                    updateField("name", event.target.value)
                  }
                  placeholder="Ex: Marguerite"
                />
              </Field>

              <Field label="Numéro de boucle *">
                <Input
                  value={formData.earTag ?? ""}
                  onChange={(event) =>
                    updateField("earTag", event.target.value)
                  }
                  placeholder="Ex: 1042"
                />
              </Field>

              <Field label="Race">
                <select
                  value={formData.breed}
                  onChange={(event) =>
                    updateField("breed", event.target.value)
                  }
                  className="h-10 w-full rounded-md border border-gray-300 px-3"
                >
                  {BREEDS.map((breed) => (
                    <option key={breed}>{breed}</option>
                  ))}
                </select>
              </Field>

              <Field label="Date de naissance *">
                <Input
                  type="date"
                  max={today}
                  value={formData.birthDate ?? ""}
                  onChange={(event) =>
                    updateField("birthDate", event.target.value)
                  }
                />
              </Field>

              <Field label="Index génétique (ISU)">
                <Input
                  type="number"
                  value={formData.geneticIndex ?? ""}
                  onChange={(event) =>
                    updateField(
                      "geneticIndex",
                      event.target.value
                        ? Number(event.target.value)
                        : undefined
                    )
                  }
                  placeholder="Optionnel"
                />
              </Field>

              <Field label="Notes">
                <textarea
                  value={formData.notes ?? ""}
                  onChange={(event) =>
                    updateField("notes", event.target.value)
                  }
                  className="min-h-20 w-full rounded-md border border-gray-300 px-3 py-2"
                  placeholder="Informations complémentaires..."
                />
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Poids vif (kg)">
                <Input
                  type="number"
                  min={250}
                  max={1000}
                  step={5}
                  value={formData.weight ?? ""}
                  onChange={(event) =>
                    updateField("weight", Number(event.target.value))
                  }
                />
              </Field>

              <Field label="Note d'état corporel (1 à 5)">
                <Input
                  type="number"
                  min={1}
                  max={5}
                  step={0.25}
                  value={formData.bodyConditionScore ?? ""}
                  onChange={(event) =>
                    updateField(
                      "bodyConditionScore",
                      Number(event.target.value)
                    )
                  }
                />
              </Field>

              <Field label="الإسكان / النشاط — Logement (A1/A2/A3)">
                <select
                  value={formData.housingSystem ?? "A1"}
                  onChange={(event) =>
                    updateField(
                      "housingSystem",
                      event.target.value as Cow["housingSystem"]
                    )
                  }
                  className="h-10 w-full rounded-md border border-gray-300 px-3"
                >
                  <option value="A1">A1 — حركة قليلة / Peu de déplacements</option>
                  <option value="A2">A2 — حظيرة حرة / Stabulation libre</option>
                  <option value="A3">A3 — رعي / Pâturage</option>
                </select>
              </Field>

              <Field label="Note عند الولادة (اختياري، لتعبئة الاحتياطي)">
                <Input
                  type="number"
                  min={1}
                  max={5}
                  step={0.25}
                  value={formData.calvingBodyConditionScore ?? ""}
                  onChange={(event) =>
                    updateField(
                      "calvingBodyConditionScore",
                      event.target.value
                        ? Number(event.target.value)
                        : undefined
                    )
                  }
                  placeholder="Optionnel"
                />
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {animalCategory === "lactatingCow" ? (
                <>
                  <Field label="Numéro de lactation">
                    <Input
                      type="number"
                      min={1}
                      max={15}
                      value={formData.lactationNumber ?? ""}
                      onChange={(event) =>
                        updateField(
                          "lactationNumber",
                          Number(event.target.value)
                        )
                      }
                    />
                  </Field>

                  <Field label="Dernier vêlage">
                    <Input
                      type="date"
                      max={today}
                      value={formData.lastCalvingDate ?? ""}
                      onChange={(event) => {
                        const value = event.target.value || undefined
                        setFormData((previous) => ({
                          ...previous,
                          lastCalvingDate: value,
                          daysInMilk: value
                            ? calculateDaysInMilk(value)
                            : previous.daysInMilk,
                        }))
                      }}
                    />
                  </Field>

                  <Field
                    label={
                      formData.lastCalvingDate
                        ? "Jours en lait (calcul auto)"
                        : "Jours en lait"
                    }
                  >
                    <Input
                      type="number"
                      min={0}
                      max={730}
                      value={formData.daysInMilk ?? ""}
                      onChange={(event) =>
                        updateField(
                          "daysInMilk",
                          Number(event.target.value)
                        )
                      }
                      className={
                        formData.lastCalvingDate ? "bg-slate-50" : ""
                      }
                      readOnly={Boolean(formData.lastCalvingDate)}
                    />
                  </Field>

                  <Field label="Production (L/jour)">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step={0.1}
                      value={formData.dailyMilkProduction ?? ""}
                      onChange={(event) =>
                        updateField(
                          "dailyMilkProduction",
                          Number(event.target.value)
                        )
                      }
                    />
                  </Field>

                  <Field label="TB (%)">
                    <Input
                      type="number"
                      min={2}
                      max={8}
                      step={0.1}
                      value={formData.milkFat ?? ""}
                      onChange={(event) =>
                        updateField("milkFat", Number(event.target.value))
                      }
                    />
                  </Field>

                  <Field label="TP (%)">
                    <Input
                      type="number"
                      min={2}
                      max={6}
                      step={0.1}
                      value={formData.milkProtein ?? ""}
                      onChange={(event) =>
                        updateField(
                          "milkProtein",
                          Number(event.target.value)
                        )
                      }
                    />
                  </Field>

                  <Field label="الإنتاج الكامن 305 أيام كغ (اختياري)">
                    <Input
                      type="number"
                      min={0}
                      step={100}
                      value={formData.potential305MilkKg ?? ""}
                      onChange={(event) =>
                        updateField(
                          "potential305MilkKg",
                          event.target.value
                            ? Number(event.target.value)
                            : undefined
                        )
                      }
                      placeholder="Potentiel 305 j — optionnel"
                    />
                  </Field>
                  <Field label="تغيّر الوزن ΔBW كغ/يوم (اختياري، سالب = فقدان)">
                    <Input
                      type="number"
                      min={-2}
                      max={2}
                      step={0.1}
                      value={formData.dailyWeightChangeKg ?? ""}
                      onChange={(event) =>
                        updateField(
                          "dailyWeightChangeKg",
                          event.target.value
                            ? Number(event.target.value)
                            : undefined
                        )
                      }
                      placeholder="ΔBW — optionnel"
                    />
                  </Field>
                </>
              ) : animalCategory === "heifer" ? (
                <Field label="Gain quotidien cible (kg/jour)">
                  <Input
                    type="number"
                    min={0.1}
                    max={1.5}
                    step={0.05}
                    value={formData.targetDailyGain ?? 0.6}
                    onChange={(event) =>
                      updateField(
                        "targetDailyGain",
                        Number(event.target.value)
                      )
                    }
                  />
                </Field>
              ) : (
                <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600 md:col-span-2">
                  Aucune production laitière pendant le tarissement.
                </p>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {animalCategory !== "dryCow" && (
                <Field label="Statut de gestation">
                  <select
                    value={formData.pregnancyStatus}
                    onChange={(event) => {
                      const status = event.target.value as Cow["pregnancyStatus"]

                      setFormData((previous) => ({
                        ...previous,
                        pregnancyStatus: status,
                        daysPregnant:
                          status === "pregnant"
                            ? previous.daysPregnant
                            : undefined,
                        calvingDate:
                          status === "pregnant"
                            ? previous.calvingDate
                            : undefined,
                      }))
                    }}
                    className="h-10 w-full rounded-md border border-gray-300 px-3"
                  >
                    <option value="open">Ouverte</option>
                    <option value="pregnant">Gestante</option>
                  </select>
                </Field>
              )}

              {animalCategory === "dryCow" && (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-900 md:col-span-2">
                  البقرة الجافة تبقى ضمن متابعة الحمل، لذلك يُحفظ تاريخ الولادة المتوقع وأيام الحمل مع حالة Tarie.
                </div>
              )}

              {isGestating && (
                <>
                  <Field label="Date de vêlage prévue">
                    <Input
                      type="date"
                      min={today}
                      value={formData.calvingDate ?? ""}
                      onChange={(event) =>
                        updateCalvingDate(event.target.value)
                      }
                    />
                  </Field>

                  <Field label="Jours de gestation">
                    <Input
                      type="number"
                      min={0}
                      max={GESTATION_LENGTH_DAYS}
                      value={formData.daysPregnant ?? ""}
                      onChange={(event) =>
                        updateDaysPregnant(event.target.value)
                      }
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      تغيير أي حقل يحدّث الحقل الآخر تلقائيًا.
                    </p>
                  </Field>
                </>
              )}

              <Field label="الحرارة الصغرى °C (اختياري — لماء الشرب والإجهاد الحراري)">
                <Input
                  type="number"
                  min={-10}
                  max={45}
                  step={1}
                  value={formData.minTemperatureC ?? ""}
                  onChange={(event) =>
                    updateField(
                      "minTemperatureC",
                      event.target.value
                        ? Number(event.target.value)
                        : undefined
                    )
                  }
                  placeholder="Température min — optionnel (défaut 15°C)"
                />
              </Field>
            </div>
          )}
        </div>

        <DialogFooter className="sticky bottom-0 border-t bg-white px-5 py-4">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Annuler
          </Button>

          {step > 0 && (
            <Button variant="outline" onClick={previous}>
              Précédent
            </Button>
          )}

          {step < 3 ? (
            <Button onClick={next}>Suivant</Button>
          ) : (
            <Button onClick={save}>
              {cow ? "Modifier" : "Ajouter"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
    </div>
  )
}
