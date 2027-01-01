// ==========================================
// مكتبة الأعلاف الافتراضية (قيم INRA مرجعية غير مربوطة برموز جداول 2018 + تحاليل مخبرية)
// DEFAULT FEED LIBRARY (INRA reference values + Lab Analysis)
// الأساس الكلاسيكي 1988/2007 (Tables INRA/Agabriel) لا نموذج 2018
// التفاعلي — انظر README. حقول starch/sugars/etherExtract (% MS)
// متوسطات Feedipedia (INRAE/CIRAD/AFZ/FAO) حيث توفرت: ذرة نشا
// ~73، شعير 59.7/سكريات 2.8/دهن 2.0، قمح 69.1/3.2/1.7، صويا
// 5.7/9.2/1.8، كولزا 6.3/10.5/2.4، قطن سكريات 5.2/دهن 3.0،
// نخالة قمح 23.1/7.2/3.9، لب بنجر 0.5/5.2/0.5، دبس قصب
// سكريات 64.1/دهن 1.0. غياب الحقل = غير معروف لا صفر.
// حقول pdin/calciumAbsorbable/phosphorusAbsorbable/chloride/sulfur
// (كلها g/kg MS) مملوءة فقط حيث وُجد مدخل منشور مطابق في جداول
// INRA-CIRAD-AFZ (feedtables.com، قيم على أساس المادة الجافة):
// PDIN وفق INRA 2007، وCa_abs/P_abs للمجترات، وCl/S من العناصر
// المعدنية. اسم المدخل المنشور مكتوب بجانب كل قيمة pdin. تنبيه:
// digestibleProtein الحالية ليست بالضرورة PDIE للمدخل نفسه، ولم
// تُغيَّر هنا. ما بقي غائبًا = غير معروف (لا صفر) ويُوسم ناقصًا في
// الواجهة: Cl/S/Ca_abs/P_abs للأعلاف الخشنة f1–f5 (feedtables لا
// تشمل الخشنات أصلًا وFeedipedia لا تنشر Cl/S لها؛ مصادر Cl البديلة
// متضاربة حتى 13 ضعفًا فلا تُدخل كقيم افتراضية — DCAD يبقى غير
// محسوب صراحة حتى تحليل مخبري)، رجيع الكسكس c12 (تركيبه
// لا يطابق Wheat middlings المنشور)، الدهن المحمي c14 والخميرة
// الحية s1 (منتجان خاصان لا مدخل مطابق)، CMV m1/m2 والبريمكس m7
// (خلطات عامة بلا تركيب منشور)، وكل مداخل *_lab (تحاليل لم تُقَس
// فيها هذه العناصر فلا تُملأ بقيم جدولية). K/Na موجودة في الكل.
// أصفار بنيوية (PR #26، مرجع فيزيولوجيا 2026): المكونات المعدنية
// النقية/الخلطات المعدنية (m1–m7) وبيكربونات الصوديوم (s2) لا تحوي
// نشا/سكريات/دهنًا بتركيبها المعلن فتُسجَّل 0 صراحة بدل «ناقص»،
// والدهن المحمي (c14، صابون كالسيوم دهني) بلا آزوت/كلور/كبريت
// تركيبيًا: pdin=0 وchloride=0 وsulfur=0 (نشاه/سكرياته 0 أصلًا).
// قيم Na/Cl للملح وNa للبيكربونات وCa للحجر الجيري وMg للمغنيسيا
// القائمة قيم جداول أعلاف لمنتجات تجارية، لا تُستبدل بستوكيومترية
// نقية أعلى (NaCl نقي 393/607). نقص Cl/S/PDIN/Ca_abs في CMV
// والبريمكس والسيلاج نقص حقيقي يبقى فارغًا ومصعّدًا في Close-up.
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
    crudeProtein: 6.9,
    digestibleProtein: 65, // PDIE INRA 2007 (كانت 45 ≈ PDIN خطأً)
    pdin: 42, // INRA 2007 "Ensilage de maïs"
    starch: 29.1, // Feedipedia "Maize silage, dry matter 30-35%" % MS
    ufl: 0.90,
    ufv: 0.90,
    ndf: 42,
    adf: 23,
    calcium: 2.5,
    phosphorus: 2.0,
    magnesium: 1.5,
    potassium: 10,
    sodium: 0.3,
    fillValue: 0.85, // قيمة الإشغال UEL/kg MS
    price: 0.08,
    availability: 10000,
    source: "Tables INRA 2007",
    sourceBasis: "UFL/PDIN/PDIE/CP: مدخل INRA 2007 \"Ensilage de maïs\" (0.90/42/65، CP 69 غ/كغ MS)؛ نشا 29.1% Feedipedia \"Maize silage, dry matter 30-35%\". Cl/S/Ca_abs/P_abs غير منشورة للخشنات — DCAD يحتاج تحليل مخبر. انظر SYSTEM_BASIS.md",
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
    fillValue: 0.85, // قيمة الإشغال UEL/kg MS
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
    crudeProtein: 13.4,
    digestibleProtein: 71,
    pdin: 82, // متوسط سيلاجات عشب محسوب INRA 2007 (Seenovia)
    ufl: 0.85,
    ufv: 0.82,
    ndf: 50,
    adf: 28,
    calcium: 5.5,
    phosphorus: 3.5,
    magnesium: 2.0,
    potassium: 28,
    sodium: 1.0,
    fillValue: 1.0, // قيمة الإشغال UEL/kg MS
    price: 0.06,
    availability: 8000,
    source: "INRA 2007 (moyenne documentée)",
    sourceBasis: "UFL/PDIN/PDIE/CP: متوسط سيلاجات عشب تقليدية محسوب بقيم INRA 2007 (0.85/82/71، CP 134 غ/كغ MS، دراسة Seenovia Pays de la Loire 2017-2020) — متوسط موثق لا مدخل جدول حرفي. Cl/S/نشا غير منشورة — DCAD يحتاج تحليل مخبر. انظر SYSTEM_BASIS.md",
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
    fillValue: 1.0, // قيمة الإشغال UEL/kg MS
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
    crudeProtein: 19.3,
    digestibleProtein: 68, // PDIE INRA 2007 FE 5140 (كانت 100 بلا مصدر)
    pdin: 118, // INRA 2007 FE 5140
    ufl: 0.74,
    ufv: 0.74,
    ndf: 40,
    adf: 30,
    calcium: 16.0,
    phosphorus: 3.0,
    magnesium: 3.5,
    potassium: 32,
    sodium: 0.8,
    fillValue: 0.95, // قيمة الإشغال UEL/kg MS
    price: 0.12,
    availability: 5000,
    source: "Tables INRA 2007 FE 5140",
    sourceBasis: "UFL/PDIN/PDIE/CP: مدخل INRA 2007 FE 5140 \"Luzerne en ensilage coupe fine préfané\" (0.74/118/68، CP 193 غ/كغ MS). Cl/S/نشا غير منشورة — DCAD يحتاج تحليل مخبر. انظر SYSTEM_BASIS.md",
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
    crudeProtein: 16.3,
    digestibleProtein: 87,
    pdin: 107, // INRA 2007 FF 3350
    ufl: 0.62,
    ufv: 0.68,
    ndf: 45,
    adf: 32,
    calcium: 14.5,
    phosphorus: 2.5,
    magnesium: 2.8,
    potassium: 25,
    sodium: 0.5,
    fillValue: 0.9, // قيمة الإشغال UEL/kg MS
    price: 0.15,
    availability: 5000,
    source: "Tables INRA 2007 FF 3350",
    sourceBasis: "UFL/PDIN/PDIE/CP: مدخل INRA 2007 FF 3350 \"Luzerne en foin fané au sol\" إزهار (0.62/107/87، CP 163 غ/كغ MS). Cl/S/نشا غير منشورة — DCAD يحتاج تحليل مخبر. انظر SYSTEM_BASIS.md",
    labAnalysis: false,
    description: "دريس برسيم مرحلة إزهار (INRA 2007 FF 3350)، غني بالكالسيوم",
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
    fillValue: 0.9, // قيمة الإشغال UEL/kg MS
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
    crudeProtein: 8.8,
    digestibleProtein: 73,
    pdin: 58, // INRA 2007 foin de graminées qualité moyenne
    ufl: 0.63,
    ufv: 0.65,
    ndf: 55,
    adf: 35,
    calcium: 3.9,
    phosphorus: 3.1,
    magnesium: 2.2,
    potassium: 22,
    sodium: 0.8,
    fillValue: 1.1, // قيمة الإشغال UEL/kg MS
    price: 0.10,
    availability: 6000,
    source: "Tables INRA 2007",
    sourceBasis: "UFL/PDIN/PDIE/CP/Ca/P: مدخل INRA 2007 \"Foin de graminées de qualité moyenne\" (0.63/58/73، CP 88 غ/كغ MS) — أعيد تعريف العلف لأن CP 12% السابقة لا تطابق أي مدخل دريس براري منشور. Cl/S/نشا غير منشورة — DCAD يحتاج تحليل مخبر. انظر SYSTEM_BASIS.md",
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
    ufl: 0.76,
    ufv: 0.70,
    ndf: 38,
    adf: 28,
    calcium: 18.0,
    phosphorus: 2.8,
    magnesium: 3.2,
    potassium: 28,
    sodium: 0.6,
    pdin: 131, // INRA-CIRAD-AFZ "Alfalfa, dehydrated, protein 19-22% dry matter"
    calciumAbsorbable: 7.5, // g/kg MS
    phosphorusAbsorbable: 2, // g/kg MS
    chloride: 6.3, // g Cl/kg MS
    sulfur: 3.1, // g S/kg MS
    fillValue: 0.85, // قيمة الإشغال UEL/kg MS
    price: 0.25,
    availability: 3000,
    source: "Tables INRA",
    sourceBasis: "UFL/PDIN/PDIE (INRA 2007) وCa_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Alfalfa, dehydrated, protein 19-22% dry matter\" — انظر SYSTEM_BASIS.md",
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
    digestibleProtein: 44, // PDIE كتيب INRA 2007 للأعلاف الخشنة. feedtables On DM = 51 — لا يُستبدل هنا (انظر SYSTEM_BASIS)
    ufl: 0.42,
    ufv: 0.40,
    ndf: 75,
    adf: 48,
    calcium: 3.0,
    phosphorus: 1.2,
    magnesium: 1.0,
    potassium: 12,
    sodium: 0.3,
    pdin: 24, // INRA-CIRAD-AFZ "Wheat straw"
    calciumAbsorbable: 1.8, // g/kg MS
    phosphorusAbsorbable: 0.4, // g/kg MS
    chloride: 6, // g Cl/kg MS
    sulfur: 1.1, // g S/kg MS
    fillValue: 1.45, // قيمة الإشغال UEL/kg MS
    price: 0.05,
    availability: 8000,
    source: "Tables INRA",
    sourceBasis: "PDIN 24 وCa_abs/P_abs/Cl/S: feedtables \"Wheat straw\" على أساس المادة الجافة. UFL 0.42 وUFV 0.40 وPDIE 44 من كتيب INRA 2007 للخشنات لا من عمود feedtables On DM (0.49 / 0.37 / 51): استبدالها يجعل تخفيف الجافة إلى 1.5% من الوزن مع سقف بروتين +15% غير ممكن. انظر SYSTEM_BASIS.md",
    labAnalysis: false,
    description: "مادة مالئة، عالي الألياف، منخفض القيمة الغذائية",
  },
  
  // ==========================================
  // المركزات - الحبوب (Céréales)
  // ==========================================
  {
    id: "c1",
    name: "ذرة مجروشة / Maïs grain concassé",
    nameAr: "ذرة مجروشة",
    nameFr: "Maïs grain concassé",
    type: "concentrate" as const,
    dryMatter: 86,
    crudeProtein: 9.0,
    digestibleProtein: 95,
    ufl: 1.26,
    ufv: 1.22,
    ndf: 10,
    adf: 3,
    starch: 73, // % MS
    sugars: 1.5, // % MS
    etherExtract: 4.0, // % MS
    calcium: 0.3,
    phosphorus: 3.0,
    magnesium: 1.2,
    potassium: 4,
    sodium: 0.1,
    pdin: 69, // INRA-CIRAD-AFZ "Maize"
    calciumAbsorbable: 0.2, // g/kg MS
    phosphorusAbsorbable: 2.2, // g/kg MS
    chloride: 0.6, // g Cl/kg MS
    sulfur: 1.3, // g S/kg MS
    fillValue: 0.75, // قيمة الإشغال UEL/kg MS
    price: 0.22,
    availability: 5000,
    source: "Tables INRA",
    sourceBasis: "UFL/PDIN/PDIE (INRA 2007) وCa_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Maize\" — انظر SYSTEM_BASIS.md",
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
    starch: 73, // % MS
    sugars: 1.5, // % MS
    etherExtract: 4.0, // % MS
    calcium: 0.4,
    phosphorus: 3.2,
    magnesium: 1.3,
    potassium: 4.5,
    sodium: 0.1,
    fillValue: 0.75, // قيمة الإشغال UEL/kg MS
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
    digestibleProtein: 100,
    ufl: 1.09,
    ufv: 1.15,
    ndf: 18,
    adf: 5,
    starch: 59.7, // % MS
    sugars: 2.8, // % MS
    etherExtract: 2.0, // % MS
    calcium: 0.6,
    phosphorus: 3.8,
    magnesium: 1.3,
    potassium: 5,
    sodium: 0.2,
    pdin: 77, // INRA-CIRAD-AFZ "Barley"
    calciumAbsorbable: 0.4, // g/kg MS
    phosphorusAbsorbable: 2.9, // g/kg MS
    chloride: 1.2, // g Cl/kg MS
    sulfur: 1.5, // g S/kg MS
    fillValue: 0.78, // قيمة الإشغال UEL/kg MS
    price: 0.20,
    availability: 4000,
    source: "Tables INRA",
    sourceBasis: "UFL/PDIN/PDIE (INRA 2007) وCa_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Barley\" — انظر SYSTEM_BASIS.md",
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
    starch: 59.7, // % MS
    sugars: 2.8, // % MS
    etherExtract: 2.0, // % MS
    calcium: 0.7,
    phosphorus: 4.0,
    magnesium: 1.4,
    potassium: 5.3,
    sodium: 0.2,
    fillValue: 0.78, // قيمة الإشغال UEL/kg MS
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
    digestibleProtein: 104,
    ufl: 1.18,
    ufv: 1.20,
    ndf: 12,
    adf: 4,
    starch: 69.1, // % MS
    sugars: 3.2, // % MS
    etherExtract: 1.7, // % MS
    calcium: 0.5,
    phosphorus: 4.0,
    magnesium: 1.4,
    potassium: 4.5,
    sodium: 0.1,
    pdin: 84, // INRA-CIRAD-AFZ "Wheat, soft"
    calciumAbsorbable: 0.4, // g/kg MS
    phosphorusAbsorbable: 2.6, // g/kg MS
    chloride: 0.9, // g Cl/kg MS
    sulfur: 1.6, // g S/kg MS
    fillValue: 0.75, // قيمة الإشغال UEL/kg MS
    price: 0.24,
    availability: 3000,
    source: "Tables INRA",
    sourceBasis: "UFL/PDIN/PDIE (INRA 2007) وCa_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Wheat, soft\" — انظر SYSTEM_BASIS.md",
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
    digestibleProtein: 74,
    ufl: 0.97,
    ufv: 1.05,
    ndf: 28,
    adf: 12,
    calcium: 1.0,
    phosphorus: 3.5,
    magnesium: 1.5,
    potassium: 4.2,
    sodium: 0.2,
    pdin: 67, // INRA-CIRAD-AFZ "Oats"
    calciumAbsorbable: 0.6, // g/kg MS
    phosphorusAbsorbable: 2.7, // g/kg MS
    chloride: 0.9, // g Cl/kg MS
    sulfur: 1.8, // g S/kg MS
    fillValue: 0.85, // قيمة الإشغال UEL/kg MS
    price: 0.21,
    availability: 2000,
    source: "Tables INRA",
    sourceBasis: "UFL/PDIN/PDIE (INRA 2007) وCa_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Oats\" — انظر SYSTEM_BASIS.md",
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
    digestibleProtein: 264,
    ufl: 1.18,
    ufv: 1.18,
    ndf: 12,
    adf: 7,
    starch: 5.7, // % MS
    sugars: 9.2, // % MS
    etherExtract: 1.8, // % MS
    calcium: 3.5,
    phosphorus: 7.0,
    magnesium: 3.0,
    potassium: 22,
    sodium: 0.3,
    pdin: 384, // INRA-CIRAD-AFZ "Soybean meal, oil <5%, 48% protein+oil"
    calciumAbsorbable: 2.1, // g/kg MS
    phosphorusAbsorbable: 4.9, // g/kg MS
    chloride: 0.3, // g Cl/kg MS
    sulfur: 4.5, // g S/kg MS
    fillValue: 0.8, // قيمة الإشغال UEL/kg MS
    price: 0.45,
    availability: 3000,
    source: "Tables INRA",
    sourceBasis: "UFL/PDIN/PDIE (INRA 2007) وCa_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Soybean meal, oil <5%, 48% protein+oil\" — انظر SYSTEM_BASIS.md",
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
    starch: 5.7, // % MS
    sugars: 9.2, // % MS
    etherExtract: 1.8, // % MS
    calcium: 3.8,
    phosphorus: 7.3,
    magnesium: 3.2,
    potassium: 23.5,
    sodium: 0.4,
    fillValue: 0.8, // قيمة الإشغال UEL/kg MS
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
    digestibleProtein: 156,
    ufl: 0.95,
    ufv: 1.12,
    ndf: 25,
    adf: 15,
    starch: 6.3, // % MS
    sugars: 10.5, // % MS
    etherExtract: 2.4, // % MS
    calcium: 7.0,
    phosphorus: 11.0,
    magnesium: 4.5,
    potassium: 12,
    sodium: 0.4,
    pdin: 248, // INRA-CIRAD-AFZ "Rapeseed meal, oil <5%"
    calciumAbsorbable: 4.7, // g/kg MS
    phosphorusAbsorbable: 9, // g/kg MS
    chloride: 0.7, // g Cl/kg MS
    sulfur: 8.3, // g S/kg MS
    fillValue: 0.85, // قيمة الإشغال UEL/kg MS
    price: 0.35,
    availability: 2500,
    source: "Tables INRA",
    sourceBasis: "UFL/PDIN/PDIE (INRA 2007) وCa_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Rapeseed meal, oil <5%\" — انظر SYSTEM_BASIS.md",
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
    digestibleProtein: 109,
    ufl: 0.69,
    ufv: 1.02,
    ndf: 32,
    adf: 22,
    calcium: 3.2,
    phosphorus: 10.5,
    magnesium: 3.8,
    potassium: 11,
    sodium: 0.3,
    pdin: 198, // INRA-CIRAD-AFZ "Sunflower meal, oil <5%, non-dehulled"
    calciumAbsorbable: 2.3, // g/kg MS
    phosphorusAbsorbable: 7.2, // g/kg MS
    chloride: 1.4, // g Cl/kg MS
    sulfur: 4.4, // g S/kg MS
    fillValue: 0.95, // قيمة الإشغال UEL/kg MS
    price: 0.30,
    availability: 2000,
    source: "Tables INRA",
    sourceBasis: "UFL/PDIN/PDIE (INRA 2007) وCa_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Sunflower meal, oil <5%, non-dehulled\" — انظر SYSTEM_BASIS.md",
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
    digestibleProtein: 200,
    ufl: 0.94,
    ufv: 1.08,
    ndf: 28,
    adf: 18,
    sugars: 5.2, // % MS
    etherExtract: 3.0, // % MS
    calcium: 2.0,
    phosphorus: 12.0,
    magnesium: 5.5,
    potassium: 14,
    sodium: 0.2,
    pdin: 285, // INRA-CIRAD-AFZ "Cottonseed meal, oil <5%, crude fibre 15-20%"
    calciumAbsorbable: 1.6, // g/kg MS
    phosphorusAbsorbable: 7.8, // g/kg MS
    chloride: 0.6, // g Cl/kg MS
    sulfur: 3.7, // g S/kg MS
    fillValue: 0.9, // قيمة الإشغال UEL/kg MS
    price: 0.32,
    availability: 1500,
    source: "Tables INRA",
    sourceBasis: "UFL/PDIN/PDIE (INRA 2007) وCa_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Cottonseed meal, oil <5%, crude fibre 15-20%\" — انظر SYSTEM_BASIS.md",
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
    digestibleProtein: 91,
    ufl: 0.9,
    ufv: 0.85,
    ndf: 42,
    adf: 12,
    starch: 23.1, // % MS
    sugars: 7.2, // % MS
    etherExtract: 3.9, // % MS
    calcium: 1.2,
    phosphorus: 12.0,
    magnesium: 5.0,
    potassium: 13,
    sodium: 0.2,
    pdin: 112, // INRA-CIRAD-AFZ "Wheat bran"
    calciumAbsorbable: 0.8, // g/kg MS
    phosphorusAbsorbable: 8.2, // g/kg MS
    chloride: 0.9, // g Cl/kg MS
    sulfur: 2.1, // g S/kg MS
    fillValue: 0.95, // قيمة الإشغال UEL/kg MS
    price: 0.18,
    availability: 3000,
    source: "Tables INRA",
    sourceBasis: "UFL/PDIN/PDIE (INRA 2007) وCa_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Wheat bran\" — انظر SYSTEM_BASIS.md",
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
    starch: 23.1, // % MS
    sugars: 7.2, // % MS
    etherExtract: 3.9, // % MS
    calcium: 1.4,
    phosphorus: 12.5,
    magnesium: 5.3,
    potassium: 14.2,
    sodium: 0.3,
    fillValue: 0.95, // قيمة الإشغال UEL/kg MS
    price: 0.18,
    availability: 2000,
    source: "Laboratoire Aurea - Février 2024",
    labAnalysis: true,
    analysisDate: "2024-02-20",
    description: "نخالة قمح محلية - جودة جيدة",
  },
  {
    id: "c10",
    name: "لب بنجر مجفف / Pulpe de betterave déshydratée",
    nameAr: "لب بنجر مجفف",
    nameFr: "Pulpe de betterave déshydratée",
    type: "concentrate" as const,
    dryMatter: 89,
    crudeProtein: 10.0,
    digestibleProtein: 108,
    ufl: 1.0,
    ufv: 1.08,
    ndf: 42,
    adf: 22,
    starch: 0.5, // % MS
    sugars: 5.2, // % MS
    etherExtract: 0.5, // % MS
    calcium: 8.5,
    phosphorus: 1.2,
    magnesium: 2.0,
    potassium: 6,
    sodium: 3.5,
    pdin: 64, // INRA-CIRAD-AFZ "Beet pulp, dried"
    calciumAbsorbable: 2.9, // g/kg MS
    phosphorusAbsorbable: 0.9, // g/kg MS
    chloride: 0.5, // g Cl/kg MS
    sulfur: 2.4, // g S/kg MS
    fillValue: 0.85, // قيمة الإشغال UEL/kg MS
    price: 0.16,
    availability: 4000,
    source: "Tables INRA",
    sourceBasis: "UFL/PDIN/PDIE (INRA 2007) وCa_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Beet pulp, dried\" — انظر SYSTEM_BASIS.md",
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
    digestibleProtein: 62,
    ufl: 0.85,
    ufv: 0.98,
    ndf: 0,
    adf: 0,
    starch: 0, // % MS
    sugars: 64.1, // % MS
    etherExtract: 1.0, // % MS
    calcium: 8.0,
    phosphorus: 0.8,
    magnesium: 3.5,
    potassium: 35,
    sodium: 1.5,
    pdin: 33, // INRA-CIRAD-AFZ "Molasses, sugarcane"
    calciumAbsorbable: 5, // g/kg MS
    phosphorusAbsorbable: 0.5, // g/kg MS
    chloride: 22, // g Cl/kg MS
    sulfur: 7.2, // g S/kg MS
    fillValue: 0.5, // قيمة الإشغال UEL/kg MS
    price: 0.12,
    availability: 2000,
    source: "Tables INRA",
    sourceBasis: "UFL/PDIN/PDIE (INRA 2007) وCa_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Molasses, sugarcane\" — انظر SYSTEM_BASIS.md",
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
    fillValue: 0.9, // قيمة الإشغال UEL/kg MS
    price: 0.19,
    availability: 2500,
    source: "Tables INRA",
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
    digestibleProtein: 77,
    ufl: 1.57,
    ufv: 1.70,
    ndf: 28,
    adf: 18,
    etherExtract: 38, // % MS
    calcium: 2.5,
    phosphorus: 6.0,
    magnesium: 4.0,
    potassium: 8,
    sodium: 0.2,
    pdin: 145, // INRA-CIRAD-AFZ "Linseed, whole"
    calciumAbsorbable: 1.6, // g/kg MS
    phosphorusAbsorbable: 4.6, // g/kg MS
    chloride: 0.5, // g Cl/kg MS
    sulfur: 3, // g S/kg MS
    fillValue: 0.8, // قيمة الإشغال UEL/kg MS
    price: 0.55,
    availability: 500,
    source: "Tables INRA",
    sourceBasis: "UFL/PDIN/PDIE (INRA 2007) وCa_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Linseed, whole\" — انظر SYSTEM_BASIS.md",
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
    starch: 0, // % MS
    sugars: 0, // % MS
    etherExtract: 85, // % MS
    calcium: 25.0,
    phosphorus: 0.5,
    magnesium: 0.3,
    potassium: 0,
    sodium: 0,
    pdin: 0, // صفر بنيوي: دهن محمي بلا آزوت
    chloride: 0, // g Cl/kg MS — صفر بنيوي
    sulfur: 0, // g S/kg MS — صفر بنيوي
    fillValue: 0.3, // قيمة الإشغال UEL/kg MS
    price: 1.20,
    availability: 300,
    source: "Tables INRA",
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
    starch: 0, // % MS — صفر بنيوي معدني
    sugars: 0, // % MS — صفر بنيوي معدني
    etherExtract: 0, // % MS — صفر بنيوي معدني
    calcium: 50,
    phosphorus: 200,
    magnesium: 50,
    potassium: 0,
    sodium: 50,
    fillValue: 0.05, // قيمة الإشغال UEL/kg MS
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
    starch: 0, // % MS — صفر بنيوي معدني
    sugars: 0, // % MS — صفر بنيوي معدني
    etherExtract: 0, // % MS — صفر بنيوي معدني
    calcium: 100,
    phosphorus: 100,
    magnesium: 100,
    potassium: 0,
    sodium: 60,
    fillValue: 0.05, // قيمة الإشغال UEL/kg MS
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
    starch: 0, // % MS — صفر بنيوي معدني
    sugars: 0, // % MS — صفر بنيوي معدني
    etherExtract: 0, // % MS — صفر بنيوي معدني
    calcium: 380,
    phosphorus: 0,
    magnesium: 2,
    potassium: 0,
    sodium: 0,
    pdin: 0, // INRA-CIRAD-AFZ "Calcium carbonate"
    calciumAbsorbable: 147, // g/kg MS
    phosphorusAbsorbable: 0, // g/kg MS
    chloride: 0.6, // g Cl/kg MS
    sulfur: 0.7, // g S/kg MS
    fillValue: 0.02, // قيمة الإشغال UEL/kg MS
    price: 0.15,
    availability: 2000,
    source: "Minéral pur",
    sourceBasis: "PDIN/Ca_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Calcium carbonate\" (PDIN INRA 2007); UFL/PDIE: صفر بنيوي (مكوّن معدني) — انظر SYSTEM_BASIS.md",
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
    starch: 0, // % MS — صفر بنيوي معدني
    sugars: 0, // % MS — صفر بنيوي معدني
    etherExtract: 0, // % MS — صفر بنيوي معدني
    calcium: 240,
    phosphorus: 180,
    magnesium: 1,
    potassium: 0,
    sodium: 0,
    pdin: 0, // INRA-CIRAD-AFZ "Dicalcium phosphate dihydrate"
    calciumAbsorbable: 115, // g/kg MS
    phosphorusAbsorbable: 119, // g/kg MS
    chloride: 2.3, // g Cl/kg MS
    sulfur: 0, // g S/kg MS
    fillValue: 0.02, // قيمة الإشغال UEL/kg MS
    price: 0.60,
    availability: 1000,
    source: "Minéral pur",
    sourceBasis: "PDIN/Ca_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Dicalcium phosphate dihydrate\" (PDIN INRA 2007); UFL/PDIE: صفر بنيوي (مكوّن معدني) — انظر SYSTEM_BASIS.md",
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
    starch: 0, // % MS — صفر بنيوي معدني
    sugars: 0, // % MS — صفر بنيوي معدني
    etherExtract: 0, // % MS — صفر بنيوي معدني
    calcium: 0,
    phosphorus: 0,
    magnesium: 0,
    potassium: 0,
    sodium: 390,
    pdin: 0, // INRA-CIRAD-AFZ "Sodium chloride"
    calciumAbsorbable: 0, // g/kg MS
    phosphorusAbsorbable: 0, // g/kg MS
    chloride: 587, // g Cl/kg MS
    sulfur: 0, // g S/kg MS
    fillValue: 0.02, // قيمة الإشغال UEL/kg MS
    price: 0.10,
    availability: 3000,
    source: "Minéral pur",
    sourceBasis: "PDIN/Ca_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Sodium chloride\" (PDIN INRA 2007); UFL/PDIE: صفر بنيوي (مكوّن معدني) — انظر SYSTEM_BASIS.md",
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
    starch: 0, // % MS — صفر بنيوي معدني
    sugars: 0, // % MS — صفر بنيوي معدني
    etherExtract: 0, // % MS — صفر بنيوي معدني
    calcium: 0,
    phosphorus: 0,
    magnesium: 550,
    potassium: 0,
    sodium: 0,
    pdin: 0, // INRA-CIRAD-AFZ "Magnesium oxide"
    calciumAbsorbable: 0, // g/kg MS
    phosphorusAbsorbable: 0, // g/kg MS
    chloride: 0, // g Cl/kg MS
    sulfur: 0, // g S/kg MS
    fillValue: 0.02, // قيمة الإشغال UEL/kg MS
    price: 0.50,
    availability: 500,
    source: "Minéral pur",
    sourceBasis: "PDIN/Ca_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Magnesium oxide\" (PDIN INRA 2007); UFL/PDIE: صفر بنيوي (مكوّن معدني) — انظر SYSTEM_BASIS.md",
    labAnalysis: false,
    description: "مصدر مغنيسيوم نقي، وقاية من تكزز الحليب",
  },
  
  {
    id: "m7",
    name: "بريمكس فيتامينات ومعادن دقيقة / Prémix oligo-vitamines",
    nameAr: "بريمكس فيتامينات ومعادن دقيقة",
    nameFr: "Prémix oligo-vitamines",
    type: "mineral" as const,
    dryMatter: 96,
    crudeProtein: 0,
    digestibleProtein: 0,
    ufl: 0,
    ufv: 0,
    ndf: 0,
    adf: 0,
    starch: 0, // % MS — صفر بنيوي معدني
    sugars: 0, // % MS — صفر بنيوي معدني
    etherExtract: 0, // % MS — صفر بنيوي معدني
    calcium: 150,
    phosphorus: 50,
    magnesium: 20,
    potassium: 0,
    sodium: 50,
    fillValue: 0.02, // قيمة الإشغال UEL/kg MS
    price: 1.20,
    availability: 500,
    source: "Prémix standard (dose ~100 g/vache/jour)",
    labAnalysis: false,
    description: "فيتامينات A/D/E وعناصر دقيقة، جرعة قياسية نحو 100غ/بقرة/يوم",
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
    etherExtract: 2.4, // % MS
    calcium: 1.5,
    phosphorus: 15.0,
    magnesium: 2.5,
    potassium: 18,
    sodium: 0.5,
    fillValue: 0.05, // قيمة الإشغال UEL/kg MS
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
    starch: 0, // % MS — صفر بنيوي معدني
    sugars: 0, // % MS — صفر بنيوي معدني
    etherExtract: 0, // % MS — صفر بنيوي معدني
    calcium: 0,
    phosphorus: 0,
    magnesium: 0,
    potassium: 0,
    sodium: 270,
    pdin: 0, // INRA-CIRAD-AFZ "Sodium bicarbonate"
    calciumAbsorbable: 0, // g/kg MS
    phosphorusAbsorbable: 0, // g/kg MS
    chloride: 0.3, // g Cl/kg MS
    sulfur: 0, // g S/kg MS
    fillValue: 0.05, // قيمة الإشغال UEL/kg MS
    price: 0.40,
    availability: 500,
    source: "Tampon anti-acidose",
    sourceBasis: "PDIN/Ca_abs/P_abs/Cl/S: INRA-CIRAD-AFZ feedtables \"Sodium bicarbonate\" (PDIN INRA 2007); UFL/PDIE: صفر بنيوي (مكوّن معدني) — انظر SYSTEM_BASIS.md",
    labAnalysis: false,
    description: "منظم حموضة الكرش، وقاية من الحماض",
  },
]

