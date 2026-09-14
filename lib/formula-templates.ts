// مكتبة القوالب الجاهزة (فورمولات) لخلطات الأعلاف المركبة
// كل قالب يمثل وصفة خلط لدفعة بكمية مرجعية (بالكيلوغرام) موزعة على نسب مئوية
// عند تطبيق القالب، تُحوَّل النسب إلى كميات فعلية حسب الكمية الإجمالية التي يحددها المستخدم

export interface FormulaTemplateItem {
  name: string // اسم المكون - يُستخدم للمطابقة مع مكتبة الأعلاف أو لإنشاء علف جديد
  percentage: number // % من الخلطة
  type: "forage" | "concentrate" | "mineral" | "supplement"
  defaultDryMatter?: number // % مادة جافة
  defaultCrudeProtein?: number // % MAT
  defaultDigestibleProtein?: number // g PDI/kg MS
  defaultUfl?: number // UFL/kg MS
  defaultUfv?: number // UFV/kg MS
  defaultNdf?: number // % NDF
  defaultAdf?: number // % ADF
  defaultCalcium?: number // g/kg MS
  defaultPhosphorus?: number // g/kg MS
  defaultMagnesium?: number // g/kg MS
  defaultPotassium?: number // g/kg MS
  defaultSodium?: number // g/kg MS
  defaultFillValue?: number // قيمة الإشغال UEL/kg MS (نظام INRA)
  note?: string // ملاحظة حول موثوقية القيم (منتج تجاري، تقدير...)
}

export interface FormulaTemplate {
  id: string
  code: string // رقم القالب كما يظهر بجهاز الخلط
  name: string // الاسم الأصلي (فرنسي/كما هو بالمصدر)
  nameAr: string // الاسم بالعربية
  category: string
  totalKg: number // الكمية المرجعية للدفعة (كغ)
  items: FormulaTemplateItem[]
}

// القيم أدناه مأخوذة من جداول INRA (2018 / مراجع تركيب الأعلاف الفرنسية الشائعة)
// باستثناء "Recyclage" (تقدير تقريبي - يختلف حسب مصدره الفعلي)
// و"Prémix" (منتج تجاري، تركيبته تعتمد على الشركة المصنّعة - راجع البطاقة الفنية)
export const formulaTemplates: FormulaTemplate[] = [
  {
    id: "ovin-bovin-semoule-800v",
    code: "05",
    name: "OVIN/BOVIN SEMOULE 800v",
    nameAr: "خلطة تسمين أغنام / أبقار - سميد 800v",
    category: "تسمين / Engraissement",
    totalKg: 1000,
    items: [
      {
        name: "Maïs",
        percentage: 63.0,
        type: "concentrate",
        defaultDryMatter: 86,
        defaultCrudeProtein: 8.5,
        defaultDigestibleProtein: 96,
        defaultUfl: 1.10,
        defaultUfv: 1.09,
        defaultNdf: 11,
        defaultAdf: 3,
        defaultCalcium: 0.3,
        defaultPhosphorus: 3.0,
        defaultMagnesium: 1.2,
        defaultPotassium: 4.0,
        defaultSodium: 0.1,
        defaultFillValue: 0.75,
      },
      {
        name: "Soja",
        percentage: 16.2,
        type: "concentrate",
        defaultDryMatter: 89,
        defaultCrudeProtein: 50,
        defaultDigestibleProtein: 235,
        defaultUfl: 1.05,
        defaultUfv: 1.02,
        defaultNdf: 14,
        defaultAdf: 8,
        defaultCalcium: 3.3,
        defaultPhosphorus: 6.9,
        defaultMagnesium: 2.9,
        defaultPotassium: 21,
        defaultSodium: 0.3,
        defaultFillValue: 0.8,
        note: "قيم تقريبية لتوريتو صويا 48% بروتين (Tourteau de soja 48) - تأكد من نوع الصويا المستخدم فعلياً (كسبة/حبوب كاملة)",
      },
      {
        name: "Son de blé",
        percentage: 9.0,
        type: "concentrate",
        defaultDryMatter: 88,
        defaultCrudeProtein: 15.5,
        defaultDigestibleProtein: 88,
        defaultUfl: 0.82,
        defaultUfv: 0.77,
        defaultNdf: 43,
        defaultAdf: 13,
        defaultCalcium: 1.3,
        defaultPhosphorus: 11.5,
        defaultMagnesium: 5.5,
        defaultPotassium: 13.5,
        defaultSodium: 0.05,
        defaultFillValue: 0.95,
      },
      {
        name: "Recyclage",
        percentage: 5.0,
        type: "concentrate",
        defaultDryMatter: 88,
        defaultCrudeProtein: 11,
        defaultDigestibleProtein: 90,
        defaultUfl: 1.10,
        defaultUfv: 1.07,
        defaultNdf: 8,
        defaultAdf: 2,
        defaultCalcium: 0.5,
        defaultPhosphorus: 2.5,
        defaultMagnesium: 0.8,
        defaultPotassium: 3.0,
        defaultSodium: 3.0,
        defaultFillValue: 0.85,
        note: "⚠️ 'Recyclage' ليس صنفاً موحداً بجداول INRA (يفترض هنا فضلات مخبز/خبز يابس) - راجع القيم حسب مصدره الفعلي بمصنعك",
      },
      {
        name: "Calcaire",
        percentage: 2.9,
        type: "mineral",
        defaultDryMatter: 99,
        defaultCrudeProtein: 0,
        defaultDigestibleProtein: 0,
        defaultUfl: 0,
        defaultUfv: 0,
        defaultNdf: 0,
        defaultAdf: 0,
        defaultCalcium: 380,
        defaultPhosphorus: 0.5,
        defaultMagnesium: 5,
        defaultPotassium: 0,
        defaultSodium: 0,
        defaultFillValue: 0.02,
      },
      {
        name: "Prémix Engraissement Ovin/Bovin",
        percentage: 1.0,
        type: "supplement",
        defaultDryMatter: 99,
        defaultCrudeProtein: 0,
        defaultDigestibleProtein: 0,
        defaultUfl: 0,
        defaultUfv: 0,
        defaultNdf: 0,
        defaultAdf: 0,
        defaultCalcium: 0,
        defaultPhosphorus: 0,
        defaultMagnesium: 0,
        defaultPotassium: 0,
        defaultSodium: 0,
        defaultFillValue: 0.05,
        note: "⚠️ منتج تجاري (بريميكس فيتامينات/معادن) - لا توجد قيمة INRA موحدة له. اكتب القيم من البطاقة الفنية (fiche technique) المطبوعة على عبوة المنتج الذي تشتريه فعلياً",
      },
      {
        name: "Phosphate",
        percentage: 0.5,
        type: "mineral",
        defaultDryMatter: 99,
        defaultCrudeProtein: 0,
        defaultDigestibleProtein: 0,
        defaultUfl: 0,
        defaultUfv: 0,
        defaultNdf: 0,
        defaultAdf: 0,
        defaultCalcium: 230,
        defaultPhosphorus: 180,
        defaultMagnesium: 0,
        defaultPotassium: 0,
        defaultSodium: 0,
        defaultFillValue: 0.02,
        note: "قيم تقريبية لفوسفات ثنائي الكالسيوم (DCP 18/23) - تحقق من نسبة Ca/P المكتوبة على عبوتك (تختلف حسب نوع الفوسفات)",
      },
      {
        name: "Sel",
        percentage: 0.6,
        type: "mineral",
        defaultDryMatter: 99,
        defaultCrudeProtein: 0,
        defaultDigestibleProtein: 0,
        defaultUfl: 0,
        defaultUfv: 0,
        defaultNdf: 0,
        defaultAdf: 0,
        defaultCalcium: 0,
        defaultPhosphorus: 0,
        defaultMagnesium: 0,
        defaultPotassium: 0,
        defaultSodium: 393,
        defaultFillValue: 0.02,
      },
      {
        name: "Huile de soja",
        percentage: 1.8,
        type: "concentrate",
        defaultDryMatter: 99.9,
        defaultCrudeProtein: 0,
        defaultDigestibleProtein: 0,
        defaultUfl: 2.75,
        defaultUfv: 2.60,
        defaultNdf: 0,
        defaultAdf: 0,
        defaultCalcium: 0,
        defaultPhosphorus: 0,
        defaultMagnesium: 0,
        defaultPotassium: 0,
        defaultSodium: 0,
        defaultFillValue: 0.1,
      },
    ],
  },
]

// إزالة التشكيل/اللكنات الفرنسية وتوحيد الأحرف لمطابقة أدق بين الأسماء
export function normalizeFeedName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}
