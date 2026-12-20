export type AnimalCategory =
  | "heifer"
  | "lactatingCow"
  | "dryCow"

// نظام الإسكان/النشاط في منهجية Agabriel/INRA 2007 (جدول الاحتياجات):
// A1 حركة قليلة (peu de déplacements)، A2 حظيرة حرة (stabulation libre)،
// A3 رعي (pâturage). غيابه = A1 حتى لا تتغير بيانات قديمة.
export type HousingSystem = "A1" | "A2" | "A3"

// شكل العلف الخشن فيزيائيًا (مقرر Nutrition animale): الطحن
// الناعم يقلل الاجترار واللعاب المنظم ل pH الكرش، فيرتفع خطر
// الحماض خصوصًا مع نسبة مركّز عالية. غيابه = غير مسجل.
export type ForagePhysicalForm = "long" | "chopped" | "ground"

export interface Cow {
  id: string
  name: string
  earTag: string
  breed: string
  birthDate: string
  weight: number
  lactationNumber: number
  daysInMilk: number
  dailyMilkProduction: number
  milkFat: number
  milkProtein: number
  bodyConditionScore: number
  pregnancyStatus: "open" | "pregnant" | "dry"
  daysPregnant?: number
  calvingDate?: string
  lastCalvingDate?: string
  inseminationDate?: string // تاريخ التلقيح المسجل؛ لا يعني وحده حملًا مؤكدًا
  geneticIndex?: number
  notes?: string
  animalCategory?: AnimalCategory
  isHeifer?: boolean // هل هي عجلة (أقل من سنتين)
  targetDailyGain?: number // الزيادة اليومية المستهدفة للعجلات (كغ)
  groupId?: string // مجموعة الإنتاج المنتمية لها البقرة (Groupe 1, Groupe 2...)
  dryPhaseOverride?: "far-off" | "close-up" // تحكم يدوي بمرحلة الجفاف (بداية الجفاف BACA+ أو Close-up BACA-) بدل الحساب التلقائي حسب التاريخ
  healthStatus?: "healthy" | "sick" | "treatment" // الحالة الصحية للبقرة
  housingSystem?: HousingSystem // إسكان/نشاط A1/A2/A3 — يعدّل صيانة الطاقة
  calvingBodyConditionScore?: number // note d'état عند الولادة — لتعبئة الاحتياطي؛ غيابها = BCS الحالي
  potential305MilkKg?: number // الإنتاج الكامن على 305 أيام (كغ) — للتعبئة؛ غيابه يُقدَّر من الإنتاج اليومي
  dailyWeightChangeKg?: number // تغيّر الوزن اليومي ΔBW (كغ/يوم، سالب = فقدان) — يعدّل الطاقة الواجب تغطيتها؛ غيابه = تعبئة تقديرية فقط
  minTemperatureC?: number // الحرارة الصغرى (°C) — تدخل ماء Murphy (1.20 لتر/°C) وتنبيه الإجهاد الحراري؛ غيابها = افتراض 15°م مصرّح به في بطاقة الماء
}

// مجموعة إنتاج - لتصنيف الأبقار حسب مستوى الإنتاج وتغذية كل مجموعة بنفس الوجبة
// Groupe de production - pour classer les vaches par niveau de production laitière
export interface ProductionGroup {
  id: string
  name: string // مثال: Groupe 1, عالي الإنتاج...
  description?: string
  minMilkProduction: number // الحد الأدنى للإنتاج (لتر/يوم) لتصنيف بقرة ضمن هذي المجموعة
  maxMilkProduction: number // الحد الأقصى للإنتاج (لتر/يوم) - استخدم رقم كبير (999) لعدم وجود حد أعلى
  isDryGroup?: boolean // مجموعة الأبقار الجافة (Taries) - بدون إنتاج حليب
  color: string // لون مميز للعرض (hex أو اسم tailwind)
  createdAt: string
}

export interface FeedIngredient {
  id: string
  name: string
  nameAr?: string // الاسم بالعربية
  nameFr?: string // الاسم بالفرنسية
  type: "forage" | "concentrate" | "mineral" | "supplement"
  
  // Composition nutritionnelle (base sèche - INRA)
  dryMatter: number // % Matière Sèche — الكمية كما تُقدَّم (kg brut) = kg MS ÷ (dryMatter/100)
  crudeProtein: number // % MAT (Matières Azotées Totales)
  digestibleProtein: number // g PDI/kg MS (Protéines Digestibles Intestinales) — يُعامل كـ PDIE في حاسبة F+C1+C2
  // PDIN اختياري (g/kg MS): البروتين القابل للهضم المعوي عند عدم محدودية الطاقة،
  // لازم لفحص توازن الكرش Rmic (خطوة 4، Agabriel et al. 2007). غيابه = الفحص غير متاح.
  pdin?: number
  
  // Énergie (système INRA)
  ufl: number // UFL/kg MS (Unités Fourragères Lait)
  ufv: number // UFV/kg MS (Unités Fourragères Viande)
  
  // Fibres
  ndf: number // % NDF (Neutral Detergent Fiber)
  adf: number // % ADF (Acid Detergent Fiber)

  // كربوهيدرات ودهن (% من المادة الجافة) — اختيارية لقيود المحسّن
  // والتحقق (نشا ≤28%، سكريات ≤8%، دهن خام ≤6% من MS العليقة).
  // غيابها = غير معروف لا صفر، فلا تُحتسب في الفحص ويُصرَّح بنقصه.
  starch?: number // % amidon / نشا
  sugars?: number // % sucres totaux / سكريات كلية
  etherExtract?: number // % matière grasse brute (EE) / دهن خام
  // نسبة النشا المتحلل في الكرش (0–1) — مقرر Nutrition animale:
  // ذرة/سورغو 70–85%، شعير/قمح/شوفان ~95%. غيابها يُستنتج
  // للحبوب المعروفة من الاسم (feed-classification)، وإلا غير معروف.
  starchRumenDegradability?: number
  forageForm?: ForagePhysicalForm // شكل الخشن: طويل/مقطع/مطحون (للخشن فقط)
  
  // Minéraux
  calcium: number // g/kg MS
  phosphorus: number // g/kg MS
  magnesium: number // g/kg MS
  potassium: number // g/kg MS
  sodium: number // g/kg MS
  // Ca/P القابلان للامتصاص اختياريان (g/kg MS) — أساس خطوة 5 في منهجية
  // Agabriel et al. 2007 (Apports Ca_abs/P_abs مقابل BesCa_abs/BesP_abs).
  // غيابهما = الرجوع لأساس Ca/P الإجمالي مع التصريح بذلك.
  calciumAbsorbable?: number
  phosphorusAbsorbable?: number
  
  // قيمة الإشغال (نظام INRA) - UEL/kg MS (Unité d'Encombrement Lait)
  // كل ما زادت القيمة، كل ما "أشغلت" كرش أكبر لكل كغ (تحد من كمية الاستهلاك الفعلية)
  // مرجعي: 1.00 = دريس متوسط الجودة. التبن ~1.4، السيلاج ~0.9، المركزات ~0.8، المعادن ~0
  fillValue?: number

  // معامل الاستبدال Sg (taux de substitution global) - للأعلاف الخشنة فقط
  // يُستخدم بحاسبة "خشن + مركّزين" (نظام INRA - Agabriel et al., 2007)
  // ليس رقماً ثابتاً عالمياً؛ يعتمد على نوع العلف ونسبة المركّز بالعليقة - هذي قيمة تقريبية قابلة للتعديل
  // مرجعي: دريس ≈0.44، سيلاج عشب ≈0.53، سيلاج ذرة ≈0.70
  substitutionRate?: number
  
  // Économie — الأساس كله مادة جافة (MS/DM):
  // price: € لكل kg MS، availability: kg MS متاح كحدّ يومي للعليقة،
  // وكمية المكوّن quantity: kg MS/day. للتحويل إلى كما يُقدَّم:
  // kg brut = kg MS ÷ (dryMatter/100).
  price: number // €/kg MS
  availability: number // kg MS متاح (حد يومي للعليقة)
  
  // Métadonnées
  source?: string // Source INRA ou autre
  sourceBasis?: string // مصدر/أساس كل قيمة (SYSTEM_BASIS.md)
  description?: string // وصف العلف
  notes?: string
  labAnalysis?: boolean // هل من تحليل مخبري أم قيم معتارف عليها
  analysisDate?: string // تاريخ التحليل المخبري
  chloride?: number // g Cl/kg MS — لحساب BACA/DCAD؛ غيابه = غير معروف
  sulfur?: number // g S/kg MS — لحساب BACA/DCAD؛ غيابه = غير معروف
  isCustomLabLot?: boolean // دفعة تحليل مخبر خاصة بمزرعة — لا تكتب فوق القياسية
  labName?: string
  lotCode?: string
  baseFeedId?: string
}

export type CurrencyCode = "EUR"|"USD"|"MAD"|"DZD"|"TND"|"SAR"|"EGP"|"CUSTOM"
export interface FarmSettings {
  farmName?: string
  consultantName?: string
  currency: CurrencyCode
  customCurrencySymbol?: string
  milkPricePerLiter?: number
  mixerCapacityKg?: number
  refusPercent?: number
  // مدة الحمل بالأيام — المصدر الوحيد لاشتقاق الولادة
  // المتوقعة وتنبيهات قرب الولادة؛ غيابها = 280
  gestationDays?: number
}

export interface RationComponent {
  ingredientId: string
  quantity: number // kg MS/day — كما تُقدَّم = quantity ÷ (dryMatter/100)
}

export interface Ration {
  id: string
  name: string
  targetGroup: string
  components: RationComponent[]
  headCount?: number // عدد رؤوس المجموعة (لو الوجبة كوّنت لمجموعة إنتاج) - للحساب الإجمالي عند العرض/PDF
  
  // Résultats calculés (INRA)
  totalDryMatter: number
  totalUFL: number
  totalPDI: number
  totalNDF: number // نسبة NDF % من المادة الجافة (ليست كغ)
  totalCalcium: number
  totalPhosphorus: number
  
  // Besoins détaillés
  energyNeeds: {
    maintenance: number
    production: number
    pregnancy: number
    growth: number
    total: number
  }
  proteinNeeds: {
    maintenance: number
    production: number
    pregnancy: number
    growth: number
    total: number
  }
  
  // Validation INRA
  isBalanced: boolean
  warnings: string[]
  recommendations: string[]
  
  // Coût
  costPerDay: number
  costPerLiter?: number
  
  createdAt: string
  updatedAt: string
}

export interface HealthRecord {
  id: string
  cowId: string
  date: string
  type: "vaccination" | "treatment" | "checkup" | "calving" | "insemination" | "other"
  description: string
  veterinarian?: string
  cost?: number
  followUpDate?: string
  notes?: string
}

export interface ProductionRecord {
  date: string
  cowId: string
  morningMilk: number
  eveningMilk: number
  totalMilk: number
  fat: number
  protein: number
  somaticCells?: number
}

export interface AIRecommendation {
  type: "nutrition" | "health" | "breeding" | "management"
  priority: "high" | "medium" | "low"
  title: string
  description: string
  action: string
  expectedImpact: string
  confidence: number
}

export interface NutritionNeeds {
  maintenance: number
  production: number
  pregnancy: number
  growth: number
  // بنود طاقة منهجية الدروس (Agabriel 2007) — اختيارية لتوافق
  // الكائنات المحفوظة/المبنية في أماكن أخرى:
  // correctionE تُضاف، وmobilisation مقدار موجب يُخصم من total.
  correctionE?: number
  // الاحتياج الأساسي قبل تصحيح E التقديري (total−E)
  baseTotal?: number
  // وسم صريح: E تقدير خطي تقريبي لا جدول TD الكامل
  correctionENote?: string
  mobilisation?: number
  // تعديل تغيّر الوزن ΔBW: كلفة اكتساب موجبة تُضاف إلى total؛
  // ائتمان الفقدان يدخل في mobilisation الفعالة (لا ازدواج).
  weightChangeAdjustment?: number
  // true عند دمج نمو أول إدرار وكلفة كسب ΔBW>0 بالأكبر
  // بدل الجمع (بكرة أول إدرار) — للعرض الصريح في البطاقة
  growthGainMerged?: boolean
  total: number
}

// ==========================================
// مكتب جديد: العجول (الوهو) / New: Calves (Veaux)
// ==========================================

export type NutritionStandard = "INRA2018" | "NRC2001"

export interface Calf {
  id: string
  name: string
  breed: string
  sex: "male" | "female"
  birthDate: string  // ISO date
  birthWeight: number  // kg
  currentWeight: number  // kg
  targetWeight: number  // kg
  targetDailyGain: number  // kg/day
  healthStatus: "healthy" | "sick" | "quarantine" | "critical"
  notes?: string
  nutritionStandard: NutritionStandard
  weightHistory?: Array<{
    date: string  // ISO date
    weight: number  // kg
    recordedBy?: string
  }>
  createdAt: string
  updatedAt: string
}

export interface CalfGrowthAnalysis {
  calf: Calf
  ageInDays: number
  currentADG: number  // Average Daily Gain based on history
  targetADG: number
  weightProgress: number  // % of target weight reached
  maintenance: {
    energy: number  // UFL/jour (UFL/day)
    protein: number  // g PDI/jour (g PDI/day)
    calcium: number  // g/jour (g/day)
    phosphorus: number  // g/jour (g/day)
  }
  growth: {
    energy: number  // UFL/jour
    protein: number  // g PDI/jour
    calcium: number  // g/jour
    phosphorus: number  // g/jour
  }
  totals: {
    energy: number  // UFL/jour
    protein: number  // g PDI/jour
    calcium: number  // g/jour
    phosphorus: number  // g/jour
    estimatedDMI: number  // kg MS/jour
  }
  alerts: Array<{
    type: "critical" | "warning" | "info"
    category: "growth" | "weight" | "health" | "nutrition"
    message: string
  }>
  recommendations: string[]
}
