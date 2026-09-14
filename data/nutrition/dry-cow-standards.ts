// ==========================================
// معايير الأبقار الجافة - INRA 2018 + DCAD
// DRY COW STANDARDS - INRA 2018 + DCAD Protocol
// ==========================================

export const DRY_COW_STANDARDS = {
  // حالة الجسم المستهدفة (Body Condition Score target)
  TARGET_BCS: {
    FAR_OFF: 3.5,  // بداية/منتصف الجفاف (>21 يوم قبل الولادة)
    CLOSE_UP: 3.5, // تحضير للولادة (≤21 يوم قبل الولادة)
  },

  // احتياجات المعادن غرام/يوم (Minerals g/day)
  // Source: INRA 2018, NRC Dairy Cattle
  MINERALS: {
    CALCIUM: {
      FAR_OFF: 30,   // غرام/يوم - بداية/منتصف الجفاف
      CLOSE_UP: 25,  // غرام/يوم - مرحلة Close-up (أقل لتحفيز التعبئة الذاتية قبل الولادة)
    },
    PHOSPHORUS: {
      FAR_OFF: 20,
      CLOSE_UP: 18,
    },
    MAGNESIUM: {
      FAR_OFF: 15,
      CLOSE_UP: 20, // أعلى في Close-up لدعم بروتوكول DCAD
    },
  },

  // معدل الاختلاف الأنيوني الكاتيوني (Dietary Cation-Anion Difference) = BACA
  // BACA+ (موجب): بداية/منتصف الجفاف - نطاق محايد إلى موجب قليلاً، أقل صرامة
  // BACA- (سالب): مرحلة Close-up - سالب لتحفيز تعبئة الكالسيوم والوقاية من حمى الحليب
  // Target: -50 to -150 mEq/kg DM during close-up; +100 to +200 mEq/kg DM far-off
  DCAD: {
    CLOSE_UP_TARGET: -100, // mEq/kg MS - BACA- القيمة الوسطى للنطاق الموصى به
    RANGE_MIN: -150,
    RANGE_MAX: -50,
    FAR_OFF_TARGET: 150,   // mEq/kg MS - BACA+ القيمة الوسطى للنطاق الموصى به
    FAR_OFF_RANGE_MIN: 100,
    FAR_OFF_RANGE_MAX: 200,
  },
}

