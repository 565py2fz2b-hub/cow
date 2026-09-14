// ==========================================
// معايير تغذية الأبقار المولودة حديثاً (Veaux)
// CALF NUTRITION STANDARDS
// Conservative estimates for newborn calves (0-12 months)
// Sources: INRA 2018 (adapted from heifer formulas), NRC 2001
// ==========================================

export const CALF_STANDARDS = {
  INRA2018: {
    // Energy maintenance: UFL/jour = BASE_FACTOR × BW^0.75
    // Conservative estimate adapted from INRA 2018 heifer formulas
    ENERGY: {
      MAINTENANCE_BASE: 0.07,      // UFL per kg^0.75 (conservative - calves have lower metabolic rate per unit weight than adults)
      GROWTH_FACTOR: 4.6,          // UFL per kg of ADG (same as heifers in INRA 2018)
    },
    // Protein: PDI g/jour = FACTOR × BW^0.75
    PROTEIN: {
      MAINTENANCE_FACTOR: 2.9,     // g PDI per kg^0.75 (NRC-based, conservative)
      GROWTH_FACTOR: 270,          // g PDI per kg of ADG (same as heifers in INRA 2018)
    },
    // Minerals: g/jour
    MINERALS: {
      CALCIUM: {
        MAINTENANCE: 0.005,        // g per kg^0.75
        GROWTH: 0.030,             // g per kg of ADG
        COLOSTRUM_DAYS: 20,        // g/day for first 3 days (colostrum period)
      },
      PHOSPHORUS: {
        MAINTENANCE: 0.003,        // g per kg^0.75
        GROWTH: 0.018,             // g per kg of ADG
      },
      MAGNESIUM: {
        BASE: 0.02,                 // g/day base
        GROWTH: 0.002,             // g per kg of ADG
      },
    },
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
    MINERALS: {
      CALCIUM: {
        MAINTENANCE: 0.005,        // g per kg^0.75
        GROWTH: 0.025,             // g per kg of ADG
        COLOSTRUM_DAYS: 20,        // g/day for first 3 days
      },
      PHOSPHORUS: {
        MAINTENANCE: 0.003,        // g per kg^0.75
        GROWTH: 0.018,             // g per kg of ADG
      },
      MAGNESIUM: {
        BASE: 0.02,                 // g/day base
        GROWTH: 0.002,             // g per kg of ADG
      },
    },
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
