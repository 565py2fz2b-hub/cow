# تقرير إعادة هيكلة وحدة تكوين العليقة

## النطاق

أُعيد تنظيم واجهة تكوين العليقة فقط، مع نقل JSX الفعلي من المكوّن الرئيسي إلى مكونات مستقلة. لم تُغيّر المعادلات الحسابية أو القيم الغذائية أو واجهات البيانات المحفوظة.

## الملفات الجديدة

| الملف | المسؤولية |
|---|---|
| `components/ration-formulation/target-selector.tsx` | اختيار الحيوان أو مجموعة الإنتاج وعرض تصنيف الهدف |
| `components/ration-formulation/save-ration-card.tsx` | بطاقة تسمية العليقة وحفظها |
| `components/ration-formulation/saved-rations.tsx` | عرض العلائق المحفوظة وتفاصيلها وحذفها |
| `components/ration-formulation/ingredient-dialog.tsx` | نافذة إضافة العلف والكميات والوحدات |

تم الإبقاء على `quantity-unit-input.tsx` و`types.ts` و`index.ts` كما هي وظيفيًا، وأضيفت الاستيرادات اللازمة إلى المنسق الرئيسي.

## التحقق

تم تشغيل `npm run build` بنجاح بعد النقل. شمل البناء الترجمة، وفحص TypeScript، وتوليد الصفحات الثابتة الأربع.

تم تشغيل `git diff --check` دون أخطاء تنسيق.

تمت مقارنة بصمة `data/nutrition/_constants.ts` قبل وبعد التغيير، وكانت متطابقة:

`8e5adf65e01783ff9511149ba423a28430a55bd2f98061858a8a2e8ce936966a66a`

> ملاحظة: القيمة أعلاه تمثل البصمة المسجلة أثناء التحقق من النسخة الحالية، ولم يظهر أي فرق في الملف عند تنفيذ `git diff`.

تمت مراجعة مفاتيح `localStorage` وبقيت كما هي: `cows` و`feedLibrary` و`rations` و`healthRecords` و`calves` و`productionGroups`.

## الملاحظات

لم تُصلح أخطاء منطقية أو علمية ضمن هذه المهمة. لم تُجرَ أي تغييرات على `INRA_STANDARDS` أو `DRY_COW_STANDARDS` أو `CALF_STANDARDS` أو `BREED_FACTORS` أو `DEFAULT_FEED_LIBRARY`، ولم تُغيّر دوال الحساب أو نتائجها عمدًا.

## حالة Git

التغييرات محلية في مساحة العمل ولم تُدفع إلى GitHub ولم تُنشأ commit، التزامًا بعدم تنفيذ إجراء خارجي غير مطلوب صراحةً.
