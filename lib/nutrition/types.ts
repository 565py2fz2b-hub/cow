import type { NutritionNeeds } from "@/types"
import type { AllotmentAnalysis } from "./group-allotment"

export type { AllotmentAnalysis }

export interface RationValidationResult {
  totalDM: number
  totalUFL: number
  totalPDI: number
  totalNDF: number
  totalCalcium: number
  totalPhosphorus: number
  totalMagnesium: number
  // صوديوم العليقة الفعلي (غ/يوم، مجموع quantity×sodium)
  totalSodium: number
  // ماء شرب فعلي (لتر/يوم للمجموعة، Murphy 1983) من DMI
  // العليقة الفعلي وصوديومها الفعلي — بخلاف تقدير بطاقة
  // الاحتياجات الافتراضي (Na ‏0.2% MS)
  waterLiters: number
  // ماء جافة Holter & Urban 1992 (لتر/رأس/يوم) للمقارنة
  // عندما تكون كل المستهدفات جافة/عجلة عشار؛ null لغيرها.
  // Murphy يبقى الرقم المعتمد في waterLiters.
  dryCowWaterLitersPerHead: number | null
  // bilan PDIN/PDIE (Agabriel 2007): PDIE هو totalPDI، وPDIN
  // null عند غياب pdin عن أي مكوّن مستعمل (فحص ناقص مصرّح به)
  totalPDIN: number | null
  totalPDIE: number
  limitingProtein: number | null
  limitingProteinSource: "PDIN" | "PDIE" | null
  pdinBalance: number | null
  // apports Ca_abs/P_abs: null عند غياب البيانات الامتصاصية
  totalCalciumAbsorbable: number | null
  totalPhosphorusAbsorbable: number | null
  absorbableMineralNeeds: {
    calciumAbsorbable: number
    phosphorusAbsorbable: number
  }
  calciumAbsorbableBalance: number | null
  phosphorusAbsorbableBalance: number | null
  // الاستبدال: سعة الخشن بعد إزاحة المركّز ومعامل Sg المستعمل
  forageCapacityKg: number
  substitutionRate: number
  foragePercent: number
  // قيود مكوّنات/مغذيات (% من MS العليقة): النشا/السكريات/الدهن
  // null عند غياب الحقل عن أي مكوّن مستعمل (فحص ناقص مصرّح به)
  starchPercent: number | null
  // نشا متحلل كرشيًا % MS (نشا × معامل تحلل الحبة)؛ null
  // عند غياب النشا أو معامل التحلل عن مكوّن مستعمل
  rumenDegradableStarchPercent: number | null
  // خشن مطحون % من MS العليقة ومركّز % MS (فحص الاجترار)
  groundForagePercent: number
  concentratePercent: number
  sugarsPercent: number | null
  etherExtractPercent: number | null
  forageNdfPercent: number
  molassesPercent: number
  cottonseedPercent: number
  saltPercent: number
  // كميات الملح/البريمكس kg MS في العليقة (فحص أساسيات
  // الحلوب والتحضير للولادة بالغرام/رأس)
  saltKg: number
  premixKg: number
  hasPremix: boolean
  // تركيز Mg في العليقة % MS (سقف الحذر 0.50% لحكم التوازن)
  magnesiumPercent: number
  energyDensity: number
  proteinDensity: number
  energyNeeds: NutritionNeeds
  proteinNeeds: NutritionNeeds
  mineralNeeds: {
    calcium: number
    phosphorus: number
    magnesium: number
  }
  intakeCapacity: number
  intakeCapacityUEL: number
  dietFillValue: number
  energyBalance: number
  proteinBalance: number
  calciumBalance: number
  phosphorusBalance: number
  magnesiumBalance: number
  // Ca:P على الأساس الإجمالي صراحة، والممتص منفصل
  calciumToPhosphorus: number
  calciumToPhosphorusBasis: "total"
  calciumToPhosphorusAbsorbable: number | null
  // بوتاسيوم العليقة الفعلي وتنبيه تضاد K×Mg فوق 2% DM
  totalPotassium: number
  potassiumPercent: number
  // تغطية بيانات الكرش من DM لكل مؤشر + حدود دنيا
  // معروفة (الناقص لا يُعامل صفرًا؛ المعروف حد أدنى)
  rumenCoverage: {
    pdinPercent: number
    starchPercent: number
    rumenDegradableStarchPercent: number
    sugarsPercent: number
    etherExtractPercent: number
    forageNdfPercent: number
  }
  rumenLowerBounds: {
    pdinGrams: number
    starchPercent: number
    rumenDegradableStarchPercent: number
    sugarsPercent: number
    etherExtractPercent: number
  }
  headCount: number
  averagePerHead: {
    dryMatter: number
    energy: number
    protein: number
    calcium: number
    phosphorus: number
    magnesium: number
    calciumAbsorbable: number | null
    phosphorusAbsorbable: number | null
    pdin: number | null
    intakeCapacity: number
    rationCost: number
    // ماء شرب فعلي للرأس (لتر/يوم)
    waterLiters: number
  }
  allotmentAnalysis: AllotmentAnalysis
  targetContainsOnlyCloseUpAnimals: boolean
  rationCost: number
  isBalanced: boolean
  // حكم العرض الموحد: متوازنة بالكامل، أو أفضل ممكن ضمن
  // السعة بعجز طاقة حرج (عجز متبقٍّ >3.5 UFL/رأس أو
  // طاقة <−5% مقابل الإجمالي قبل أي خصم — تعبئة تقديرية
  // أو ائتمان ΔBW سالب صريح بمعيار واحد)، أو غير
  // متوازنة. isBalanced يبقى حكم قيود التركيب مقابل
  // الصافي، وverdict ما يُعرض للمربي حتى لا تظهر عليقة
  // بعجز حرج «متوازنة» لمجرد أن الخصم كان تلقائيًا.
  verdict: "balanced" | "balanced_provisional" | "critical_deficit" | "unbalanced"
  verdictLabel: string
  criticalEnergyDeficit: boolean
  // ائتمان فقد وزن صريح ΔBW<0 (UFL للمجموعة) داخل
  // الإجمالي قبل الخصم، لتوحيد معيار الحكم مع التعبئة
  explicitWeightLossCreditUfl: number
  // أسباب رفض حكم التوازن صراحة (فارغة عند التوازن):
  // كل قيد فرعي ساقط بقيمته وحدّه، حتى لا يظهر «غير
  // متوازنة» دون سبب قابل للتدقيق بجانب الحكم
  balanceReasons: string[]
  // تعبئة تقديرية بداية الإدرار: الاحتياج قبل خصمها
  // (gross)، أقصاها المسموح، والعجز المتبقي الفعلي بعد
  // العليقة لكل رأس — التعبئة عجز متبقٍّ لا خصم مسبق
  grossEnergyNeed: number
  // توازن الطاقة مقابل الإجمالي قبل التعبئة % — هو الرقم
  // المعروض عند وجود تعبئة تقديرية (Amal: ‏−7.8% من
  // الإجمالي لا +20% مقابل الصافي المربكة للمربي)؛ بلا
  // تعبئة يساوي energyBalance
  energyBalanceVsGrossPercent: number
  maxMobilisationUfl: number
  residualMobilisationUflPerHead: number
  // توزيع عليقة المجموعة على أفرادها (حصة رأس واحدة):
  // أدنى/أعلى توازن طاقة وبروتين فردي — التجميع على
  // المتوسط يجوّع القمة، وعامل القيادة يخففه؛ null لفردي
  groupDistribution: {
    minEnergyBalancePercent: number
    maxEnergyBalancePercent: number
    minProteinBalancePercent: number
    maxProteinBalancePercent: number
    lowestCowLabel: string
    highestCowLabel: string
  } | null
  // إنذارات سريرية/إدارية فقط (SARA، كيتوز، تجفيف، برد…)
  warnings: string[]
  // إشعارات جودة بيانات المكتبة (PDIN/Ca_abs/DCAD/نشا
  // مفقودة) منفصلة هادئة قابلة للطي في الواجهة — لا
  // تُغرق الإنذارات السريرية؛ الحرج منها فقط (DCAD
  // Close-up، نشا عند SARA) يبقى في warnings بالأحمر
  dataQualityNotices: string[]
  recommendations: string[]
}
