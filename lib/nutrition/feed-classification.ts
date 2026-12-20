import type { FeedIngredient } from "@/types"

// ==========================================
// تصنيف الأعلاف بالاسم لقيود المحسّن والتحقق:
// دبس/كسب قطن بسقوف خاصة، ملح وبريمكس كأساسيات، ومفتاح
// «نفس العلف» لمنع ازدواج النسخ (مخبري/جدولي) تلقائيًا.
// الكشف بالاسم العربي/الفرنسي/الإنجليزي لأن المكتبة بلا رموز INRA.
// ==========================================

function feedText(feed: FeedIngredient): string {
  return `${feed.name} ${feed.nameAr ?? ""} ${feed.nameFr ?? ""}`.toLowerCase()
}

export function isMolassesFeed(feed: FeedIngredient): boolean {
  const text = feedText(feed)
  return (
    text.includes("mélasse") ||
    text.includes("melasse") ||
    text.includes("molasses") ||
    text.includes("دبس") ||
    text.includes("مولاس")
  )
}

export function isCottonseedFeed(feed: FeedIngredient): boolean {
  const text = feedText(feed)
  return (
    text.includes("coton") ||
    text.includes("cotton") ||
    text.includes("قطن")
  )
}

export function isBeetPulpFeed(feed: FeedIngredient): boolean {
  const text = feedText(feed)
  return (
    text.includes("pulpe de betterave") ||
    text.includes("beet pulp") ||
    text.includes("لب بنجر") ||
    text.includes("لب البنجر")
  )
}

export function isSaltFeed(feed: FeedIngredient): boolean {
  const text = feedText(feed)
  return (
    feed.type === "mineral" &&
    (text.includes("sel") ||
      text.includes("salt") ||
      text.includes("nacl") ||
      text.includes("ملح"))
  )
}

export function isPremixFeed(feed: FeedIngredient): boolean {
  const text = feedText(feed)
  return (
    text.includes("cmv") ||
    text.includes("prémix") ||
    text.includes("premix") ||
    text.includes("oligo") ||
    text.includes("بريمكس") ||
    text.includes("مكمل معدني فيتاميني") ||
    (text.includes("مكمل معدني") && text.includes("فيتامين"))
  )
}

/**
 * مفتاح «نفس العلف» لمنع الازدواج التلقائي في المحسّن:
 * نسخة مخبرية ونسخة جدولية من العلف نفسه (سيلاج عشب مثلًا)
 * تشتركان في المفتاح فيختار المحسّن واحدة فقط (الأفضل درجة).
 * القاعدة: تجريد لاحقة _lab من المعرف، وتجريد علامات المخبر
 * والسنة من الاسم الفرنسي/العربي. لا آلية تفعيل صريحة في
 * الواجهة حاليًا، فالمنع مطلق في البناء التلقائي؛ المستخدم
 * يستطيع دائمًا جمعهما يدويًا في تكوين العليقة.
 */
export function baseFeedKey(feed: FeedIngredient): string {
  const cleaned = (feed.nameFr ?? feed.nameAr ?? feed.name)
    .toLowerCase()
    .replace(/analyse labo.*$/, "")
    .replace(/labo.*$/, "")
    .replace(/مخبر.*$/, "")
    .replace(/تحليل مخبري.*$/, "")
  const tokens = cleaned
    .split(/[^a-zà-ÿ0-9\u0600-\u06FF]+/i)
    .filter((token) => token && !["d", "de", "du", "des", "la", "le"].includes(token))
    .sort()
  const nameKey = tokens.join(" ")
  return nameKey
    ? `${feed.type}:${nameKey}`
    : `${feed.type}:${feed.id.replace(/_lab$/i, "")}`
}
