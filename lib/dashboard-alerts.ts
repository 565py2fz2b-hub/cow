import type { Cow } from "@/types"

// تنبيهات لوحة التحكم — منطق نقي قابل للاختبار.
//
// ولادة قريبة: الحمل هو المعيار لا حالة الإدرار. البقرة الجافة
// الحامل (close-up) هي أصلًا الأقرب للولادة، فاشتراط
// pregnancyStatus === "pregnant" كان يُخفيها لأن المستورد
// والواجهة يوسمان الجافة "dry" حتى وهي حامل. يكفي أن لا تكون
// مفتوحة وأن تكون أيام الحمل معروفة وفوق العتبة.
// أيام حتى الولادة المتوقعة: من calvingDate إن وُجد (يتقدم
// مع الزمن فعليًا) وإلا من daysPregnant الثابت عند الإدخال
// (280 - أيام الحمل). بلا هذا كانت الجافة تبقى "265" للأبد
// ولا يشتعل تنبيه القرب الحقيقي أبدًا.
export function daysUntilExpectedCalving(
  cow: Cow,
  today: Date = new Date()
): number | null {
  if (cow.pregnancyStatus === "open") return null
  if (cow.calvingDate) {
    const expected = new Date(`${cow.calvingDate.slice(0, 10)}T00:00:00`)
    if (!Number.isNaN(expected.getTime())) {
      const start = new Date(today)
      start.setHours(0, 0, 0, 0)
      return Math.round((expected.getTime() - start.getTime()) / 86400000)
    }
  }
  if (
    typeof cow.daysPregnant === "number" &&
    Number.isFinite(cow.daysPregnant) &&
    cow.daysPregnant > 0
  ) {
    return 280 - cow.daysPregnant
  }
  return null
}

export function isUpcomingCalving(cow: Cow, today?: Date): boolean {
  const days = daysUntilExpectedCalving(cow, today)
  return days !== null && days < 30
}

export function isImminentCalving(cow: Cow, today?: Date): boolean {
  const days = daysUntilExpectedCalving(cow, today)
  return days !== null && days < 10
}

// BCS عند 2.5 بالضبط لبقرة طازجة/حلوب حدّ إنذار لا منطقة
// أمان (هبوط من 3.25 عند الولادة إلى 2.5 فقدان تعبئة واضح)،
// فالعتبة شاملة للحد نفسه.
export function hasLowBodyCondition(cow: Cow): boolean {
  return cow.bodyConditionScore <= 2.5
}

export function hasHighBodyCondition(cow: Cow): boolean {
  return cow.bodyConditionScore > 4
}

export function cowNeedsAttention(cow: Cow): boolean {
  return (
    hasLowBodyCondition(cow) ||
    hasHighBodyCondition(cow) ||
    isImminentCalving(cow) ||
    (cow.dailyMilkProduction < 10 && cow.pregnancyStatus !== "dry")
  )
}
