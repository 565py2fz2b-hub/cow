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
    // Formula: DMI = (13 + 0.9×Milk + 0.3×BCS) × (1 - 0.003×DIM_penalty)
    // Source: INRA 2018
    BASE: 13,           // الأساس
    MILK_FACTOR: 0.9,   // معامل الإنتاج
    BCS_FACTOR: 0.3,    // معامل حالة الجسم
    DIM_PENALTY: 0.003, // عقوبة الأيام الأولى من الحلابة
    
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

// ==========================================
// معاملات السلالات
// BREED FACTORS
// ==========================================

export const BREED_FACTORS = {
  "Holstein": { 
    milkPotential: 1.0,    // الإمكانية الإنتاجية
    size: 650,             // الوزن المتوسط (كغ)
    maturityAge: 24,       // عمر النضج (شهر)
    fatContent: 3.7,       // نسبة الدهن المتوسطة
    proteinContent: 3.2,   // نسبة البروتين المتوسطة
  },
  "Montbéliarde": { 
    milkPotential: 0.85, 
    size: 600,
    maturityAge: 24,
    fatContent: 3.9,
    proteinContent: 3.4,
  },
  "Normande": { 
    milkPotential: 0.8, 
    size: 650,
    maturityAge: 26,
    fatContent: 4.3,
    proteinContent: 3.6,
  },
  "Brune": { 
    milkPotential: 0.9, 
    size: 600,
    maturityAge: 24,
    fatContent: 4.0,
    proteinContent: 3.5,
  },
  "Jersey": { 
    milkPotential: 0.7, 
    size: 450,
    maturityAge: 22,
    fatContent: 5.2,
    proteinContent: 3.9,
  },
  "Simmental": { 
    milkPotential: 0.85, 
    size: 700,
    maturityAge: 26,
    fatContent: 4.0,
    proteinContent: 3.4,
  },
  "Fleckvieh": {
    milkPotential: 0.85,
    size: 700,
    maturityAge: 26,
    fatContent: 4.1,
    proteinContent: 3.5,
  },
}

// ==========================================
// مكتبة الأعلاف الافتراضية (قيم INRA 2018 + تحاليل مخبرية)
// DEFAULT FEED LIBRARY (INRA 2018 values + Lab Analysis)
// ==========================================

export const DEFAULT_FEED_LIBRARY = [
  // ==========================================
  // الأعلاف الخشنة - السيلاج (Ensilages)
  // ==========================================
  {
    id: "f1",
    name: "سيلاج الذرة / Ensilage de maïs",
    nameAr: "سيلاج الذرة",
    nameFr: "Ensilage de maïs",
    type: "forage" as const,
    dryMatter: 32,
    crudeProtein: 8.0,
    digestibleProtein: 45,
    ufl: 0.92,
    ufv: 0.90,
    ndf: 42,
    adf: 23,
    calcium: 2.5,
    phosphorus: 2.0,
    magnesium: 1.5,
    potassium: 10,
    sodium: 0.3,
    price: 0.08,
    availability: 10000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "علف خشن عالي الطاقة، ممتاز للإنتاج العالي",
  },
  {
    id: "f1_lab",
    name: "سيلاج الذرة - تحليل مخبري 2024 / Maïs ensilage - Analyse labo 2024",
    nameAr: "سيلاج الذرة - مخبر",
    nameFr: "Ensilage de maïs - Labo",
    type: "forage" as const,
    dryMatter: 35.2,
    crudeProtein: 8.5,
    digestibleProtein: 48,
    ufl: 0.95,
    ufv: 0.93,
    ndf: 39.5,
    adf: 21.8,
    calcium: 2.8,
    phosphorus: 2.3,
    magnesium: 1.7,
    potassium: 11.2,
    sodium: 0.4,
    price: 0.08,
    availability: 5000,
    source: "Laboratoire Aurea - Janvier 2024",
    labAnalysis: true,
    analysisDate: "2024-01-15",
    description: "تحليل مخبري لسيلاج ذرة محلي - جودة ممتازة",
  },
  {
    id: "f2",
    name: "سيلاج العشب / Ensilage d'herbe",
    nameAr: "سيلاج العشب",
    nameFr: "Ensilage d'herbe",
    type: "forage" as const,
    dryMatter: 25,
    crudeProtein: 15.0,
    digestibleProtein: 75,
    ufl: 0.85,
    ufv: 0.82,
    ndf: 50,
    adf: 28,
    calcium: 5.5,
    phosphorus: 3.5,
    magnesium: 2.0,
    potassium: 28,
    sodium: 1.0,
    price: 0.06,
    availability: 8000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "علف خشن متوازن بروتين وطاقة",
  },
  {
    id: "f2_lab",
    name: "سيلاج العشب - تحليل مخبري / Herbe ensilage - Analyse labo",
    nameAr: "سيلاج العشب - مخبر",
    nameFr: "Ensilage d'herbe - Labo",
    type: "forage" as const,
    dryMatter: 28.3,
    crudeProtein: 16.2,
    digestibleProtein: 82,
    ufl: 0.88,
    ufv: 0.85,
    ndf: 47.5,
    adf: 26.3,
    calcium: 6.2,
    phosphorus: 3.8,
    magnesium: 2.3,
    potassium: 30.5,
    sodium: 1.2,
    price: 0.06,
    availability: 4000,
    source: "Laboratoire Aurea - Février 2024",
    labAnalysis: true,
    analysisDate: "2024-02-10",
    description: "سيلاج عشب من حش أول - بروتين عالي",
  },
  {
    id: "f3",
    name: "سيلاج البرسيم / Ensilage de luzerne",
    nameAr: "سيلاج البرسيم",
    nameFr: "Ensilage de luzerne",
    type: "forage" as const,
    dryMatter: 35,
    crudeProtein: 19.0,
    digestibleProtein: 100,
    ufl: 0.78,
    ufv: 0.74,
    ndf: 40,
    adf: 30,
    calcium: 16.0,
    phosphorus: 3.0,
    magnesium: 3.5,
    potassium: 32,
    sodium: 0.8,
    price: 0.12,
    availability: 5000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "علف خشن عالي البروتين والكالسيوم",
  },
  
  // ==========================================
  // الأعلاف الخشنة - الدريس (Foins)
  // ==========================================
  {
    id: "f4",
    name: "دريس البرسيم / Foin de luzerne",
    nameAr: "دريس البرسيم",
    nameFr: "Foin de luzerne",
    type: "forage" as const,
    dryMatter: 87,
    crudeProtein: 18.0,
    digestibleProtein: 95,
    ufl: 0.72,
    ufv: 0.68,
    ndf: 45,
    adf: 32,
    calcium: 14.5,
    phosphorus: 2.5,
    magnesium: 2.8,
    potassium: 25,
    sodium: 0.5,
    price: 0.15,
    availability: 5000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "دريس عالي الجودة، غني بالبروتين والكالسيوم",
  },
  {
    id: "f4_lab",
    name: "دريس البرسيم - تحليل مخبري / Foin luzerne - Analyse labo",
    nameAr: "دريس البرسيم - مخبر",
    nameFr: "Foin de luzerne - Labo",
    type: "forage" as const,
    dryMatter: 89.5,
    crudeProtein: 19.8,
    digestibleProtein: 105,
    ufl: 0.76,
    ufv: 0.72,
    ndf: 42.3,
    adf: 29.5,
    calcium: 16.2,
    phosphorus: 2.8,
    magnesium: 3.2,
    potassium: 27.5,
    sodium: 0.6,
    price: 0.15,
    availability: 3000,
    source: "Laboratoire Aurea - Mars 2024",
    labAnalysis: true,
    analysisDate: "2024-03-05",
    description: "دريس برسيم محلي - حش ثاني - جودة ممتازة",
  },
  {
    id: "f5",
    name: "دريس العشب / Foin de prairie",
    nameAr: "دريس العشب",
    nameFr: "Foin de prairie",
    type: "forage" as const,
    dryMatter: 85,
    crudeProtein: 12.0,
    digestibleProtein: 65,
    ufl: 0.68,
    ufv: 0.65,
    ndf: 55,
    adf: 35,
    calcium: 6.0,
    phosphorus: 2.8,
    magnesium: 2.2,
    potassium: 22,
    sodium: 0.8,
    price: 0.10,
    availability: 6000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "دريس متوسط الجودة، عالي الألياف",
  },
  {
    id: "f6",
    name: "دريس البرسيم الحجازي / Foin de luzerne déshydratée",
    nameAr: "دريس البرسيم المجفف",
    nameFr: "Luzerne déshydratée",
    type: "forage" as const,
    dryMatter: 90,
    crudeProtein: 20.0,
    digestibleProtein: 110,
    ufl: 0.75,
    ufv: 0.70,
    ndf: 38,
    adf: 28,
    calcium: 18.0,
    phosphorus: 2.8,
    magnesium: 3.2,
    potassium: 28,
    sodium: 0.6,
    price: 0.25,
    availability: 3000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "برسيم مجفف صناعياً، جودة عالية جداً",
  },
  {
    id: "f7",
    name: "تبن القمح / Paille de blé",
    nameAr: "تبن القمح",
    nameFr: "Paille de blé",
    type: "forage" as const,
    dryMatter: 86,
    crudeProtein: 3.5,
    digestibleProtein: 10,
    ufl: 0.42,
    ufv: 0.40,
    ndf: 75,
    adf: 48,
    calcium: 3.0,
    phosphorus: 1.2,
    magnesium: 1.0,
    potassium: 12,
    sodium: 0.3,
    price: 0.05,
    availability: 8000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "مادة مالئة، عالي الألياف، منخفض القيمة الغذائية",
  },
  
  // ==========================================
  // المركزات - الحبوب (Céréales)
  // ==========================================
  {
    id: "c1",
    name: "حبوب الذرة / Maïs grain",
    nameAr: "حبوب الذرة",
    nameFr: "Maïs grain",
    type: "concentrate" as const,
    dryMatter: 86,
    crudeProtein: 9.0,
    digestibleProtein: 60,
    ufl: 1.20,
    ufv: 1.22,
    ndf: 10,
    adf: 3,
    calcium: 0.3,
    phosphorus: 3.0,
    magnesium: 1.2,
    potassium: 4,
    sodium: 0.1,
    price: 0.22,
    availability: 5000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "مركز طاقي ممتاز، منخفض البروتين",
  },
  {
    id: "c1_lab",
    name: "حبوب الذرة - تحليل مخبري / Maïs grain - Analyse labo",
    nameAr: "حبوب الذرة - مخبر",
    nameFr: "Maïs grain - Labo",
    type: "concentrate" as const,
    dryMatter: 87.5,
    crudeProtein: 9.3,
    digestibleProtein: 63,
    ufl: 1.23,
    ufv: 1.25,
    ndf: 9.2,
    adf: 2.8,
    calcium: 0.4,
    phosphorus: 3.2,
    magnesium: 1.3,
    potassium: 4.5,
    sodium: 0.1,
    price: 0.22,
    availability: 3000,
    source: "Laboratoire Aurea - Janvier 2024",
    labAnalysis: true,
    analysisDate: "2024-01-20",
    description: "ذرة محلية - موسم 2023 - جودة ممتازة",
  },
  {
    id: "c2",
    name: "حبوب الشعير / Orge grain",
    nameAr: "حبوب الشعير",
    nameFr: "Orge grain",
    type: "concentrate" as const,
    dryMatter: 86,
    crudeProtein: 11.0,
    digestibleProtein: 70,
    ufl: 1.12,
    ufv: 1.15,
    ndf: 18,
    adf: 5,
    calcium: 0.6,
    phosphorus: 3.8,
    magnesium: 1.3,
    potassium: 5,
    sodium: 0.2,
    price: 0.20,
    availability: 4000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "مركز طاقي جيد، أعلى ألياف من الذرة",
  },
  {
    id: "c2_lab",
    name: "حبوب الشعير - تحليل مخبري / Orge grain - Analyse labo",
    nameAr: "حبوب الشعير - مخبر",
    nameFr: "Orge grain - Labo",
    type: "concentrate" as const,
    dryMatter: 87.2,
    crudeProtein: 11.5,
    digestibleProtein: 73,
    ufl: 1.15,
    ufv: 1.18,
    ndf: 17.3,
    adf: 4.8,
    calcium: 0.7,
    phosphorus: 4.0,
    magnesium: 1.4,
    potassium: 5.3,
    sodium: 0.2,
    price: 0.20,
    availability: 2500,
    source: "Laboratoire Aurea - Février 2024",
    labAnalysis: true,
    analysisDate: "2024-02-15",
    description: "شعير محلي - موسم 2023 - بروتين جيد",
  },
  {
    id: "c3",
    name: "حبوب القمح / Blé grain",
    nameAr: "حبوب القمح",
    nameFr: "Blé grain",
    type: "concentrate" as const,
    dryMatter: 86,
    crudeProtein: 12.5,
    digestibleProtein: 75,
    ufl: 1.18,
    ufv: 1.20,
    ndf: 12,
    adf: 4,
    calcium: 0.5,
    phosphorus: 4.0,
    magnesium: 1.4,
    potassium: 4.5,
    sodium: 0.1,
    price: 0.24,
    availability: 3000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "مركز طاقي عالي، يستخدم بحذر (خطر حماض)",
  },
  {
    id: "c4",
    name: "حبوب الشوفان / Avoine grain",
    nameAr: "حبوب الشوفان",
    nameFr: "Avoine grain",
    type: "concentrate" as const,
    dryMatter: 87,
    crudeProtein: 11.5,
    digestibleProtein: 68,
    ufl: 1.00,
    ufv: 1.05,
    ndf: 28,
    adf: 12,
    calcium: 1.0,
    phosphorus: 3.5,
    magnesium: 1.5,
    potassium: 4.2,
    sodium: 0.2,
    price: 0.21,
    availability: 2000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "مركز طاقي آمن، عالي الألياف",
  },
  
  // ==========================================
  // المركزات - الكسبات (Tourteaux)
  // ==========================================
  {
    id: "c5",
    name: "كسبة الصويا 48 / Tourteau de soja 48",
    nameAr: "كسبة الصويا 48%",
    nameFr: "Tourteau de soja 48",
    type: "concentrate" as const,
    dryMatter: 88,
    crudeProtein: 48.0,
    digestibleProtein: 330,
    ufl: 1.15,
    ufv: 1.18,
    ndf: 12,
    adf: 7,
    calcium: 3.5,
    phosphorus: 7.0,
    magnesium: 3.0,
    potassium: 22,
    sodium: 0.3,
    price: 0.45,
    availability: 3000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "مصدر بروتين ممتاز، الأكثر استخداماً",
  },
  {
    id: "c5_lab",
    name: "كسبة الصويا 48 - تحليل مخبري / Tourteau soja 48 - Labo",
    nameAr: "كسبة الصويا 48% - مخبر",
    nameFr: "Tourteau de soja 48 - Labo",
    type: "concentrate" as const,
    dryMatter: 89.2,
    crudeProtein: 49.5,
    digestibleProtein: 345,
    ufl: 1.18,
    ufv: 1.21,
    ndf: 11.5,
    adf: 6.8,
    calcium: 3.8,
    phosphorus: 7.3,
    magnesium: 3.2,
    potassium: 23.5,
    sodium: 0.4,
    price: 0.45,
    availability: 2000,
    source: "Laboratoire Aurea - Mars 2024",
    labAnalysis: true,
    analysisDate: "2024-03-01",
    description: "كسبة صويا مستوردة - جودة ممتازة - بروتين عالي",
  },
  {
    id: "c6",
    name: "كسبة الكولزا / Tourteau de colza",
    nameAr: "كسبة الكولزا",
    nameFr: "Tourteau de colza",
    type: "concentrate" as const,
    dryMatter: 88,
    crudeProtein: 36.0,
    digestibleProtein: 230,
    ufl: 1.08,
    ufv: 1.12,
    ndf: 25,
    adf: 15,
    calcium: 7.0,
    phosphorus: 11.0,
    magnesium: 4.5,
    potassium: 12,
    sodium: 0.4,
    price: 0.35,
    availability: 2500,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "مصدر بروتين جيد، عالي الفوسفور",
  },
  {
    id: "c7",
    name: "كسبة عباد الشمس / Tourteau de tournesol",
    nameAr: "كسبة عباد الشمس",
    nameFr: "Tourteau de tournesol",
    type: "concentrate" as const,
    dryMatter: 89,
    crudeProtein: 32.0,
    digestibleProtein: 200,
    ufl: 0.98,
    ufv: 1.02,
    ndf: 32,
    adf: 22,
    calcium: 3.2,
    phosphorus: 10.5,
    magnesium: 3.8,
    potassium: 11,
    sodium: 0.3,
    price: 0.30,
    availability: 2000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "مصدر بروتين اقتصادي، عالي الألياف",
  },
  {
    id: "c8",
    name: "كسبة القطن / Tourteau de coton",
    nameAr: "كسبة القطن",
    nameFr: "Tourteau de coton",
    type: "concentrate" as const,
    dryMatter: 90,
    crudeProtein: 42.0,
    digestibleProtein: 260,
    ufl: 1.05,
    ufv: 1.08,
    ndf: 28,
    adf: 18,
    calcium: 2.0,
    phosphorus: 12.0,
    magnesium: 5.5,
    potassium: 14,
    sodium: 0.2,
    price: 0.32,
    availability: 1500,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "مصدر بروتين جيد، عالي الفوسفور",
  },
  
  // ==========================================
  // المركزات - النخالات والمنتجات الثانوية
  // ==========================================
  {
    id: "c9",
    name: "نخالة القمح / Son de blé",
    nameAr: "نخالة القمح",
    nameFr: "Son de blé",
    type: "concentrate" as const,
    dryMatter: 88,
    crudeProtein: 16.0,
    digestibleProtein: 90,
    ufl: 0.82,
    ufv: 0.85,
    ndf: 42,
    adf: 12,
    calcium: 1.2,
    phosphorus: 12.0,
    magnesium: 5.0,
    potassium: 13,
    sodium: 0.2,
    price: 0.18,
    availability: 3000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "منتج ثانوي، عالي الفوسفور والألياف",
  },
  {
    id: "c9_lab",
    name: "نخالة القمح - تحليل مخبري / Son de blé - Analyse labo",
    nameAr: "نخالة القمح - مخبر",
    nameFr: "Son de blé - Labo",
    type: "concentrate" as const,
    dryMatter: 89.3,
    crudeProtein: 17.2,
    digestibleProtein: 95,
    ufl: 0.85,
    ufv: 0.88,
    ndf: 40.5,
    adf: 11.3,
    calcium: 1.4,
    phosphorus: 12.5,
    magnesium: 5.3,
    potassium: 14.2,
    sodium: 0.3,
    price: 0.18,
    availability: 2000,
    source: "Laboratoire Aurea - Février 2024",
    labAnalysis: true,
    analysisDate: "2024-02-20",
    description: "نخالة قمح محلية - جودة جيدة",
  },
  {
    id: "c10",
    name: "لب البنجر / Pulpe de betterave",
    nameAr: "لب البنجر",
    nameFr: "Pulpe de betterave",
    type: "concentrate" as const,
    dryMatter: 89,
    crudeProtein: 10.0,
    digestibleProtein: 55,
    ufl: 1.05,
    ufv: 1.08,
    ndf: 42,
    adf: 22,
    calcium: 8.5,
    phosphorus: 1.2,
    magnesium: 2.0,
    potassium: 6,
    sodium: 3.5,
    price: 0.16,
    availability: 4000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "مصدر طاقة آمن، عالي الألياف القابلة للهضم",
  },
  {
    id: "c11",
    name: "دبس قصب السكر / Mélasse de canne",
    nameAr: "دبس قصب السكر",
    nameFr: "Mélasse de canne",
    type: "concentrate" as const,
    dryMatter: 75,
    crudeProtein: 4.0,
    digestibleProtein: 20,
    ufl: 0.95,
    ufv: 0.98,
    ndf: 0,
    adf: 0,
    calcium: 8.0,
    phosphorus: 0.8,
    magnesium: 3.5,
    potassium: 35,
    sodium: 1.5,
    price: 0.12,
    availability: 2000,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "مصدر طاقة سريع، يحسن الاستساغة",
  },
  {
    id: "c12",
    name: "رجيع الكسكس / Recoupette",
    nameAr: "رجيع الكسكس",
    nameFr: "Recoupette",
    type: "concentrate" as const,
    dryMatter: 87,
    crudeProtein: 14.0,
    digestibleProtein: 80,
    ufl: 1.05,
    ufv: 1.08,
    ndf: 25,
    adf: 8,
    calcium: 0.8,
    phosphorus: 8.5,
    magnesium: 3.2,
    potassium: 9,
    sodium: 0.3,
    price: 0.19,
    availability: 2500,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "منتج ثانوي للقمح، طاقة وبروتين متوسط",
  },
  
  // ==========================================
  // الدهون والبذور الزيتية
  // ==========================================
  {
    id: "c13",
    name: "بذور الكتان / Graines de lin",
    nameAr: "بذور الكتان",
    nameFr: "Graines de lin",
    type: "concentrate" as const,
    dryMatter: 91,
    crudeProtein: 23.0,
    digestibleProtein: 140,
    ufl: 1.65,
    ufv: 1.70,
    ndf: 28,
    adf: 18,
    calcium: 2.5,
    phosphorus: 6.0,
    magnesium: 4.0,
    potassium: 8,
    sodium: 0.2,
    price: 0.55,
    availability: 500,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "مصدر طاقة ودهون أوميغا-3، يحسن جودة الحليب",
  },
  {
    id: "c14",
    name: "دهن محمي / Matières grasses protégées",
    nameAr: "دهن محمي",
    nameFr: "Matières grasses protégées",
    type: "supplement" as const,
    dryMatter: 99,
    crudeProtein: 0,
    digestibleProtein: 0,
    ufl: 3.20,
    ufv: 3.30,
    ndf: 0,
    adf: 0,
    calcium: 25.0,
    phosphorus: 0.5,
    magnesium: 0.3,
    potassium: 0,
    sodium: 0,
    price: 1.20,
    availability: 300,
    source: "Tables INRA 2018",
    labAnalysis: false,
    description: "مصدر طاقة مركز للإنتاج العالي",
  },
  
  // ==========================================
  // المكملات المعدنية والفيتامينية
  // ==========================================
  {
    id: "m1",
    name: "مكمل معدني فيتاميني 5-20-5 / CMV 5-20-5",
    nameAr: "مكمل معدني 5-20-5",
    nameFr: "CMV 5-20-5",
    type: "mineral" as const,
    dryMatter: 95,
    crudeProtein: 0,
    digestibleProtein: 0,
    ufl: 0,
    ufv: 0,
    ndf: 0,
    adf: 0,
    calcium: 50,
    phosphorus: 200,
    magnesium: 50,
    potassium: 0,
    sodium: 50,
    price: 0.80,
    availability: 1000,
    source: "Complément minéral vitaminé standard",
    labAnalysis: false,
    description: "مكمل معدني متوازن للأبقار الحلوب",
  },
  {
    id: "m2",
    name: "مكمل معدني 10-10-10 / CMV 10-10-10",
    nameAr: "مكمل معدني 10-10-10",
    nameFr: "CMV 10-10-10",
    type: "mineral" as const,
    dryMatter: 95,
    crudeProtein: 0,
    digestibleProtein: 0,
    ufl: 0,
    ufv: 0,
    ndf: 0,
    adf: 0,
    calcium: 100,
    phosphorus: 100,
    magnesium: 100,
    potassium: 0,
    sodium: 60,
    price: 0.75,
    availability: 1000,
    source: "Complément minéral vitaminé équilibré",
    labAnalysis: false,
    description: "مكمل معدني متوازن Ca-P-Mg",
  },
  {
    id: "m3",
    name: "كربونات الكالسيوم / Carbonate de calcium",
    nameAr: "كربونات الكالسيوم",
    nameFr: "Carbonate de calcium",
    type: "mineral" as const,
    dryMatter: 99,
    crudeProtein: 0,
    digestibleProtein: 0,
    ufl: 0,
    ufv: 0,
    ndf: 0,
    adf: 0,
    calcium: 380,
    phosphorus: 0,
    magnesium: 2,
    potassium: 0,
    sodium: 0,
    price: 0.15,
    availability: 2000,
    source: "Minéral pur",
    labAnalysis: false,
    description: "مصدر كالسيوم نقي",
  },
  {
    id: "m4",
    name: "فوسفات ثنائي الكالسيوم / Phosphate bicalcique",
    nameAr: "فوسفات ثنائي الكالسيوم",
    nameFr: "Phosphate bicalcique",
    type: "mineral" as const,
    dryMatter: 98,
    crudeProtein: 0,
    digestibleProtein: 0,
    ufl: 0,
    ufv: 0,
    ndf: 0,
    adf: 0,
    calcium: 240,
    phosphorus: 180,
    magnesium: 1,
    potassium: 0,
    sodium: 0,
    price: 0.60,
    availability: 1000,
    source: "Minéral pur",
    labAnalysis: false,
    description: "مصدر كالسيوم وفوسفور",
  },
  {
    id: "m5",
    name: "ملح الطعام / Sel",
    nameAr: "ملح الطعام",
    nameFr: "Sel",
    type: "mineral" as const,
    dryMatter: 99,
    crudeProtein: 0,
    digestibleProtein: 0,
    ufl: 0,
    ufv: 0,
    ndf: 0,
    adf: 0,
    calcium: 0,
    phosphorus: 0,
    magnesium: 0,
    potassium: 0,
    sodium: 390,
    price: 0.10,
    availability: 3000,
    source: "Minéral pur",
    labAnalysis: false,
    description: "مصدر صوديوم نقي",
  },
  {
    id: "m6",
    name: "أكسيد المغنيسيوم / Oxyde de magnésium",
    nameAr: "أكسيد المغنيسيوم",
    nameFr: "Oxyde de magnésium",
    type: "mineral" as const,
    dryMatter: 99,
    crudeProtein: 0,
    digestibleProtein: 0,
    ufl: 0,
    ufv: 0,
    ndf: 0,
    adf: 0,
    calcium: 0,
    phosphorus: 0,
    magnesium: 550,
    potassium: 0,
    sodium: 0,
    price: 0.50,
    availability: 500,
    source: "Minéral pur",
    labAnalysis: false,
    description: "مصدر مغنيسيوم نقي، وقاية من تكزز الحليب",
  },
  
  // ==========================================
  // أعلاف خاصة
  // ==========================================
  {
    id: "s1",
    name: "خميرة حية / Levures vivantes",
    nameAr: "خميرة حية",
    nameFr: "Levures vivantes",
    type: "supplement" as const,
    dryMatter: 95,
    crudeProtein: 45.0,
    digestibleProtein: 280,
    ufl: 1.10,
    ufv: 1.12,
    ndf: 2,
    adf: 1,
    calcium: 1.5,
    phosphorus: 15.0,
    magnesium: 2.5,
    potassium: 18,
    sodium: 0.5,
    price: 2.50,
    availability: 100,
    source: "Additif probiotique",
    labAnalysis: false,
    description: "تحسين صحة الكرش وكفاءة الهضم",
  },
  {
    id: "s2",
    name: "بيكربونات الصوديوم / Bicarbonate de sodium",
    nameAr: "بيكربونات الصوديوم",
    nameFr: "Bicarbonate de sodium",
    type: "supplement" as const,
    dryMatter: 99,
    crudeProtein: 0,
    digestibleProtein: 0,
    ufl: 0,
    ufv: 0,
    ndf: 0,
    adf: 0,
    calcium: 0,
    phosphorus: 0,
    magnesium: 0,
    potassium: 0,
    sodium: 270,
    price: 0.40,
    availability: 500,
    source: "Tampon anti-acidose",
    labAnalysis: false,
    description: "منظم حموضة الكرش، وقاية من الحماض",
  },
]
</file path>

<file path="lib/auto-calculations.ts">
import { INRA_STANDARDS, BREED_FACTORS } from "./constants"
import type { Cow, FeedIngredient, RationComponent } from "@/types"

// ==========================================
// نظام الحسابات الأوتوماتيكية المتقدم
// Advanced Automatic Calculation System
// ==========================================

/**
 * حساب العليقة الأوتوماتيكية بدقة عالية
 * Automatic ration calculation with high precision
 * 
 * يستخدم خوارزميات متقدمة لحساب العليقة المثلى بناءً على:
 * 1. احتياجات البقرة الدقيقة (INRA 2018)
 * 2. توفر الأعلاف وأسعارها
 * 3. القيود الفيزيولوجية (سعة الاستهلاك، نسب الألياف)
 * 4. التوازن الغذائي (طاقة، بروتين، معادن)
 */
export function calculateOptimalRationAuto(
  cow: Cow,
  feedLibrary: FeedIngredient[],
  preferences: {
    maxCostPerDay?: number
    preferLabAnalysis?: boolean // تفضيل الأعلاف المحللة مخبرياً
    foragePercentTarget?: number // النسبة المستهدفة للأعلاف الخشنة (50-70%)
    maxConcentratePercent?: number // الحد الأقصى للمركزات
    economyMode?: boolean // وضع الاقتصاد (تقليل التكلفة)
  } = {}
): {
  components: RationComponent[]
  analysis: RationAnalysis
  recommendations: string[]
  cost: number
  efficiency: number
} {
  // الإعدادات الافتراضية
  const {
    maxCostPerDay = Infinity,
    preferLabAnalysis = true,
    foragePercentTarget = 60,
    maxConcentratePercent = 50,
    economyMode = false,
  } = preferences

  // 1. حساب الاحتياجات الدقيقة
  const needs = calculatePreciseNutritionNeeds(cow)
  
  // 2. فلترة وترتيب الأعلاف حسب الأولوية
  const availableFeeds = feedLibrary.filter(f => f.availability > 0)
  
  // تفضيل الأعلاف المحللة مخبرياً إذا كان مفعلاً
  const forages = availableFeeds
    .filter(f => f.type === "forage")
    .sort((a, b) => {
      let scoreA = a.ufl * 0.4 + (a.digestibleProtein / 100) * 0.3 - a.price * (economyMode ? 0.3 : 0.1)
      let scoreB = b.ufl * 0.4 + (b.digestibleProtein / 100) * 0.3 - b.price * (economyMode ? 0.3 : 0.1)
      
      if (preferLabAnalysis) {
        scoreA += a.labAnalysis ? 0.2 : 0
        scoreB += b.labAnalysis ? 0.2 : 0
      }
      
      return scoreB - scoreA
    })
  
  const concentrates = availableFeeds.filter(f => f.type === "concentrate")
  const minerals = availableFeeds.filter(f => f.type === "mineral")
  const supplements = availableFeeds.filter(f => f.type === "supplement")
  
  // 3. بناء العليقة بشكل تدريجي
  const components: RationComponent[] = []
  let totalCost = 0
  
  // الخطوة 1: الأعلاف الخشنة (القاعدة)
  const forageDMTarget = needs.intakeCapacity * (foragePercentTarget / 100)
  
  if (forages.length > 0) {
    const primaryForage = forages[0]
    const forageQuantity = Math.min(forageDMTarget, primaryForage.availability)
    
    components.push({
      ingredientId: primaryForage.id,
      quantity: forageQuantity,
    })
    
    totalCost += forageQuantity * primaryForage.price
  }
  
  // حساب ما تم توفيره حتى الآن
  let analysis = analyzeRationComponents(components, feedLibrary, needs)
  
  // الخطوة 2: تعويض نقص البروتين
  if (analysis.proteinGap > needs.protein.total * 0.05) {
    const proteinSources = concentrates
      .filter(c => c.digestibleProtein > 200)
      .sort((a, b) => {
        const efficiencyA = a.digestibleProtein / a.price
        const efficiencyB = b.digestibleProtein / b.price
        return efficiencyB - efficiencyA
      })
    
    if (proteinSources.length > 0) {
      const proteinSource = proteinSources[0]
      const proteinQuantity = Math.min(
        analysis.proteinGap / proteinSource.digestibleProtein,
        needs.intakeCapacity * 0.25, // max 25%
        proteinSource.availability
      )
      
      if (proteinQuantity > 0.1) {
        components.push({
          ingredientId: proteinSource.id,
          quantity: proteinQuantity,
        })
        totalCost += proteinQuantity * proteinSource.price
      }
    }
  }
  
  // إعادة التحليل
  analysis = analyzeRationComponents(components, feedLibrary, needs)
  
  // الخطوة 3: تعويض نقص الطاقة
  if (analysis.energyGap > needs.energy.total * 0.05) {
    const energySources = concentrates
      .filter(c => c.ufl > 1.1 && c.digestibleProtein < 150)
      .sort((a, b) => {
        const efficiencyA = a.ufl / a.price
        const efficiencyB = b.ufl / b.price
        return efficiencyB - efficiencyA
      })
    
    if (energySources.length > 0) {
      const energySource = energySources[0]
      const energyQuantity = Math.min(
        analysis.energyGap / energySource.ufl,
        needs.intakeCapacity - analysis.totalDM,
        needs.intakeCapacity * 0.20, // max 20%
        energySource.availability
      )
      
      if (energyQuantity > 0.1) {
        components.push({
          ingredientId: energySource.id,
          quantity: energyQuantity,
        })
        totalCost += energyQuantity * energySource.price
      }
    }
  }
  
  // إعادة التحليل
  analysis = analyzeRationComponents(components, feedLibrary, needs)
  
  // الخطوة 4: المكملات المعدنية
  const mineralSupplement = minerals.find(m => m.name.includes("CMV") || m.name.includes("معدني"))
  if (mineralSupplement) {
    const mineralQuantity = 0.12 // 120 غرام
    components.push({
      ingredientId: mineralSupplement.id,
      quantity: mineralQuantity,
    })
    totalCost += mineralQuantity * mineralSupplement.price
  }
  
  // الخطوة 5: تعويض نقص المعادن الخاصة
  if (analysis.calciumGap > needs.minerals.calcium * 0.1) {
    const calciumSource = minerals.find(m => m.calcium > 300)
    if (calciumSource) {
      const caQuantity = Math.min(0.05, analysis.calciumGap / calciumSource.calcium)
      components.push({
        ingredientId: calciumSource.id,
        quantity: caQuantity,
      })
      totalCost += caQuantity * calciumSource.price
    }
  }
  
  if (analysis.phosphorusGap > needs.minerals.phosphorus * 0.1) {
    const phosphorusSource = minerals.find(m => m.phosphorus > 150)
    if (phosphorusSource) {
      const pQuantity = Math.min(0.03, analysis.phosphorusGap / phosphorusSource.phosphorus)
      components.push({
        ingredientId: phosphorusSource.id,
        quantity: pQuantity,
      })
      totalCost += pQuantity * phosphorusSource.price
    }
  }
  
  // الخطوة 6: مكملات خاصة حسب الحالة
  const concentratePercent = ((analysis.totalDM - forageDMTarget) / analysis.totalDM) * 100
  
  // بيكربونات للوقاية من الحماض
  if (concentratePercent > 40 || cow.dailyMilkProduction > 30) {
    const bicarb = supplements.find(s => s.name.includes("Bicarbonate") || s.name.includes("بيكربونات"))
    if (bicarb) {
      components.push({
        ingredientId: bicarb.id,
        quantity: 0.15, // 150 غرام
      })
      totalCost += 0.15 * bicarb.price
    }
  }
  
  // دهون محمية للإنتاج العالي جداً
  if (cow.dailyMilkProduction > 35 && analysis.energyGap > 2 && !economyMode) {
    const protectedFat = supplements.find(s => s.name.includes("grasses protégées") || s.name.includes("دهن محمي"))
    if (protectedFat) {
      components.push({
        ingredientId: protectedFat.id,
        quantity: 0.30, // 300 غرام
      })
      totalCost += 0.30 * protectedFat.price
    }
  }
  
  // خميرة حية لتحسين الهضم (للإنتاج العالي)
  if (cow.dailyMilkProduction > 30 && !economyMode) {
    const yeast = supplements.find(s => s.name.includes("Levures") || s.name.includes("خميرة"))
    if (yeast) {
      components.push({
        ingredientId: yeast.id,
        quantity: 0.02, // 20 غرام
      })
      totalCost += 0.02 * yeast.price
    }
  }
  
  // التحليل النهائي
  analysis = analyzeRationComponents(components, feedLibrary, needs)
  
  // توليد التوصيات
  const recommendations = generateSmartRecommendations(analysis, needs, cow)
  
  // حساب الكفاءة
  const efficiency = calculateRationEfficiency(analysis, needs, totalCost)
  
  return {
    components,
    analysis,
    recommendations,
    cost: totalCost,
    efficiency,
  }
}

// ==========================================
// حساب الاحتياجات الدقيقة
// ==========================================

interface PreciseNutritionNeeds {
  energy: {
    maintenance: number
    production: number
    pregnancy: number
    growth: number
    total: number
  }
  protein: {
    maintenance: number
    production: number
    pregnancy: number
    growth: number
    total: number
  }
  minerals: {
    calcium: number
    phosphorus: number
    magnesium: number
  }
  intakeCapacity: number
  stage: string
}

function calculatePreciseNutritionNeeds(cow: Cow): PreciseNutritionNeeds {
  const breedFactor = BREED_FACTORS[cow.breed as keyof typeof BREED_FACTORS] || BREED_FACTORS.Holstein
  
  // احتياجات الطاقة
  let energyMaintenance = INRA_STANDARDS.ENERGY_MAINTENANCE.BASE + 
    (INRA_STANDARDS.ENERGY_MAINTENANCE.WEIGHT_FACTOR * cow.weight)
  
  // تصحيح حسب حالة الجسم
  const bcsCorrection = 1 + (cow.bodyConditionScore - 3.0) * 0.05
  energyMaintenance *= bcsCorrection
  
  // احتياجات الإنتاج
  let energyProduction = 0
  if (cow.dailyMilkProduction > 0) {
    const fatCorrection = Math.max(0, cow.milkFat - 4.0) * INRA_STANDARDS.ENERGY_PRODUCTION.FAT_CORRECTION
    energyProduction = cow.dailyMilkProduction * INRA_STANDARDS.ENERGY_PRODUCTION.PER_KG_MILK * (1 + fatCorrection)
  }
  
  // احتياجات الحمل
  let energyPregnancy = 0
  if (cow.pregnancyStatus === "pregnant" && cow.daysPregnant && cow.daysPregnant > 190) {
    energyPregnancy = INRA_STANDARDS.ENERGY_PREGNANCY.LAST_2_MONTHS
  }
  
  // احتياجات النمو
  let energyGrowth = 0
  if (cow.isHeifer && cow.targetDailyGain) {
    energyGrowth = INRA_STANDARDS.ENERGY_GROWTH.PER_KG_GAIN * cow.targetDailyGain
  }
  
  const totalEnergy = energyMaintenance + energyProduction + energyPregnancy + energyGrowth
  
  // احتياجات البروتين
  const proteinMaintenance = INRA_STANDARDS.PROTEIN_MAINTENANCE.FACTOR * 
    Math.pow(cow.weight, INRA_STANDARDS.PROTEIN_MAINTENANCE.EXPONENT)
  
  const proteinProduction = cow.dailyMilkProduction * INRA_STANDARDS.PROTEIN_PRODUCTION.PER_KG_MILK
  
  let proteinPregnancy = 0
  if (cow.pregnancyStatus === "pregnant" && cow.daysPregnant && cow.daysPregnant > 190) {
    proteinPregnancy = INRA_STANDARDS.PROTEIN_PREGNANCY.LAST_2_MONTHS
  }
  
  let proteinGrowth = 0
  if (cow.isHeifer && cow.targetDailyGain) {
    proteinGrowth = INRA_STANDARDS.PROTEIN_GROWTH.PER_KG_GAIN * cow.targetDailyGain
  }
  
  const totalProtein = proteinMaintenance + proteinProduction + proteinPregnancy + proteinGrowth
  
  // سعة الاستهلاك
  let intakeCapacity
  if (cow.isHeifer) {
    intakeCapacity = cow.weight * INRA_STANDARDS.INTAKE_CAPACITY.HEIFER_FACTOR
  } else {
    const baseCapacity = INRA_STANDARDS.INTAKE_CAPACITY.BASE +
      (INRA_STANDARDS.INTAKE_CAPACITY.MILK_FACTOR * cow.dailyMilkProduction) +
      (INRA_STANDARDS.INTAKE_CAPACITY.BCS_FACTOR * cow.bodyConditionScore)
    
    const dimPenalty = cow.daysInMilk < 60 ? 
      1 - (INRA_STANDARDS.INTAKE_CAPACITY.DIM_PENALTY * (60 - cow.daysInMilk)) : 1
    
    intakeCapacity = baseCapacity * Math.max(0.7, dimPenalty)
  }
  
  // احتياجات المعادن
  let calcium, phosphorus, magnesium
  
  if (cow.isHeifer) {
    calcium = INRA_STANDARDS.MINERALS.CALCIUM.GROWTH * cow.weight
    phosphorus = INRA_STANDARDS.MINERALS.PHOSPHORUS.GROWTH * cow.weight
    magnesium = INRA_STANDARDS.MINERALS.MAGNESIUM.GROWTH * cow.weight
  } else {
    calcium = (INRA_STANDARDS.MINERALS.CALCIUM.MAINTENANCE * cow.weight) +
      (INRA_STANDARDS.MINERALS.CALCIUM.PRODUCTION * cow.dailyMilkProduction)
    
    phosphorus = (INRA_STANDARDS.MINERALS.PHOSPHORUS.MAINTENANCE * cow.weight) +
      (INRA_STANDARDS.MINERALS.PHOSPHORUS.PRODUCTION * cow.dailyMilkProduction)
    
    magnesium = INRA_STANDARDS.MINERALS.MAGNESIUM.MIN +
      (INRA_STANDARDS.MINERALS.MAGNESIUM.PRODUCTION * cow.dailyMilkProduction)
  }
  
  // تحديد المرحلة
  let stage = "MID"
  if (cow.pregnancyStatus === "dry") {
    stage = "DRY"
  } else if (cow.daysInMilk <= 100) {
    stage = "EARLY"
  } else if (cow.daysInMilk > 200) {
    stage = "LATE"
  }
  
  return {
    energy: {
      maintenance: energyMaintenance,
      production: energyProduction,
      pregnancy: energyPregnancy,
      growth: energyGrowth,
      total: totalEnergy,
    },
    protein: {
      maintenance: proteinMaintenance,
      production: proteinProduction,
      pregnancy: proteinPregnancy,
      growth: proteinGrowth,
      total: totalProtein,
    },
    minerals: {
      calcium,
      phosphorus,
      magnesium,
    },
    intakeCapacity,
    stage,
  }
}

// ==========================================
// تحليل مكونات العليقة
// ==========================================

interface RationAnalysis {
  totalDM: number
  totalEnergy: number
  totalProtein: number
  totalCalcium: number
  totalPhosphorus: number
  totalMagnesium: number
  totalNDF: number
  foragePercent: number
  energyGap: number
  proteinGap: number
  calciumGap: number
  phosphorusGap: number
  magnesiumGap: number
  energyBalance: number
  proteinBalance: number
  isBalanced: boolean
}

function analyzeRationComponents(
  components: RationComponent[],
  feedLibrary: FeedIngredient[],
  needs: PreciseNutritionNeeds
): RationAnalysis {
  let totalDM = 0
  let totalEnergy = 0
  let totalProtein = 0
  let totalCalcium = 0
  let totalPhosphorus = 0
  let totalMagnesium = 0
  let totalNDF = 0
  let forageDM = 0
  
  components.forEach(comp => {
    const ingredient = feedLibrary.find(f => f.id === comp.ingredientId)
    if (!ingredient) return
    
    totalDM += comp.quantity
    totalEnergy += ingredient.ufl * comp.quantity
    totalProtein += ingredient.digestibleProtein * comp.quantity
    totalCalcium += ingredient.calcium * comp.quantity
    totalPhosphorus += ingredient.phosphorus * comp.quantity
    totalMagnesium += ingredient.magnesium * comp.quantity
    totalNDF += (ingredient.ndf / 100) * comp.quantity
    
    if (ingredient.type === "forage") {
      forageDM += comp.quantity
    }
  })
  
  const foragePercent = totalDM > 0 ? (forageDM / totalDM) * 100 : 0
  
  const energyGap = needs.energy.total - totalEnergy
  const proteinGap = needs.protein.total - totalProtein
  const calciumGap = needs.minerals.calcium - totalCalcium
  const phosphorusGap = needs.minerals.phosphorus - totalPhosphorus
  const magnesiumGap = needs.minerals.magnesium - totalMagnesium
  
  const energyBalance = ((totalEnergy - needs.energy.total) / needs.energy.total) * 100
  const proteinBalance = ((totalProtein - needs.protein.total) / needs.protein.total) * 100
  
  const isBalanced = 
    Math.abs(energyBalance) < 5 &&
    Math.abs(proteinBalance) < 10 &&
    foragePercent >= 50 &&
    foragePercent <= 70
  
  return {
    totalDM,
    totalEnergy,
    totalProtein,
    totalCalcium,
    totalPhosphorus,
    totalMagnesium,
    totalNDF,
    foragePercent,
    energyGap,
    proteinGap,
    calciumGap,
    phosphorusGap,
    magnesiumGap,
    energyBalance,
    proteinBalance,
    isBalanced,
  }
}

// ==========================================
// توليد التوصيات الذكية
// ==========================================

function generateSmartRecommendations(
  analysis: RationAnalysis,
  needs: PreciseNutritionNeeds,
  cow: Cow
): string[] {
  const recommendations: string[] = []
  
  // توصيات الطاقة
  if (analysis.energyBalance < -5) {
    recommendations.push(`⚠️ نقص طاقة ${Math.abs(analysis.energyBalance).toFixed(1)}%`)
    recommendations.push(`   → أضف ${Math.abs(analysis.energyGap).toFixed(1)} UFL (ذرة أو دهون محمية)`)
  } else if (analysis.energyBalance > 10) {
    recommendations.push(`⚠️ فائض طاقة ${analysis.energyBalance.toFixed(1)}% - خطر السمنة`)
    recommendations.push(`   → قلل المركزات الطاقية`)
  } else {
    recommendations.push(`✅ الطاقة متوازنة (${analysis.energyBalance.toFixed(1)}%)`)
  }
  
  // توصيات البروتين
  if (analysis.proteinBalance < -5) {
    recommendations.push(`⚠️ نقص بروتين ${Math.abs(analysis.proteinBalance).toFixed(1)}%`)
    recommendations.push(`   → أضف ${Math.abs(analysis.proteinGap).toFixed(0)} g PDI (كسبة صويا)`)
  } else if (analysis.proteinBalance > 15) {
    recommendations.push(`⚠️ فائض بروتين ${analysis.proteinBalance.toFixed(1)}% - تكلفة عالية`)
    recommendations.push(`   → قلل مصادر البروتين`)
  } else {
    recommendations.push(`✅ البروتين متوازن (${analysis.proteinBalance.toFixed(1)}%)`)
  }
  
  // توصيات الألياف
  const ndfPercent = analysis.totalDM > 0 ? (analysis.totalNDF / analysis.totalDM) * 100 : 0
  if (ndfPercent < INRA_STANDARDS.FIBER.NDF_MIN) {
    recommendations.push(`⚠️ ألياف قليلة (${ndfPercent.toFixed(1)}%) - خطر حماض`)
    recommendations.push(`   → زد الأعلاف الخشنة الليفية`)
  } else if (ndfPercent > INRA_STANDARDS.FIBER.NDF_MAX) {
    recommendations.push(`⚠️ ألياف كثيرة (${ndfPercent.toFixed(1)}%) - يحد الاستهلاك`)
    recommendations.push(`   → زد المركزات`)
  } else {
    recommendations.push(`✅ الألياف مناسبة (${ndfPercent.toFixed(1)}%)`)
  }
  
  // توصيات الأعلاف الخشنة
  if (analysis.foragePercent < 50) {
    recommendations.push(`⚠️ أعلاف خشنة قليلة (${analysis.foragePercent.toFixed(0)}%)`)
    recommendations.push(`   → زد نسبة الأعلاف الخشنة لتجنب الحماض`)
  } else if (analysis.foragePercent > 70) {
    recommendations.push(`ℹ️ أعلاف خشنة عالية (${analysis.foragePercent.toFixed(0)}%)`)
    recommendations.push(`   → يمكن زيادة المركزات للإنتاج الأعلى`)
  } else {
    recommendations.push(`✅ نسبة الأعلاف الخشنة مثالية (${analysis.foragePercent.toFixed(0)}%)`)
  }
  
  // توصيات المعادن
  if (analysis.calciumGap > needs.minerals.calcium * 0.1) {
    recommendations.push(`⚠️ نقص كالسيوم: ${Math.abs(analysis.calciumGap).toFixed(1)} g`)
  }
  
  if (analysis.phosphorusGap > needs.minerals.phosphorus * 0.1) {
    recommendations.push(`⚠️ نقص فوسفور: ${Math.abs(analysis.phosphorusGap).toFixed(1)} g`)
  }
  
  // توصيات خاصة بالمرحلة
  if (needs.stage === "EARLY" && cow.daysInMilk < 30) {
    recommendations.push(`🔴 بداية الحلابة: راقب الكيتوز - فحص بولي أسبوعي`)
  }
  
  if (cow.bodyConditionScore < INRA_STANDARDS.BODY_CONDITION.MIN_ACCEPTABLE) {
    recommendations.push(`⚠️ حالة جسم منخفضة (${cow.bodyConditionScore}) - زد الطاقة`)
  }
  
  if (cow.dailyMilkProduction > 35) {
    recommendations.push(`🌟 إنتاج عالي جداً - راقب الحماض والكيتوز`)
  }
  
  return recommendations
}

// ==========================================
// حساب كفاءة العليقة
// ==========================================

function calculateRationEfficiency(
  analysis: RationAnalysis,
  needs: PreciseNutritionNeeds,
  cost: number
): number {
  // الكفاءة = (توازن غذائي × اقتصاد) / 100
  
  // 1. توازن غذائي (0-100)
  const energyScore = Math.max(0, 100 - Math.abs(analysis.energyBalance) * 5)
  const proteinScore = Math.max(0, 100 - Math.abs(analysis.proteinBalance) * 3)
  const forageScore = analysis.foragePercent >= 50 && analysis.foragePercent <= 70 ? 100 : 50
  
  const nutritionScore = (energyScore + proteinScore + forageScore) / 3
  
  // 2. كفاءة اقتصادية (0-100)
  const costPerUFL = cost / (analysis.totalEnergy || 1)
  const economyScore = Math.max(0, 100 - (costPerUFL * 100))
  
  // 3. الكفاءة الإجمالية
  const efficiency = (nutritionScore * 0.7 + economyScore * 0.3)
  
  return Math.min(100, Math.max(0, efficiency))
}

// ==========================================
// تصدير الدوال
// ==========================================

export {
  calculatePreciseNutritionNeeds,
  analyzeRationComponents,
  generateSmartRecommendations,
  calculateRationEfficiency,
}

export type {
  PreciseNutritionNeeds,
  RationAnalysis,
}
