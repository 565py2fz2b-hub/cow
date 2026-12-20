"use client"

import { motion } from "framer-motion"
import { BookOpen, Info, Calculator, TrendingUp, Droplet, Wheat, Beef, CheckCircle2, AlertCircle } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"

export function Guide() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-2"
      >
        <h1 className="text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl flex items-center gap-3">
          <BookOpen className="h-8 w-8 text-green-600" />
          دليل INRA للتغذية / Guide INRA
        </h1>
        <p className="text-gray-600">
          المعايير والقوانين الحسابية المستخدمة في النظام
        </p>
      </motion.div>

      <Tabs defaultValue="intro" className="w-full">
        <TabsList className="grid w-full grid-cols-3 lg:grid-cols-6">
          <TabsTrigger value="intro">مقدمة</TabsTrigger>
          <TabsTrigger value="energy">الطاقة</TabsTrigger>
          <TabsTrigger value="protein">البروتين</TabsTrigger>
          <TabsTrigger value="minerals">المعادن</TabsTrigger>
          <TabsTrigger value="formulas">القوانين</TabsTrigger>
          <TabsTrigger value="examples">أمثلة مرجعية</TabsTrigger>
        </TabsList>

        {/* مقدمة */}
        <TabsContent value="intro" className="space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Info className="h-5 w-5 text-blue-600" />
                  نظام INRA الفرنسي
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-gray-700 leading-relaxed">
                  <strong>INRA (Institut National de la Recherche Agronomique)</strong> هو المعهد الوطني الفرنسي للبحوث الزراعية، 
                  ويعتبر نظامه المرجع العلمي الأول في أوروبا لتغذية المجترات.
                </p>
                <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded">
                  <p className="font-semibold text-blue-900 mb-2">المبادئ الأساسية:</p>
                  <ul className="list-disc list-inside space-y-1 text-blue-800">
                    <li>يعتمد على <strong>UFL</strong> (وحدات العلف للحليب) لقياس الطاقة</li>
                    <li>يستخدم <strong>PDI</strong> (البروتينات القابلة للهضم في الأمعاء)</li>
                    <li>يأخذ بعين الاعتبار <strong>احتياجات الذات + الإنتاج + الحمل + النمو</strong></li>
                    <li>يراعي سعة الاستهلاك وجودة الأعلاف</li>
                  </ul>
                  <p className="mt-3 text-sm text-blue-800">
                    تنبيه منهجي: سقوف حماية الكرش في المحسّن (دبس ≤5%،
                    كسبة قطن ≤15%، نشا ≤28%، نشا سريع التحلل ≤20%،
                    سكريات ≤8%، دهن ≤6%، NDF خشن ≥19% من المادة
                    الجافة) ضوابط تطبيقية قابلة للضبط من الاستشاري،
                    ليست ثوابت منقولة حرفيًا من كتاب INRA. الأساس
                    الحسابي كلاسيكي 1988/2007 ولا يُخلط بقيم
                    INRA 2018 (UFL ‏1760 kcal وPDI الموحّد).
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Wheat className="h-5 w-5 text-green-600" />
                  أنواع الأعلاف والتحاليل
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                    <h4 className="font-semibold text-green-900 mb-2">🔬 مستخدم متقدم</h4>
                    <p className="text-sm text-green-800">
                      إذا كنت تملك <strong>تحاليل مخبرية</strong> لأعلافك، يمكنك إدخال القيم الدقيقة:
                    </p>
                    <ul className="list-disc list-inside text-sm text-green-800 mt-2 space-y-1">
                      <li>المادة الجافة (MS %)</li>
                      <li>البروتين الخام (MAT %)</li>
                      <li>الطاقة (UFL, UFV)</li>
                      <li>الألياف (NDF, ADF)</li>
                      <li>المعادن (Ca, P, Mg)</li>
                    </ul>
                  </div>
                  
                  <div className="bg-amber-50 p-4 rounded-lg border border-amber-200">
                    <h4 className="font-semibold text-amber-900 mb-2">📚 مستخدم عادي</h4>
                    <p className="text-sm text-amber-800">
                      إذا لم تكن لديك تحاليل، استخدم <strong>القيم المعتارف عليها</strong> من جداول INRA المرجعية:
                    </p>
                    <ul className="list-disc list-inside text-sm text-amber-800 mt-2 space-y-1">
                      <li>سيلاج الذرة: 0.92 UFL</li>
                      <li>دريس البرسيم: 0.72 UFL</li>
                      <li>حبوب الذرة: 1.20 UFL</li>
                      <li>كسبة الصويا: 1.15 UFL</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>

        {/* الطاقة */}
        <TabsContent value="energy" className="space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-orange-600" />
                  احتياجات الطاقة (UFL/يوم)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* احتياجات الذات */}
                <div className="border-l-4 border-orange-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">1️⃣ احتياجات الذات (Maintenance)</h4>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    UFL<sub>ذات</sub> = 1.4 + (0.006 × الوزن بالكيلوغرام)
                  </div>
                  <p className="text-sm text-gray-700">
                    <strong>الشرح:</strong> الطاقة اللازمة للحفاظ على الحياة (التنفس، الدورة الدموية، درجة الحرارة).
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    <strong>مثال:</strong> بقرة وزنها 600 كغ → 1.4 + (0.006 × 600) = <strong>5.0 UFL</strong>
                  </p>
                </div>

                {/* احتياجات الإنتاج */}
                <div className="border-l-4 border-blue-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">2️⃣ احتياجات الإنتاج (Production)</h4>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    UFL<sub>إنتاج</sub> = 0.44 × إنتاج الحليب (كغ) × (1 + تصحيح الدهن)
                  </div>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    تصحيح الدهن = (% الدهن - 4) × 0.15
                  </div>
                  <p className="text-sm text-gray-700">
                    <strong>الشرح:</strong> الطاقة اللازمة لإنتاج الحليب، مع تصحيح حسب نسبة الدهن.
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    <strong>مثال:</strong> 30 كغ حليب بدهن 4.5% → 0.44 × 30 × (1 + 0.075) = <strong>14.2 UFL</strong>
                  </p>
                </div>

                {/* احتياجات الحمل */}
                <div className="border-l-4 border-purple-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">3️⃣ احتياجات الحمل (Pregnancy)</h4>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    UFL<sub>حمل</sub> = 1.7 (للشهرين الأخيرين فقط)
                  </div>
                  <p className="text-sm text-gray-700">
                    <strong>الشرح:</strong> طاقة إضافية لنمو الجنين في الثلث الأخير من الحمل (أكثر من 190 يوم).
                  </p>
                </div>

                {/* احتياجات النمو */}
                <div className="border-l-4 border-green-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">4️⃣ احتياجات النمو (Growth)</h4>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    UFL<sub>نمو</sub> = 4.6 × الزيادة الوزنية اليومية (كغ)
                  </div>
                  <p className="text-sm text-gray-700">
                    <strong>الشرح:</strong> للعجلات والبكاكير (أقل من سنتين).
                  </p>
                  <div className="bg-green-50 p-3 rounded text-sm mt-2">
                    <p className="font-semibold mb-1">الزيادة اليومية المستهدفة:</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>0-6 أشهر: 800 غرام/يوم</li>
                      <li>6-12 شهر: 700 غرام/يوم</li>
                      <li>12-24 شهر: 600 غرام/يوم</li>
                    </ul>
                  </div>
                  <p className="text-sm text-gray-600 mt-2">
                    <strong>مثال:</strong> عجلة مستهدف 0.7 كغ/يوم → 4.6 × 0.7 = <strong>3.2 UFL</strong>
                  </p>
                </div>

                {/* المجموع */}
                <div className="bg-gradient-to-r from-orange-100 to-orange-50 p-4 rounded-lg border-2 border-orange-300">
                  <h4 className="font-bold text-orange-900 mb-2">📊 المجموع الكلي</h4>
                  <div className="bg-white p-3 rounded font-mono text-sm">
                    UFL<sub>كلي</sub> = UFL<sub>ذات</sub> + UFL<sub>إنتاج</sub> + UFL<sub>حمل</sub> + UFL<sub>نمو</sub>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>

        {/* البروتين */}
        <TabsContent value="protein" className="space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Beef className="h-5 w-5 text-red-600" />
                  احتياجات البروتين (PDI غرام/يوم)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* احتياجات الذات */}
                <div className="border-l-4 border-red-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">1️⃣ احتياجات الذات (Maintenance)</h4>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    PDI<sub>ذات</sub> = 3.25 × (الوزن)<sup>0.75</sup>
                  </div>
                  <p className="text-sm text-gray-700">
                    <strong>الشرح:</strong> حساب الوزن الأيضي (Metabolic Weight) باستخدام الأس 0.75.
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    <strong>مثال:</strong> بقرة 600 كغ → 3.25 × (600<sup>0.75</sup>) = 3.25 × 108.4 = <strong>352 غرام PDI</strong>
                  </p>
                </div>

                {/* احتياجات الإنتاج */}
                <div className="border-l-4 border-blue-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">2️⃣ احتياجات الإنتاج (Production)</h4>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    PDI<sub>إنتاج</sub> = 48 × إنتاج الحليب (كغ)
                  </div>
                  <p className="text-sm text-gray-700">
                    <strong>الشرح:</strong> 48 غرام PDI لكل كيلوغرام حليب منتج.
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    <strong>مثال:</strong> 30 كغ حليب → 48 × 30 = <strong>1440 غرام PDI</strong>
                  </p>
                </div>

                {/* احتياجات الحمل */}
                <div className="border-l-4 border-purple-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">3️⃣ احتياجات الحمل (Pregnancy)</h4>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    PDI<sub>حمل</sub> = 150 غرام (للشهرين الأخيرين)
                  </div>
                  <p className="text-sm text-gray-700">
                    <strong>الشرح:</strong> بروتين إضافي لنمو الجنين في الثلث الأخير.
                  </p>
                </div>

                {/* احتياجات النمو */}
                <div className="border-l-4 border-green-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">4️⃣ احتياجات النمو (Growth)</h4>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    PDI<sub>نمو</sub> = 270 × الزيادة الوزنية اليومية (كغ)
                  </div>
                  <p className="text-sm text-gray-700">
                    <strong>الشرح:</strong> للعجلات والبكاكير في مرحلة النمو.
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    <strong>مثال:</strong> عجلة 0.7 كغ/يوم → 270 × 0.7 = <strong>189 غرام PDI</strong>
                  </p>
                </div>

                {/* المجموع */}
                <div className="bg-gradient-to-r from-red-100 to-red-50 p-4 rounded-lg border-2 border-red-300">
                  <h4 className="font-bold text-red-900 mb-2">📊 المجموع الكلي</h4>
                  <div className="bg-white p-3 rounded font-mono text-sm">
                    PDI<sub>كلي</sub> = PDI<sub>ذات</sub> + PDI<sub>إنتاج</sub> + PDI<sub>حمل</sub> + PDI<sub>نمو</sub>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>

        {/* المعادن */}
        <TabsContent value="minerals" className="space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Droplet className="h-5 w-5 text-cyan-600" />
                  احتياجات المعادن (غرام/يوم)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* الكالسيوم */}
                <div className="border-l-4 border-cyan-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">🦴 الكالسيوم (Calcium)</h4>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    Ca = (0.04 × الوزن) + (2.5 × الحليب)
                  </div>
                  <p className="text-sm text-gray-700">
                    <strong>للعجلات:</strong> Ca = 0.08 × الوزن
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    <strong>مثال:</strong> بقرة 600 كغ، 30 كغ حليب → (0.04×600) + (2.5×30) = <strong>99 غرام</strong>
                  </p>
                </div>

                {/* الفوسفور */}
                <div className="border-l-4 border-indigo-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">⚗️ الفوسفور (Phosphorus)</h4>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    P = (0.03 × الوزن) + (1.5 × الحليب)
                  </div>
                  <p className="text-sm text-gray-700">
                    <strong>للعجلات:</strong> P = 0.06 × الوزن
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    <strong>مثال:</strong> بقرة 600 كغ، 30 كغ حليب → (0.03×600) + (1.5×30) = <strong>63 غرام</strong>
                  </p>
                </div>

                {/* المغنيسيوم */}
                <div className="border-l-4 border-emerald-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">🧪 المغنيسيوم (Magnesium)</h4>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    Mg = 20 + (0.4 × الحليب)
                  </div>
                  <p className="text-sm text-gray-700">
                    <strong>للعجلات:</strong> Mg = 0.02 × الوزن
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    <strong>مثال:</strong> 30 كغ حليب → 20 + (0.4×30) = <strong>32 غرام</strong>
                  </p>
                </div>

                {/* النسب المثلى */}
                <div className="bg-gradient-to-r from-cyan-100 to-cyan-50 p-4 rounded-lg border-2 border-cyan-300">
                  <h4 className="font-bold text-cyan-900 mb-3">⚖️ النسب المثلى بين المعادن</h4>
                  <div className="grid md:grid-cols-3 gap-3">
                    <div className="bg-white p-3 rounded">
                      <p className="text-sm font-semibold text-gray-700">نسبة Ca:P</p>
                      <p className="text-lg font-bold text-cyan-700">1.5 - 2.5</p>
                      <p className="text-xs text-gray-600">الأمثل: 2.0</p>
                    </div>
                    <div className="bg-white p-3 rounded">
                      <p className="text-sm font-semibold text-gray-700">الحد الأدنى Ca</p>
                      <p className="text-lg font-bold text-cyan-700">40 غ/يوم</p>
                    </div>
                    <div className="bg-white p-3 rounded">
                      <p className="text-sm font-semibold text-gray-700">الحد الأدنى P</p>
                      <p className="text-lg font-bold text-cyan-700">30 غ/يوم</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>

        {/* القوانين الأخرى */}
        <TabsContent value="formulas" className="space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calculator className="h-5 w-5 text-purple-600" />
                  قوانين إضافية
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* سعة الاستهلاك */}
                <div className="border-l-4 border-purple-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">📊 سعة الاستهلاك (Intake Capacity)</h4>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    DMI = (13 + 0.9×الحليب + 0.3×BCS) × (1 - 0.003×عقوبة DIM)
                  </div>
                  <p className="text-sm text-gray-700 mb-2">
                    <strong>للعجلات:</strong> DMI = 2.5% من وزن الجسم
                  </p>
                  <p className="text-sm text-gray-600">
                    <strong>عقوبة DIM:</strong> تطبق في أول 60 يوم من الحلابة (تقليل الاستهلاك)
                  </p>
                </div>

                {/* الألياف */}
                <div className="border-l-4 border-amber-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">🌾 متطلبات الألياف</h4>
                  <div className="grid md:grid-cols-2 gap-3">
                    <div className="bg-amber-50 p-3 rounded">
                      <p className="font-semibold text-sm mb-1">NDF (ألياف محايدة)</p>
                      <p className="text-xs text-gray-600">الحد الأدنى: 32% من MS</p>
                      <p className="text-xs text-gray-600">الحد الأقصى: 45% من MS</p>
                    </div>
                    <div className="bg-amber-50 p-3 rounded">
                      <p className="font-semibold text-sm mb-1">نسبة الأعلاف الخشنة</p>
                      <p className="text-xs text-gray-600">الحد الأدنى: 50%</p>
                      <p className="text-xs text-gray-600">الأمثل: 60%</p>
                    </div>
                  </div>
                </div>

                {/* منحنى الحلابة */}
                <div className="border-l-4 border-pink-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">📈 منحنى الحلابة (Wood&apos;s Curve)</h4>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    Milk = a × DIM<sup>b</sup> × e<sup>(-c×DIM)</sup>
                  </div>
                  <p className="text-sm text-gray-700">
                    حيث: a = 15، b = 0.2، c = 0.004
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    يستخدم للتنبؤ بالإنتاج الحليبي حسب أيام الحلابة
                  </p>
                </div>

                {/* كفاءة التحويل */}
                <div className="border-l-4 border-green-500 pl-4">
                  <h4 className="font-bold text-gray-900 mb-2">⚡ كفاءة التحويل الغذائي</h4>
                  <div className="bg-gray-50 p-3 rounded font-mono text-sm mb-2">
                    FCE = الحليب المنتج (كغ) ÷ المادة الجافة المستهلكة (كغ)
                  </div>
                  <p className="text-sm text-gray-700">
                    <strong>التقييم:</strong>
                  </p>
                  <ul className="text-sm text-gray-600 list-disc list-inside mt-1">
                    <li>ممتاز: FCE &gt; 1.3</li>
                    <li>جيد: 1.0 &lt; FCE &lt; 1.3</li>
                    <li>يحتاج تحسين: FCE &lt; 1.0</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* خلاصات مقرر Nutrition animale */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="bg-gradient-to-r from-teal-50 to-cyan-50 border-teal-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-teal-900">
                  <Wheat className="h-5 w-5" />
                  خلاصات مقرر Nutrition animale / Fermentation ruminale
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-teal-900">
                <p className="text-xs text-teal-700">
                  من مقرر «Nutrition animale (poly gastriques)» للدكتور Elaffifi Mohamed، ESAM 2024/2025.
                </p>
                <div className="bg-white rounded p-3">
                  <p className="font-semibold">الأحماض الدهنية الطيارة AGV ونسبة C2/C3</p>
                  <p>
                    تخمر الكرش ينتج أسيتات C2 (60–70%) وبروبيونات C3 (15–20%)
                    وبيوتيرات C4 (10–15%). نسبة C2/C3 نحو 3.5–4 مع عليقة خشنة
                    وتنخفض إلى 2–2.5 مع المركّزات؛ انخفاضها الشديد علامة تخمر
                    سريع وخطر حماض وهبوط دهن الحليب.
                  </p>
                </div>
                <div className="bg-white rounded p-3">
                  <p className="font-semibold">الانتقال التدريجي على 10 أيام</p>
                  <p>
                    كل تغيير غذائي مفاجئ نحو السكريات/النشا يعرّض الكرش للحماض
                    اللبني قبل تكيف الميكروفلورا. التدرج على 10 أيام (10% إضافية
                    من العليقة الجديدة كل يوم) هو الوقاية العملية — التطبيق يعرض
                    جدول الانتقال في صفحة تكوين العلائق.
                  </p>
                </div>
                <div className="bg-white rounded p-3">
                  <p className="font-semibold">تحلل النشا حسب الحبوب</p>
                  <p>
                    نشا الذرة/السورغو يتحلل في الكرش بنسبة 70–85%، بينما
                    الشعير/القمح/الشوفان نحو 95%. لذلك يفحص التطبيق «النشا
                    المتحلل كرشيًا» بحد عملي 20% من المادة الجافة، لا النشا
                    الكلي وحده.
                  </p>
                </div>
                <div className="bg-white rounded p-3">
                  <p className="font-semibold">الاجترار وشكل الخشن واللعاب</p>
                  <p>
                    الاجترار السليم يحتاج أليافًا فعالة وسائل كرش كافيًا؛ اللعاب
                    (100–200 ل/يوم، pH نحو 8.2) ينظم حموضة الكرش ويعيد تدوير
                    اليوريا. طحن الخشن يقلل الاجترار واللعاب المنظم، فيحذّر
                    التطبيق عند خشن مطحون مع نسبة مركّز عالية.
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* المراجع */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="bg-gradient-to-r from-green-50 to-emerald-50 border-green-200">
              <CardHeader>
                <CardTitle className="text-green-900">📚 المراجع العلمية</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-green-800">
                <p className="font-semibold">المصادر المستخدمة في هذا النظام:</p>
                <ul className="list-disc list-inside space-y-1 text-sm">
                  <li><strong>INRA 2018</strong> - Alimentation des bovins, ovins et caprins</li>
                  <li><strong>NRC 2001</strong> - Nutrient Requirements of Dairy Cattle (7th Edition)</li>
                  <li><strong>Tables INRA 2018</strong> - Valeurs nutritionnelles des aliments</li>
                  <li><strong>Wood (1967)</strong> - Algebraic model of the lactation curve in cattle</li>
                  <li><strong>AFRC 1993</strong> - Energy and protein requirements of ruminants</li>
                </ul>
                <div className="mt-4 pt-4 border-t border-green-300">
                  <p className="text-xs text-green-700">
                    💡 <strong>ملاحظة:</strong> جميع القوانين والمعايير في هذا النظام معتمدة من المراجع العلمية الموثوقة 
                    وتستخدم على نطاق واسع في أوروبا وشمال أفريقيا.
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>

        {/* أمثلة مرجعية */}
        <TabsContent value="examples" className="space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="h-6 w-6 text-blue-600" />
                  أمثلة مرجعية للتحقق من صحة الحسابات
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-700 mb-4">
                  استخدم هذه الأمثلة للتحقق من حسابات النظام وفق معايير INRA الكلاسيكية (1988/2007) المعتمدة حاليًا.
                  يمكنك إدخال نفس البيانات في النظام ومقارنة النتائج.
                </p>
              </CardContent>
            </Card>
          </motion.div>

          {/* المثال 1: بقرة هولشتاين في ذروة الإنتاج */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="border-2 border-orange-300">
              <CardHeader className="bg-orange-50">
                <CardTitle className="flex items-center gap-2 text-orange-900">
                  <TrendingUp className="h-5 w-5" />
                  مثال 1: بقرة هولشتاين في مرحلة الإنتاج العالي
                  <Badge variant="default" className="ml-auto">Week 8 of Lactation</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6 pt-6">
                {/* معطيات الحالة */}
                <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded">
                  <h4 className="font-bold text-blue-900 mb-3 flex items-center gap-2">
                    📋 معطيات الحالة (The Data)
                  </h4>
                  <div className="grid md:grid-cols-2 gap-4 text-sm">
                    <div className="space-y-2">
                      <p><strong>السلالة:</strong> Holstein / هولشتاين</p>
                      <p><strong>الوزن الحي (BW):</strong> 650 كغ</p>
                      <p><strong>إنتاج الحليب اليومي (MY):</strong> 42 كغ/يوم</p>
                      <p><strong>نسبة الدسم:</strong> 3.8%</p>
                    </div>
                    <div className="space-y-2">
                      <p><strong>مرحلة الحلابة:</strong> الأسبوع 8 (56 يوم)</p>
                      <p><strong>تغير الوزن:</strong> -0.5 كغ/يوم (فقدان وزن)</p>
                      <p><strong>كثافة الطاقة المتاحة:</strong> 1.65 Mcal/kg MS</p>
                      <p><strong>حالة الجسم (BCS):</strong> 2.5 (تقديري)</p>
                    </div>
                  </div>
                </div>

                {/* الحسابات المطلوبة */}
                <div>
                  <h4 className="font-bold text-gray-900 mb-3">🧮 الحسابات المطلوبة:</h4>
                  
                  {/* 1. احتياجات الطاقة */}
                  <div className="space-y-4">
                    <div className="bg-gray-50 p-4 rounded border border-gray-200">
                      <h5 className="font-semibold text-gray-800 mb-2">1️⃣ احتياجات الطاقة (UFL/يوم)</h5>
                      
                      {/* احتياجات الذات */}
                      <div className="ml-4 space-y-2">
                        <div>
                          <p className="text-sm font-medium text-gray-700">أ) احتياجات الذات (Maintenance):</p>
                          <div className="bg-white p-3 rounded mt-1 font-mono text-sm">
                            UFL<sub>m</sub> = 1.4 + (0.006 × 650) = 1.4 + 3.9 = <strong className="text-orange-600">5.3 UFL</strong>
                          </div>
                        </div>

                        {/* احتياجات الإنتاج */}
                        <div>
                          <p className="text-sm font-medium text-gray-700">ب) احتياجات الإنتاج (Production):</p>
                          <div className="bg-white p-3 rounded mt-1 space-y-1">
                            <p className="font-mono text-sm">تصحيح الدهن = (3.8 - 4.0) × 0.15 = -0.03</p>
                            <p className="font-mono text-sm">UFL<sub>p</sub> = 0.44 × 42 × (1 - 0.03) = 0.44 × 42 × 0.97</p>
                            <p className="font-mono text-sm">UFL<sub>p</sub> = <strong className="text-orange-600">17.93 UFL</strong></p>
                          </div>
                        </div>

                        {/* تعديل لفقدان الوزن */}
                        <div>
                          <p className="text-sm font-medium text-gray-700">ج) تعديل لفقدان الوزن (-0.5 كغ/يوم):</p>
                          <div className="bg-white p-3 rounded mt-1 space-y-1">
                            <p className="font-mono text-sm">فقدان 0.5 كغ/يوم يوفر حوالي: 0.5 × 3.5 = 1.75 UFL</p>
                            <p className="text-xs text-gray-600 mt-1">
                              (كل كغ من احتياطات الجسم = حوالي 3.5 UFL)
                            </p>
                          </div>
                        </div>

                        {/* المجموع */}
                        <div className="bg-gradient-to-r from-orange-100 to-orange-50 p-3 rounded border-2 border-orange-300">
                          <p className="font-semibold text-orange-900">المجموع الكلي:</p>
                          <div className="font-mono text-sm mt-1">
                            UFL<sub>total</sub> = 5.3 + 17.93 - 1.75 = <strong className="text-orange-600 text-lg">21.48 UFL/يوم</strong>
                          </div>
                          <p className="text-xs text-orange-700 mt-2">
                            ⚠️ البقرة تستهلك احتياطاتها لتعويض النقص الطاقي (ميزان طاقي سالب)
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* 2. سعة الاستهلاك */}
                    <div className="bg-gray-50 p-4 rounded border border-gray-200">
                      <h5 className="font-semibold text-gray-800 mb-2">2️⃣ سعة الاستهلاك (Intake Capacity)</h5>
                      <div className="ml-4 space-y-2">
                        <div className="bg-white p-3 rounded font-mono text-sm space-y-1">
                          <p>DMI = (13 + 0.9×42 + 0.3×2.5) × (1 - 0.003×(60-56))</p>
                          <p>DMI = (13 + 37.8 + 0.75) × (1 - 0.012)</p>
                          <p>DMI = 51.55 × 0.988</p>
                          <p>DMI = <strong className="text-blue-600 text-lg">50.93 كغ MS/يوم</strong></p>
                        </div>
                        <div className="bg-blue-50 p-2 rounded text-xs text-blue-800">
                          💡 عقوبة DIM قليلة لأن البقرة في الأسبوع 8 (قريبة من 60 يوم)
                        </div>
                      </div>
                    </div>

                    {/* 3. احتياجات البروتين */}
                    <div className="bg-gray-50 p-4 rounded border border-gray-200">
                      <h5 className="font-semibold text-gray-800 mb-2">3️⃣ احتياجات البروتين (PDI غرام/يوم)</h5>
                      <div className="ml-4 space-y-2">
                        <div>
                          <p className="text-sm font-medium text-gray-700">أ) احتياجات الذات:</p>
                          <div className="bg-white p-3 rounded mt-1 font-mono text-sm">
                            PDI<sub>m</sub> = 3.25 × (650)<sup>0.75</sup> = 3.25 × 116.9 = <strong className="text-red-600">380 g</strong>
                          </div>
                        </div>

                        <div>
                          <p className="text-sm font-medium text-gray-700">ب) احتياجات الإنتاج:</p>
                          <div className="bg-white p-3 rounded mt-1 font-mono text-sm">
                            PDI<sub>p</sub> = 48 × 42 = <strong className="text-red-600">2016 g</strong>
                          </div>
                        </div>

                        <div className="bg-gradient-to-r from-red-100 to-red-50 p-3 rounded border-2 border-red-300">
                          <p className="font-semibold text-red-900">المجموع الكلي:</p>
                          <div className="font-mono text-sm mt-1">
                            PDI<sub>total</sub> = 380 + 2016 = <strong className="text-red-600 text-lg">2396 g PDI/يوم</strong>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 4. التحقق من التوازن */}
                    <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-4 rounded border-2 border-green-300">
                      <h5 className="font-bold text-green-900 mb-3 flex items-center gap-2">
                        <CheckCircle2 className="h-5 w-5" />
                        4️⃣ التحقق من صحة النتائج
                      </h5>
                      <div className="space-y-3 text-sm">
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="font-semibold">الطاقة المطلوبة: 21.48 UFL/يوم</p>
                            <p className="text-xs text-gray-700">
                              مع كثافة 1.65 Mcal/kg (≈ 1.0 UFL/kg) → يحتاج حوالي 21.5 كغ MS من المركزات العالية
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="font-semibold">سعة الاستهلاك: 50.93 كغ MS</p>
                            <p className="text-xs text-gray-700">
                              كافية لتغطية الاحتياجات إذا كانت العليقة متوازنة
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="font-semibold">البروتين المطلوب: 2396 g PDI</p>
                            <p className="text-xs text-gray-700">
                              يحتاج حوالي 47 g PDI/kg MS (2396÷50.93) - يحتاج مصادر بروتين عالية
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="font-semibold text-amber-900">تحذير: ميزان طاقي سالب</p>
                            <p className="text-xs text-amber-800">
                              البقرة تفقد وزن (-0.5 كغ/يوم) - هذا طبيعي في بداية الحلابة لكن يجب مراقبته
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* توصيات */}
                <div className="bg-indigo-50 border-l-4 border-indigo-500 p-4 rounded">
                  <h4 className="font-bold text-indigo-900 mb-3">💡 توصيات تغذوية:</h4>
                  <ul className="space-y-2 text-sm text-indigo-800">
                    <li className="flex items-start gap-2">
                      <span className="text-indigo-600">•</span>
                      <span>زيادة المركزات الطاقية تدريجياً (ذرة، شعير) للحد من فقدان الوزن</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-indigo-600">•</span>
                      <span>إضافة كسبة صويا 48% (حوالي 3-4 كغ) لتغطية احتياجات البروتين</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-indigo-600">•</span>
                      <span>النظر في إضافة دهون محمية (300-500 غ) لزيادة كثافة الطاقة</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-indigo-600">•</span>
                      <span>مراقبة حالة الجسم أسبوعياً - الهدف: عدم فقدان أكثر من 0.5 نقطة BCS</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-indigo-600">•</span>
                      <span>فحص الكيتوز (فحص البول) مرة أسبوعياً في هذه المرحلة الحرجة</span>
                    </li>
                  </ul>
                </div>

                {/* كيفية اختبار هذا المثال */}
                <div className="bg-purple-50 border border-purple-200 p-4 rounded">
                  <h4 className="font-bold text-purple-900 mb-3">🧪 كيفية اختبار هذا المثال في النظام:</h4>
                  <ol className="space-y-2 text-sm text-purple-800 list-decimal list-inside">
                    <li>اذهب إلى صفحة &quot;إدارة القطيع&quot; وأضف بقرة بالمواصفات المذكورة أعلاه</li>
                    <li>انتقل إلى &quot;صياغة العلائق&quot; واختر هذه البقرة</li>
                    <li>انظر إلى &quot;الاحتياجات المحسوبة&quot; وقارنها مع النتائج أعلاه</li>
                    <li>يجب أن تكون النتائج مطابقة تقريباً (±2%)</li>
                  </ol>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* ملاحظة نهائية */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="bg-gradient-to-r from-amber-50 to-yellow-50 border-amber-200">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <Info className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-900">
                    <p className="font-semibold mb-2">📌 ملاحظات مهمة:</p>
                    <ul className="space-y-1 text-amber-800">
                      <li>• هذا المثال يستخدم معايير INRA الكلاسيكية المعتمدة في التطبيق</li>
                      <li>• الفروقات البسيطة (±2%) طبيعية بسبب التقريبات الحسابية</li>
                      <li>• يمكنك إضافة أمثلة أخرى لحالات مختلفة (عجلات، أبقار جافة، إلخ)</li>
                      <li>• استخدم هذه الأمثلة كمرجع عند الشك في صحة الحسابات</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
