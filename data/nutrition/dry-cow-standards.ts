// ==========================================
// معايير الأبقار الجافة - INRA الكلاسيكي + أهداف DCAD
// DRY COW STANDARDS - classical INRA + DCAD targets
// ==========================================

export const DRY_COW_STANDARDS = {
  // حالة الجسم المستهدفة (Body Condition Score target)
  TARGET_BCS: {
    FAR_OFF: 3.5,  // بداية/منتصف الجفاف (>21 يوم قبل الولادة)
    CLOSE_UP: 3.5, // تحضير للولادة (≤21 يوم قبل الولادة)
  },

  // ملاحظة: لا قيم معادن هنا عمدًا. القيم القديمة (Ca ‏30/25، P ‏20/18،
  // Mg ‏15/20 غ/يوم) تعارضت بشدة مع مصدر الاحتياج الوحيد
  // calculateMineralNeeds في lib/nutrition/cow-needs.ts (بقرة جافة
  // 600 كغ في الشهر التاسع: Ca ‏61غ وP ‏35غ صيانة+حمل وفق INRA)،
  // فحُذفت حتى لا يوجد مصدران متعارضان للاحتياج نفسه. أي تقييد
  // مقصود لCa في Close-up قرار بروتوكول انتقالي يُدار مع مختص،
  // وليس «احتياجًا» يُعرض بجانب احتياج cow-needs.

  // معدل الاختلاف الأنيوني الكاتيوني (Dietary Cation-Anion Difference) = BACA
  // BACA+ (موجب): بداية/منتصف الجفاف - نطاق محايد إلى موجب قليلاً، أقل صرامة
  // BACA- (سالب): مرحلة Close-up - سالب لتحفيز تعبئة الكالسيوم والوقاية من حمى الحليب
  // Target: -50 to -150 mEq/kg DM during close-up; +100 to +200 mEq/kg DM far-off
  DCAD: {
    CLOSE_UP_TARGET: -100, // mEq/kg MS - BACA- للأبقار متعددة المواسم فقط
    RANGE_MIN: -150,
    RANGE_MAX: -50,
    FAR_OFF_TARGET: 150,   // mEq/kg MS - BACA+ القيمة الوسطى للنطاق الموصى به
    FAR_OFF_RANGE_MIN: 100,
    FAR_OFF_RANGE_MAX: 200,
    // العجلة البكر في التحضير: BACA محايد/منخفض الإيجابية
    // 0 إلى +100، لا تُفرض عليها خلطة −100 متعددة المواسم
    // (انظر INRA_STANDARDS.DCAD_TARGETS؛ لا حساب بعد لغياب Cl/S)
    HEIFER_CLOSE_UP_TARGET: 50,
    HEIFER_CLOSE_UP_RANGE_MIN: 0,
    HEIFER_CLOSE_UP_RANGE_MAX: 100,
  },
}

