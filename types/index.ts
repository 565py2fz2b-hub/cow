export type AnimalCategory =
  | "heifer"
  | "lactatingCow"
  | "dryCow"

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
  geneticIndex?: number
  notes?: string
  animalCategory?: AnimalCategory
  isHeifer?: boolean // هل هي عجلة (أقل من سنتين)
  targetDailyGain?: number // الزيادة اليومية المستهدفة للعجلات (كغ)
  groupId?: string // مجموعة الإنتاج المنتمية لها البقرة (Groupe 1, Groupe 2...)
  dryPhaseOverride?: "far-off" | "close-up" // تحكم يدوي بمرحلة الجفاف (بداية الجفاف BACA+ أو Close-up BACA-) بدل الحساب التلقائي حسب التاريخ
  healthStatus?: "healthy" | "sick" | "treatment" // الحالة الصحية للبقرة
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
  dryMatter: number // % Matière Sèche
  crudeProtein: number // % MAT (Matières Azotées Totales)
  digestibleProtein: number // % PDI (Protéines Digestibles Intestinales)
  
  // Énergie (système INRA)
  ufl: number // UFL/kg MS (Unités Fourragères Lait)
  ufv: number // UFV/kg MS (Unités Fourragères Viande)
  
  // Fibres
  ndf: number // % NDF (Neutral Detergent Fiber)
  adf: number // % ADF (Acid Detergent Fiber)
  
  // Minéraux
  calcium: number // g/kg MS
  phosphorus: number // g/kg MS
  magnesium: number // g/kg MS
  potassium: number // g/kg MS
  sodium: number // g/kg MS
  
  // قيمة الإشغال (نظام INRA) - UEL/kg MS (Unité d'Encombrement Lait)
  // كل ما زادت القيمة، كل ما "أشغلت" كرش أكبر لكل كغ (تحد من كمية الاستهلاك الفعلية)
  // مرجعي: 1.00 = دريس متوسط الجودة. التبن ~1.4، السيلاج ~0.9، المركزات ~0.8، المعادن ~0
  fillValue?: number
  
  // Économie
  price: number // Prix par kg MS
  availability: number // kg disponibles
  
  // Métadonnées
  source?: string // Source INRA ou autre
  description?: string // وصف العلف
  notes?: string
  labAnalysis?: boolean // هل من تحليل مخبري أم قيم معتارف عليها
  analysisDate?: string // تاريخ التحليل المخبري
}

export interface RationComponent {
  ingredientId: string
  quantity: number // kg MS par jour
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
  totalNDF: number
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

// ==========================================
// مساعد الذكاء الاصطناعي ومقترحات العليقة / AI Ration Proposal
// ==========================================

export interface ProposedRationComponent {
  ingredientId: string
  ingredientName?: string
  quantity: number // kg MS / jour / tête
}

export interface ProposedRationNutritionalSummary {
  totalDryMatter?: number
  totalUFL?: number
  totalPDI?: number
  totalNDF?: number
  totalCalcium?: number
  totalPhosphorus?: number
  forageRatio?: number
  costPerDay?: number
}

export interface ProposedRation {
  id?: string
  action: "create_ration" | "update_ration"
  rationId?: string
  name: string
  targetGroup: string
  targetType?: "cow" | "group" | "general"
  headCount?: number
  components: ProposedRationComponent[]
  nutritionalSummary?: ProposedRationNutritionalSummary
  warnings: string[]
  recommendations: string[]
  reasoning?: string
  canSave?: boolean
}
