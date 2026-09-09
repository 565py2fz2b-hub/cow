// مكتبة القوالب الجاهزة (فورمولات) لخلطات الأعلاف المركبة
// كل قالب يمثل وصفة خلط لدفعة بكمية مرجعية (بالكيلوغرام) موزعة على نسب مئوية
// عند تطبيق القالب، تُحوَّل النسب إلى كميات فعلية حسب الكمية الإجمالية التي يحددها المستخدم

export interface FormulaTemplateItem {
  name: string // اسم المكون - يُستخدم للمطابقة مع مكتبة الأعلاف أو لإنشاء علف جديد
  percentage: number // % من الخلطة
  type: "forage" | "concentrate" | "mineral" | "supplement"
  defaultDryMatter?: number // % مادة جافة افتراضية (إن لم يوجد العلف بالمكتبة)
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

export const formulaTemplates: FormulaTemplate[] = [
  {
    id: "ovin-bovin-semoule-800v",
    code: "05",
    name: "OVIN/BOVIN SEMOULE 800v",
    nameAr: "خلطة تسمين أغنام / أبقار - سميد 800v",
    category: "تسمين / Engraissement",
    totalKg: 1000,
    items: [
      { name: "Maïs", percentage: 63.0, type: "concentrate", defaultDryMatter: 86 },
      { name: "Soja", percentage: 16.2, type: "concentrate", defaultDryMatter: 88 },
      { name: "Son de blé", percentage: 9.0, type: "concentrate", defaultDryMatter: 88 },
      { name: "Recyclage", percentage: 5.0, type: "concentrate", defaultDryMatter: 88 },
      { name: "Calcaire", percentage: 2.9, type: "mineral", defaultDryMatter: 99 },
      { name: "Prémix Engraissement Ovin/Bovin", percentage: 1.0, type: "supplement", defaultDryMatter: 99 },
      { name: "Phosphate", percentage: 0.5, type: "mineral", defaultDryMatter: 99 },
      { name: "Sel", percentage: 0.6, type: "mineral", defaultDryMatter: 99 },
      { name: "Huile de soja", percentage: 1.8, type: "concentrate", defaultDryMatter: 99 },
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
