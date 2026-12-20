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
  
  // احتياجات الحمل تتغير حسب شهر الحمل (وليس رقماً ثابتاً)
  // المصدر: INRA 1988، بقرة 600 كغ (الشهر 7: 0.9 | 8: 1.6 | 9: 2.6 UFL)
  // وهو الجدول نفسه المذكور في المذكرات الجامعية الجزائرية (ENSV 2009)
  // fromDay = اليوم الذي يبدأ بعده هذا الشهر (الشهر 7 يبدأ بعد اليوم 180)
  PREGNANCY_STAGES: [
    { month: 7, fromDay: 180, ufl: 0.9, pdi: 80,  ca: 9,  p: 3 },
    { month: 8, fromDay: 210, ufl: 1.6, pdi: 130, ca: 16, p: 5 },
    { month: 9, fromDay: 240, ufl: 2.6, pdi: 200, ca: 25, p: 8 },
  ],

  // نمو البقرة في الحلب الأول (INRA 1988، بقرة 600 كغ)
  // أول ولادة قبل 28 شهراً: 0.7 UFL / 55 PDI / 11 Ca / 9 P
  // أول ولادة بعد 28 شهراً: 0.35 UFL / 25 PDI / 7 Ca / 6 P
  FIRST_LACTATION_GROWTH: {
    AGE_LIMIT_MONTHS: 28,
    YOUNG: { ufl: 0.7,  pdi: 55, ca: 11, p: 9 },
    OLDER: { ufl: 0.35, pdi: 25, ca: 7,  p: 6 },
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
      // INRA 1988: الصيانة 6 غ لكل 100 كغ وزن (36 غ لبقرة 600 كغ)
      // الإنتاج 4.15 غ لكل كغ حليب (المدى 3.5 - 4.2)
      MAINTENANCE: 0.06, // غرام/كغ وزن
      PRODUCTION: 4.15,  // غرام/كغ حليب
      GROWTH: 0.08,      // غرام/كغ وزن للعجلات
    },
    PHOSPHORUS: {
      // INRA 1988: الصيانة 4.5 غ لكل 100 كغ وزن، الإنتاج 1.75 غ لكل كغ حليب
      MAINTENANCE: 0.045,
      PRODUCTION: 1.75,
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
    // معادلة NRC 2001 للأبقار الحلوب:
    // DMI = (0.372 × FCM + 0.0968 × PV^0.75) × (1 − e^(−0.192 × (أسابيع الحلابة + 3.67)))
    // FCM = حليب مصحح على 4% دهن = 0.4 × حليب + 15 × كغ دهن الحليب
    // (المعادلة القديمة 3% من الوزن + 0.2 × حليب كانت تبالغ بحوالي 20%)
    NRC_FCM_FACTOR: 0.372,
    NRC_METABOLIC_WEIGHT_FACTOR: 0.0968,
    NRC_LACTATION_RATE: 0.192,
    NRC_LACTATION_OFFSET: 3.67,
    BCS_FACTOR: 0.3,           // معامل حالة الجسم
    MIN_DMI: 8,                // الحد الأدنى الواقعي (كغ MS/يوم)
    MAX_DMI: 28,               // الحد الأقصى الواقعي (كغ MS/يوم)

    // للعجلات: 2.1% من الوزن (NRC 2001: بين 1.9% و 2.2% حسب الوزن)
    HEIFER_FACTOR: 0.021,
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
    GROWTH: { min: 0, max: 0, name: "نمو العجلات / Croissance des génisses" },
  },
}

