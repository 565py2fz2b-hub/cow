// ==========================================
// معايير تغذية الأبقار المولودة حديثاً (Veaux)
// CALF NUTRITION STANDARDS
// الطاقة/البروتين/الاستهلاك: جداول INRA 2007 للعجول والعجلات (استيفاء)
// المعادن: نموذج عاملي موحّد (NRC 2001 / NASEM 2021 / AFRC 1991)
// ==========================================

// ==========================================
// نموذج معادن العجول الموحّد المصحح (عاملّي)
// CALF MINERAL MODEL — absorbed requirement / absorption coefficient
// ==========================================
// الاحتياج الغذائي (g/day) = (ممتص صيانة + ممتص نمو) / معامل الامتصاص AC.
// هذا النموذج موحّد لمفتاحي INRA2018 وNRC2001 معًا (توافق البيانات المحفوظة):
// الطاقة والبروتين وحدهما يختلفان بين المفتاحين، أما المعادن فمصححة بنموذج
// واحد لأن الثوابت القديمة كانت مختلطة الوحدات (صيانة Ca ‏0.005×BW^0.75
// ونمو 0.03×ADG مقابل 20 غ/يوم في السرسوب = انقطاع ~193× بعد اليوم الثالث).
// لا حالة سرسوب خاصة: نفس المعادلة في كل الأعمار، فلا انقطاع.
//
// المصادر:
// - Ca صيانة ممتصة 0.0154×BW: NRC 2001 لغير الحلوب، ويطابق جدول INRA
//   للعجلات (Ca abs صيانة ≈ 0.015×BW). نمو ممتص
//   14.402×EBW^-0.139×EBG ‏(EBW=0.9×BW، EBG=0.9×ADG): J Dairy Sci 2019
//   لعجول ما قبل الفطام. AC=0.70.
// - P صيانة ممتصة 1.0×DMI + 0.0006×BW: NASEM 2021. نمو ممتص
//   (1.2 + 4.635×MW^0.22×BW^-0.22)×ADG ‏(MW=680): AFRC 1991 عبر NRC 2001.
//   AC=0.72.
// - Mg صيانة ممتصة 0.0007×BW + 0.3×DMI: NASEM 2021. نمو ممتص
//   0.603×EBW^-0.036×EBG: J Dairy Sci 2019. AC=0.30.
// - DMI من calculateCalfIntakeCapacity (سعة جداول INRA 2007 بالاستيفاء).

export const CALF_MINERAL_MODEL = {
  CALCIUM: {
    MAINTENANCE_ABSORBED_PER_KG_BW: 0.0154, // g/day per kg BW
    GROWTH_COEFFICIENT: 14.402,
    GROWTH_EBW_EXPONENT: -0.139,
    ABSORPTION_COEFFICIENT: 0.7,
  },
  PHOSPHORUS: {
    MAINTENANCE_ABSORBED_PER_KG_DMI: 1.0, // g/day per kg DMI
    MAINTENANCE_ABSORBED_PER_KG_BW: 0.0006, // g/day per kg BW
    GROWTH_BASE: 1.2,
    GROWTH_COEFFICIENT: 4.635,
    MATURE_WEIGHT_KG: 680,
    GROWTH_WEIGHT_EXPONENT: 0.22,
    ABSORPTION_COEFFICIENT: 0.72,
  },
  MAGNESIUM: {
    MAINTENANCE_ABSORBED_PER_KG_BW: 0.0007, // g/day per kg BW
    MAINTENANCE_ABSORBED_PER_KG_DMI: 0.3, // g/day per kg DMI
    GROWTH_COEFFICIENT: 0.603,
    GROWTH_EBW_EXPONENT: -0.036,
    ABSORPTION_COEFFICIENT: 0.3,
  },
  // تحويل الوزن/الزيادة إلى أساس فارغ (empty body) لمعادلتي Ca وMg
  EMPTY_BODY_WEIGHT_FACTOR: 0.9, // EBW = 0.9 × BW
  EMPTY_BODY_GAIN_FACTOR: 0.9, // EBG = 0.9 × ADG
} as const

// ==========================================
// احتياجات العجول/العجلات — جداول INRA 2007 (استيفاء جدولي)
// CALF/HEIFER REQUIREMENTS — INRA 2007 tables, bilinear interpolation
// ==========================================
// الإصلاح (2026-12-21): النموذج السابق (صيانة 0.07×BW^0.75 + نمو
// 4.6 UFL/كغ ADG) كان يبالغ >2× (عجل 100 كغ/ADG 0.8 ← 5.89 UFL،
// كثافة مطلوبة 2.36 UFL/كغ DM مستحيلة). السبب: 0.07 هي Mcal
// NE_l/kg^0.75 لا UFL (الصحيح 0.041 UFL/kg^0.75)، و4.6 كلفة تغيّر
// وزن بالغة لا نمو عجل صغير (الكلفة الحقيقية ~1.0–2.6 UFL/كغ ADG
// وتزيد مع الوزن). لا يوجد تحويل موثق NRC→UFL، لذا وحّد المفتاحان
// المحفوظان INRA2018/NRC2001 على هذا النموذج (توافق البيانات، كما
// في نموذج المعادن أعلاه).
//
// المصدر: جداول INRA 2007 «Apports alimentaires recommandés» —
// Tableau 3 veaux d'élevage (50–150 كغ، UFL، قيم ما بعد الفطام حيث
// وُجدت) وTableau 2 génisses de race laitière (150–600 كغ، UFV؛
// عند 150 كغ تطابق قيم الجدولين 2.8/3.2/3.7 فيُعامل كاستمرارية
// UFL/UFV كلاسيكية واحدة). نسخة منقولة عن الجداول:
// https://www.fichier-pdf.fr/2015/10/10/besoins-et-valeur-nutritive-2007/besoins-et-valeur-nutritive-2007.pdf
// (الأصل: Alimentation des bovins, ovins et caprins, INRA 2007).
// الصيانة للعرض فقط: طاقة 0.041×BW^0.75 UFL وبروتين 3.25×BW^0.75
// غ PDI (INRA 2007)، والنمو = الإجمالي الجدولي − الصيانة.
// الاستهلاك: سعة الجدول (كغ MS حتى 150 كغ، UEB فوقها) بالاستيفاء
// على الوزن. خارج نطاق الوزن 50–600 يُثبَّت عند الحد؛ ADG خارج
// عقد الجدول يُستقرأ خطيًا بميل أقرب عقدتين (لا ثوابت مخترعة).

export interface CalfTableRow {
  bw: number
  intakeKgMs: number
  // [adg kg/day, UFL/day, PDI g/day]
  points: readonly (readonly [number, number, number])[]
}

export const INRA2007_CALF_TABLE: readonly CalfTableRow[] = [
  { bw: 50, intakeKgMs: 0.9, points: [[0.6, 1.3, 184], [0.8, 1.5, 220], [1.0, 1.7, 258]] },
  { bw: 60, intakeKgMs: 1.2, points: [[0.6, 1.5, 203], [0.8, 1.7, 242], [1.0, 2.0, 283]] },
  { bw: 70, intakeKgMs: 1.5, points: [[0.6, 1.6, 222], [0.8, 1.9, 263], [1.0, 2.3, 306]] },
  { bw: 80, intakeKgMs: 1.7, points: [[0.6, 1.7, 222], [0.8, 2.0, 265], [1.0, 2.5, 328]] },
  { bw: 90, intakeKgMs: 2.0, points: [[0.6, 1.8, 232], [0.8, 2.2, 275], [1.0, 2.5, 316]] },
  { bw: 100, intakeKgMs: 2.3, points: [[0.6, 2.0, 242], [0.8, 2.3, 285], [1.0, 2.7, 326]] },
  { bw: 125, intakeKgMs: 3.0, points: [[0.6, 2.4, 266], [0.8, 2.8, 308], [1.0, 3.2, 351]] },
  { bw: 150, intakeKgMs: 3.6, points: [[0.6, 2.8, 286], [0.8, 3.2, 329], [1.0, 3.7, 372]] },
  { bw: 200, intakeKgMs: 4.7, points: [[0.4, 3.0, 282], [0.6, 3.4, 330], [0.8, 3.8, 373], [1.0, 4.3, 412]] },
  { bw: 250, intakeKgMs: 5.7, points: [[0.4, 3.5, 319], [0.6, 3.9, 367], [0.8, 4.4, 410], [1.0, 5.0, 448]] },
  { bw: 300, intakeKgMs: 6.6, points: [[0.2, 3.5, 299], [0.4, 3.9, 355], [0.6, 4.4, 404], [0.8, 5.0, 446], [1.0, 5.6, 483]] },
  { bw: 350, intakeKgMs: 7.6, points: [[0.2, 3.9, 333], [0.4, 4.4, 391], [0.6, 4.9, 441], [0.8, 5.5, 482], [1.0, 6.2, 516]] },
  { bw: 400, intakeKgMs: 8.6, points: [[0.2, 4.3, 367], [0.4, 4.8, 428], [0.6, 5.4, 479], [0.8, 6.1, 518], [1.0, 6.9, 552]] },
  { bw: 450, intakeKgMs: 9.5, points: [[0.2, 4.7, 401], [0.4, 5.2, 465], [0.6, 5.9, 515], [0.8, 6.7, 550], [1.0, 7.5, 600]] },
  { bw: 500, intakeKgMs: 10.5, points: [[0.2, 5.1, 436], [0.4, 5.7, 505], [0.6, 6.4, 553], [0.8, 7.2, 583], [1.0, 8.2, 664]] },
  { bw: 550, intakeKgMs: 11.4, points: [[0.2, 5.5, 478], [0.4, 6.1, 552], [0.6, 6.9, 598], [0.8, 7.9, 632], [1.0, 9.0, 720]] },
  { bw: 600, intakeKgMs: 12.3, points: [[0.2, 5.8, 530], [0.4, 6.5, 612], [0.6, 7.5, 648], [0.8, 8.6, 687], [1.0, 9.9, 792]] },
]

export const CALF_MAINTENANCE = {
  ENERGY_UFL_PER_KG075: 0.041, // INRA 2007: 0.041×BW^0.75 UFL/jour
  PROTEIN_PDI_G_PER_KG075: 3.25, // INRA 2007: 3.25×BW^0.75 g PDI/jour
} as const

const CALF_BREED_FACTORS = {
  "Holstein": 1.0,
  "Jersey": 0.7,
  "Montbéliarde": 0.85,
  "Normande": 0.8,
  "Simmental": 0.9,
  "Fleckvieh": 0.9,
  "Brune": 0.85,
  "Prim'Holstein": 1.0,
  "Tarentaise": 0.95,
}

// المفتاحان محفوظان لتوافق البيانات المخزنة؛ الحساب موحّد على
// جداول INRA 2007 أعلاه (لا تحويل NRC→UFL موثق).
export const CALF_STANDARDS = {
  INRA2018: { BREED_FACTORS: CALF_BREED_FACTORS },
  NRC2001: { BREED_FACTORS: CALF_BREED_FACTORS },
}

// ==========================================
// إعدادات افتراضية للعجول
// DEFAULT CALF SETTINGS
// ==========================================

export const DEFAULT_CALF_SETTINGS = {
  // Default target daily gain by age period (kg/day)
  TARGET_ADG_BY_AGE: [
    { maxAgeDays: 30, target: 0.8,   label: "0-30 ج Days / 0-30 jours" },
    { maxAgeDays: 60, target: 0.7,   label: "31-60 يوم / 31-60 jours" },
    { maxAgeDays: 90, target: 0.6,   label: "61-90 يوم / 61-90 jours" },
    { maxAgeDays: 120, target: 0.5,  label: "91-120 يوم / 91-120 jours" },
    { maxAgeDays: 180, target: 0.4,  label: "121-180 يوم / 121-180 jours" },
    { maxAgeDays: 365, target: 0.3,  label: "181-365 يوم / 181-365 jours" },
  ] as const,

  // Default target weights by breed (kg at 365 days)
  TARGET_WEIGHT_365D: {
    "Holstein": 300,
    "Jersey": 220,
    "Montbéliarde": 280,
    "Normande": 270,
    "Simmental": 320,
    "Fleckvieh": 320,
    "Brune": 280,
    "Prim'Holstein": 300,
    "Tarentaise": 290,
  },

  // Health status labels (FR/EN)
  HEALTH_STATUS_LABELS: {
    healthy: "Sain / Healthy",
    sick: "Malade / Sick",
    quarantine: "Quarantaine / Quarantine",
    critical: "Critique / Critical",
  } as const,

  // Sex labels
  SEX_LABELS: {
    male: "Mâle / Male",
    female: "Femelle / Female",
  } as const,
}
