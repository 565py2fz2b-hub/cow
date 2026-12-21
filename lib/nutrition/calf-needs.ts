import type { Calf } from "@/types"

import {
  CALF_MAINTENANCE,
  CALF_MINERAL_MODEL,
  CALF_STANDARDS,
  DEFAULT_CALF_SETTINGS,
  INRA2007_CALF_TABLE,
  type CalfTableRow,
} from "@/data/nutrition"

import { getSafeNonNegativeNumber } from "./numeric"

// ==========================================
// الزيادة اليومية المستهدفة حسب العمر
// ==========================================

export function getTargetDailyGainByAge(
  ageInDays: number
): number {
  const safeAge =
    getSafeNonNegativeNumber(
      ageInDays
    )

  for (
    const setting of
    DEFAULT_CALF_SETTINGS
      .TARGET_ADG_BY_AGE
  ) {
    if (
      safeAge <=
      setting.maxAgeDays
    ) {
      return getSafeNonNegativeNumber(
        setting.target
      )
    }
  }

  return 0.3
}

// ==========================================
// الوزن المستهدف حسب السلالة
// ==========================================

export function getTargetWeightByBreed(
  breed: string
): number {
  const targetWeights =
    DEFAULT_CALF_SETTINGS
      .TARGET_WEIGHT_365D

  const selectedTarget =
    targetWeights[
      breed as keyof typeof targetWeights
    ]

  if (
    typeof selectedTarget ===
      "number" &&
    Number.isFinite(
      selectedTarget
    ) &&
    selectedTarget > 0
  ) {
    return selectedTarget
  }

  const breedFactors =
    CALF_STANDARDS
      .INRA2018
      .BREED_FACTORS as Record<
        string,
        number
      >

  const breedFactor =
    getSafeNonNegativeNumber(
      breedFactors[
        breed
      ],
      1
    )

  const holsteinTarget =
    getSafeNonNegativeNumber(
      targetWeights.Holstein
    )

  return (
    holsteinTarget *
    Math.max(
      breedFactor,
      0.1
    )
  )
}

// ==========================================
// احتياجات طاقة وبروتين العجل — جداول INRA 2007
// استيفاء ثنائي (وزن × ADG) من INRA2007_CALF_TABLE؛ الصيانة
// 0.041×BW^0.75 UFL و3.25×BW^0.75 غ PDI للعرض، والنمو = الباقي
// حتى يطابق الإجمالي الجدول دائمًا. المفتاحان المحفوظان
// INRA2018/NRC2001 موحّدان على هذا النموذج (انظر calf-standards).
// ==========================================

function interpolateRow(
  row: CalfTableRow,
  adg: number
): { ufl: number; pdi: number } {
  const pts = row.points
  // استقراء خطي بميل أقرب عقدتين خارج نطاق ADG الجدولي
  let lo = pts[0]
  let hi = pts[1]
  if (adg >= pts[pts.length - 1][0]) {
    lo = pts[pts.length - 2]
    hi = pts[pts.length - 1]
  } else {
    for (let i = 0; i < pts.length - 1; i++) {
      if (adg >= pts[i][0] && adg <= pts[i + 1][0]) {
        lo = pts[i]
        hi = pts[i + 1]
        break
      }
    }
  }
  const t = (adg - lo[0]) / (hi[0] - lo[0])
  return {
    ufl: lo[1] + t * (hi[1] - lo[1]),
    pdi: lo[2] + t * (hi[2] - lo[2]),
  }
}

function calfTableTotals(
  bw: number,
  adg: number
): { ufl: number; pdi: number; intakeKgMs: number } {
  const table = INRA2007_CALF_TABLE
  const clampedBw = Math.min(
    Math.max(bw, table[0].bw),
    table[table.length - 1].bw
  )
  let lo = table[0]
  let hi = table[table.length - 1]
  for (let i = 0; i < table.length - 1; i++) {
    if (clampedBw >= table[i].bw && clampedBw <= table[i + 1].bw) {
      lo = table[i]
      hi = table[i + 1]
      break
    }
  }
  const t =
    hi.bw === lo.bw ? 0 : (clampedBw - lo.bw) / (hi.bw - lo.bw)
  const a = interpolateRow(lo, adg)
  const b = interpolateRow(hi, adg)
  return {
    ufl: a.ufl + t * (b.ufl - a.ufl),
    pdi: a.pdi + t * (b.pdi - a.pdi),
    intakeKgMs:
      lo.intakeKgMs + t * (hi.intakeKgMs - lo.intakeKgMs),
  }
}

export function calculateCalfEnergyNeeds(
  calf: Calf
): {
  maintenance: number
  growth: number
  total: number
} {
  const currentWeight =
    getSafeNonNegativeNumber(
      calf.currentWeight
    )

  if (currentWeight <= 0) {
    return {
      maintenance: 0,
      growth: 0,
      total: 0,
    }
  }

  const maintenance =
    CALF_MAINTENANCE.ENERGY_UFL_PER_KG075 *
    Math.pow(
      currentWeight,
      0.75
    )

  const tableTotal = calfTableTotals(
    currentWeight,
    getSafeNonNegativeNumber(
      calf.targetDailyGain
    )
  ).ufl

  const total = Math.max(
    tableTotal,
    maintenance
  )

  return {
    maintenance,
    growth: total - maintenance,
    total,
  }
}

export function calculateCalfProteinNeeds(
  calf: Calf
): {
  maintenance: number
  growth: number
  total: number
} {
  const currentWeight =
    getSafeNonNegativeNumber(
      calf.currentWeight
    )

  if (currentWeight <= 0) {
    return {
      maintenance: 0,
      growth: 0,
      total: 0,
    }
  }

  const maintenance =
    CALF_MAINTENANCE.PROTEIN_PDI_G_PER_KG075 *
    Math.pow(
      currentWeight,
      0.75
    )

  const tableTotal = calfTableTotals(
    currentWeight,
    getSafeNonNegativeNumber(
      calf.targetDailyGain
    )
  ).pdi

  const total = Math.max(
    tableTotal,
    maintenance
  )

  return {
    maintenance,
    growth: total - maintenance,
    total,
  }
}

// ==========================================
// احتياجات معادن العجل — نموذج عاملي مصحح
// الاحتياج الغذائي (g/day) =
//   (احتياج ممتص للصيانة + احتياج ممتص للنمو) / معامل الامتصاص AC
// النموذج موحّد لمفتاحي INRA2018/NRC2001 (انظر CALF_MINERAL_MODEL
// في data/nutrition/calf-standards.ts للمصادر: NRC 2001، NASEM 2021،
// AFRC 1991، J Dairy Sci 2019). لا حالة سرسوب خاصة، فلا انقطاع
// بين عمر 3 و4 أيام. maintenance/growth المرجعان هنا على الأساس
// الغذائي نفسه (بعد القسمة على AC) حتى يبقى مجموعهما = total.
// ==========================================

export function calculateCalfMineralNeeds(
  calf: Calf
): {
  maintenance: {
    calcium: number
    phosphorus: number
    magnesium: number
  }

  growth: {
    calcium: number
    phosphorus: number
    magnesium: number
  }

  total: {
    calcium: number
    phosphorus: number
    magnesium: number
  }
} {
  const currentWeight =
    getSafeNonNegativeNumber(
      calf.currentWeight
    )

  if (currentWeight <= 0) {
    const zero = { calcium: 0, phosphorus: 0, magnesium: 0 }
    return { maintenance: zero, growth: zero, total: zero }
  }

  const targetDailyGain =
    getSafeNonNegativeNumber(
      calf.targetDailyGain
    )

  // DMI (kg DM/day) من سعة جداول INRA 2007 بالاستيفاء على الوزن
  const dryMatterIntake =
    calculateCalfIntakeCapacity(calf)

  const model = CALF_MINERAL_MODEL

  const emptyBodyWeight =
    model.EMPTY_BODY_WEIGHT_FACTOR *
    currentWeight

  const emptyBodyGain =
    model.EMPTY_BODY_GAIN_FACTOR *
    targetDailyGain

  // --- الكالسيوم ---
  // صيانة ممتصة 0.0154×BW؛ نمو ممتص 14.402×EBW^-0.139×EBG؛ AC=0.70
  const calciumMaintenance =
    (model.CALCIUM
      .MAINTENANCE_ABSORBED_PER_KG_BW *
      currentWeight) /
    model.CALCIUM.ABSORPTION_COEFFICIENT

  const calciumGrowth =
    (model.CALCIUM.GROWTH_COEFFICIENT *
      Math.pow(
        emptyBodyWeight,
        model.CALCIUM.GROWTH_EBW_EXPONENT
      ) *
      emptyBodyGain) /
    model.CALCIUM.ABSORPTION_COEFFICIENT

  // --- الفوسفور ---
  // صيانة ممتصة 1.0×DMI + 0.0006×BW؛
  // نمو ممتص (1.2 + 4.635×MW^0.22×BW^-0.22)×ADG ‏(MW=680)؛ AC=0.72
  const phosphorusMaintenance =
    (model.PHOSPHORUS
      .MAINTENANCE_ABSORBED_PER_KG_DMI *
      dryMatterIntake +
      model.PHOSPHORUS
        .MAINTENANCE_ABSORBED_PER_KG_BW *
        currentWeight) /
    model.PHOSPHORUS.ABSORPTION_COEFFICIENT

  const phosphorusGrowth =
    ((model.PHOSPHORUS.GROWTH_BASE +
      model.PHOSPHORUS.GROWTH_COEFFICIENT *
        Math.pow(
          model.PHOSPHORUS.MATURE_WEIGHT_KG,
          model.PHOSPHORUS
            .GROWTH_WEIGHT_EXPONENT
        ) *
        Math.pow(
          currentWeight,
          -model.PHOSPHORUS
            .GROWTH_WEIGHT_EXPONENT
        )) *
      targetDailyGain) /
    model.PHOSPHORUS.ABSORPTION_COEFFICIENT

  // --- المغنيسيوم ---
  // صيانة ممتصة 0.0007×BW + 0.3×DMI؛
  // نمو ممتص 0.603×EBW^-0.036×EBG؛ AC=0.30
  const magnesiumMaintenance =
    (model.MAGNESIUM
      .MAINTENANCE_ABSORBED_PER_KG_BW *
      currentWeight +
      model.MAGNESIUM
        .MAINTENANCE_ABSORBED_PER_KG_DMI *
        dryMatterIntake) /
    model.MAGNESIUM.ABSORPTION_COEFFICIENT

  const magnesiumGrowth =
    (model.MAGNESIUM.GROWTH_COEFFICIENT *
      Math.pow(
        emptyBodyWeight,
        model.MAGNESIUM.GROWTH_EBW_EXPONENT
      ) *
      emptyBodyGain) /
    model.MAGNESIUM.ABSORPTION_COEFFICIENT

  return {
    maintenance: {
      calcium: calciumMaintenance,
      phosphorus: phosphorusMaintenance,
      magnesium: magnesiumMaintenance,
    },

    growth: {
      calcium: calciumGrowth,
      phosphorus: phosphorusGrowth,
      magnesium: magnesiumGrowth,
    },

    total: {
      calcium:
        calciumMaintenance +
        calciumGrowth,

      phosphorus:
        phosphorusMaintenance +
        phosphorusGrowth,

      magnesium:
        magnesiumMaintenance +
        magnesiumGrowth,
    },
  }
}

// ==========================================
// سعة استهلاك العجل
// ==========================================

export function calculateCalfIntakeCapacity(
  calf: Calf
): number {
  const currentWeight =
    getSafeNonNegativeNumber(
      calf.currentWeight
    )

  if (currentWeight <= 0) {
    return 0
  }

  // سعة استهلاك جداول INRA 2007 (كغ MS حتى 150 كغ، UEB فوقها)
  // بالاستيفاء على الوزن — بدل نسبة ثابتة من الوزن كانت تبالغ
  // عند 50 كغ (1.25 مقابل 0.9) وعند 300 كغ (7.5 مقابل 6.6).
  const intake = calfTableTotals(
    currentWeight,
    getSafeNonNegativeNumber(
      calf.targetDailyGain
    )
  ).intakeKgMs

  if (
    !Number.isFinite(
      intake
    )
  ) {
    return 0
  }

  return Math.max(
    intake,
    0.1
  )
}
