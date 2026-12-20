// ==========================================
// معايير تغذية الأبقار المولودة حديثاً (Veaux)
// CALF NUTRITION STANDARDS
// Conservative estimates for newborn calves (0-12 months)
// Sources: INRA classical heifer formulas (adapted, approximate), NRC 2001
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
// - DMI من calculateCalfIntakeCapacity (DM_FACTOR حسب المفتاح المختار).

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

export const CALF_STANDARDS = {
  INRA2018: {
    // Energy maintenance: UFL/jour = BASE_FACTOR × BW^0.75
    // Conservative estimate adapted from classical INRA heifer formulas
    ENERGY: {
      MAINTENANCE_BASE: 0.07,      // UFL per kg^0.75 (conservative - calves have lower metabolic rate per unit weight than adults)
      GROWTH_FACTOR: 4.6,          // UFL per kg of ADG (classical INRA heifer value)
    },
    // Protein: PDI g/jour = FACTOR × BW^0.75
    PROTEIN: {
      MAINTENANCE_FACTOR: 2.9,     // g PDI per kg^0.75 (NRC-based, conservative)
      GROWTH_FACTOR: 270,          // g PDI per kg of ADG (classical INRA heifer value)
    },
    // المعادن: نموذج موحّد مصحح — انظر CALF_MINERAL_MODEL أعلاه
    // Estimated Dry Matter Intake: kg MS/jour
    // Calves consume ~2.5-3.5% of body weight as DM
    INTAKE: {
      DM_FACTOR: 0.025,            // Fraction of body weight consumed as DM (conservative)
    },
    // Breed multipliers for growth potential
    BREED_FACTORS: {
      "Holstein": 1.0,
      "Jersey": 0.7,
      "Montbéliarde": 0.85,
      "Normande": 0.8,
      "Simmental": 0.9,
      "Fleckvieh": 0.9,
      "Brune": 0.85,
      "Prim'Holstein": 1.0,
      "Tarentaise": 0.95,
    },
  },
  NRC2001: {
    // Based on NRC 2001 - Nutrient Requirements of Dairy Cattle (2001)
    // More widely referenced standard for calf nutrition
    ENERGY: {
      MAINTENANCE_BASE: 0.081,     // UFL per kg^0.75 (0.34 MJ ME/kg^0.75 → UFL conversion)
      GROWTH_FACTOR: 5.62,         // UFL per kg of ADG (23.5 MJ ME/kg gain → UFL conversion)
    },
    PROTEIN: {
      MAINTENANCE_FACTOR: 2.9,     // g PDI per kg^0.75
      GROWTH_FACTOR: 230,          // g PDI per kg of ADG (NRC 2001 value)
    },
    // المعادن: نموذج موحّد مصحح — انظر CALF_MINERAL_MODEL أعلاه
    INTAKE: {
      DM_FACTOR: 0.030,            // Fraction of body weight consumed as DM (slightly higher than INRA)
    },
    BREED_FACTORS: {
      "Holstein": 1.0,
      "Jersey": 0.7,
      "Montbéliarde": 0.85,
      "Normande": 0.8,
      "Simmental": 0.9,
      "Fleckvieh": 0.9,
      "Brune": 0.85,
      "Prim'Holstein": 1.0,
      "Tarentaise": 0.95,
    },
  },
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
