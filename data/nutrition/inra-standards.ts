// ==========================================
// معايير INRA 2018 لتغذية الأبقار الحلوب
// INRA 2018 Standards for Dairy Cattle Nutrition
// ==========================================

export const INRA_STANDARDS = {
  // ==========================================
  // احتياجات الطاقة (UFL/يوم)
  // ENERGY REQUIREMENTS (UFL/day)
  // ==========================================
  
  ENERGY_MAINTENANCE: {
    // احتياجات الذات (الحفاظ على الحياة)
    // Formula: UFL_maintenance = 1.4 + (0.006 × الوزن بالكغ)
    // Source: INRA 2018, Tables d'alimentation des bovins
    BASE: 1.4,
    WEIGHT_FACTOR: 0.006,
  },
  
  ENERGY_PRODUCTION: {
    // احتياجات الإنتاج (للحليب)
    // Formula: UFL_production = 0.44 × Milk Production (kg)
    // Correction for fat: +0.15 UFL per 1% fat above 4%
    // Source: INRA 2018
    PER_KG_MILK: 0.44,
    FAT_CORRECTION: 0.15, // تصحيح لكل 1% دهن فوق 4%
  },
  
  ENERGY_PREGNANCY: {
    // احتياجات الحمل (الشهرين الأخيرين)
    // Pregnancy needs (last 2 months)
    // Formula: +1.7 UFL/day for days > 190 of pregnancy
    // Source: INRA 2018
    LAST_2_MONTHS: 1.7,
  },
  
  ENERGY_GROWTH: {
    // احتياجات النمو (للعجلات والبكاكير)
    // Growth needs for heifers
    // Formula: UFL_growth = 4.6 × (Expected Daily Gain in kg)
    // Source: INRA 2018
    PER_KG_GAIN: 4.6, // UFL لكل كغ زيادة وزن يومية
    TARGET_DAILY_GAIN: {
      // الزيادة اليومية المستهدفة حسب العمر
      "0-6": 0.8,   // 0-6 أشهر: 800 غرام/يوم
      "6-12": 0.7,  // 6-12 شهر: 700 غرام/يوم
      "12-24": 0.6, // 12-24 شهر: 600 غرام/يوم
    },
  },
  
  // ==========================================
  // احتياجات البروتين (PDI غرام/يوم)
  // PROTEIN REQUIREMENTS (PDI g/day)
  // ==========================================
  
  PROTEIN_MAINTENANCE: {
    // احتياجات الذات
    // Formula: PDI_maintenance = 3.25 × (Body Weight)^0.75
    // Source: INRA 2018 - Metabolic weight calculation
    FACTOR: 3.25,
    EXPONENT: 0.75, // الوزن الأيضي
  },
  
  PROTEIN_PRODUCTION: {
    // احتياجات الإنتاج
    // Formula: PDI_production = 48 g/kg milk
    // Source: INRA 2018
    PER_KG_MILK: 48,
  },
  
  PROTEIN_PREGNANCY: {
    // احتياجات الحمل (الشهرين الأخيرين)
    // Formula: +150 g PDI/day for last 2 months
    // Source: INRA 2018
    LAST_2_MONTHS: 150,
  },
  
  PROTEIN_GROWTH: {
    // احتياجات النمو
    // Formula: PDI_growth = 270 g/kg daily gain
    // Source: INRA 2018
    PER_KG_GAIN: 270, // غرام PDI لكل كغ زيادة وزن
  },
  
  // ==========================================
  // الألياف (% من المادة الجافة)
  // FIBER (% of Dry Matter)
  // ==========================================
  
  FIBER: {
    // NDF = Neutral Detergent Fiber (ألياف محايدة المنظف)
    // ضرورية للاجترار وصحة الكرش
    NDF_MIN: 32, // الحد الأدنى لصحة الكرش
    NDF_MAX: 45, // الحد الأقصى لعدم تقييد الاستهلاك
    
    // ADF = Acid Detergent Fiber (ألياف حامضية المنظف)
    ADF_MIN: 19,
    ADF_MAX: 25,
    
    // نسبة الأعلاف الخشنة (Fourrages)
    FORAGE_MIN: 50, // الحد الأدنى 50% لتجنب الحماض
    FORAGE_OPTIMAL: 60, // الأمثل 60%
  },
  
  // ==========================================
  // المعادن (غرام/يوم)
  // MINERALS (g/day)
  // ==========================================
  
  MINERALS: {
    CALCIUM: {
      // Formula: Ca = (0.04 × Weight) + (2.5 × Milk Production)
      // Source: NRC 2001 & INRA 2018
      MAINTENANCE: 0.04, // غرام/كغ وزن
      PRODUCTION: 2.5,   // غرام/كغ حليب
      GROWTH: 0.08,      // غرام/كغ وزن للعجلات
    },
    PHOSPHORUS: {
      // Formula: P = (0.03 × Weight) + (1.5 × Milk Production)
      MAINTENANCE: 0.03,
      PRODUCTION: 1.5,
      GROWTH: 0.06,
    },
    MAGNESIUM: {
      // Formula: Mg = 20 + (0.4 × Milk Production)
      MIN: 20,
      PRODUCTION: 0.4,
      GROWTH: 0.02, // غرام/كغ وزن
    },
    
    // النسب المثلى بين المعادن
    RATIOS: {
      CA_TO_P_MIN: 1.5,  // الحد الأدنى لنسبة Ca:P
      CA_TO_P_MAX: 2.5,  // الحد الأقصى لنسبة Ca:P
      CA_TO_P_OPTIMAL: 2.0, // النسبة المثلى
    },
  },
  
  // ==========================================
  // سعة الاستهلاك (كغ مادة جافة/يوم)
  // INTAKE CAPACITY (kg DM/day)
  // ==========================================
  
  INTAKE_CAPACITY: {
    // معادلة مبسطة لتقدير سعة الاستهلاك من المادة الجافة، مبنية على وزن الجسم
    // + تعديل حسب إنتاج الحليب وحالة الجسم ومرحلة الحلابة المبكرة
    // DMI (kg MS/j) ≈ (3% × الوزن) + (0.2 × الحليب) + تصحيح NEC − عقوبة بداية الحلابة
    // القيم مبنية على نطاقات عملية شائعة لأبقار الحليب (عادة 14-28 كغ MS/يوم)
    BODY_WEIGHT_FACTOR: 0.03,  // 3% من وزن الجسم كأساس
    MILK_FACTOR: 0.2,          // كغ MS إضافية لكل لتر حليب
    BCS_FACTOR: 0.3,           // معامل حالة الجسم
    DIM_PENALTY: 0.003,        // عقوبة الأيام الأولى من الحلابة
    MIN_DMI: 8,                // الحد الأدنى الواقعي (كغ MS/يوم)
    MAX_DMI: 28,               // الحد الأقصى الواقعي (كغ MS/يوم)

    // للعجلات (حسب الوزن)
    HEIFER_FACTOR: 0.025, // 2.5% من وزن الجسم
  },
  
  // ==========================================
  // حالة الجسم (Body Condition Score)
  // ==========================================
  
  BODY_CONDITION: {
    // مقياس من 0 إلى 5
    OPTIMAL_CALVING: 3.5,      // عند الولادة
    OPTIMAL_MID_LACTATION: 2.75, // منتصف الحلابة
    MIN_ACCEPTABLE: 2.0,        // الحد الأدنى المقبول
    MAX_ACCEPTABLE: 4.0,        // الحد الأقصى المقبول
    CRITICAL_LOW: 1.5,          // حرج منخفض
    CRITICAL_HIGH: 4.5,         // حرج مرتفع
  },
  
  // ==========================================
  // مراحل الحلابة (Lactation Stages)
  // ==========================================
  
  LACTATION_STAGES: {
    EARLY: { min: 0, max: 100, name: "بداية الحلابة / Début lactation" },
    PEAK: { min: 30, max: 90, name: "ذروة الإنتاج / Pic de lactation" },
    MID: { min: 100, max: 200, name: "منتصف الحلابة / Milieu lactation" },
    LATE: { min: 200, max: 305, name: "نهاية الحلابة / Fin lactation" },
    DRY: { min: 305, max: 365, name: "فترة الجفاف / Tarissement" },
  },
}

