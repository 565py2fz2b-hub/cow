import type { FeedIngredient } from "@/types"
import { INRA_STANDARDS } from "@/data/nutrition"

// ==========================================
// تصنيف الأعلاف بالاسم لقيود المحسّن والتحقق:
// دبس/كسب قطن بسقوف خاصة، ملح وبريمكس كأساسيات، ومفتاح
// «نفس العلف» لمنع ازدواج النسخ (مخبري/جدولي) تلقائيًا.
// الكشف بالاسم العربي/الفرنسي/الإنجليزي لأن المكتبة بلا رموز INRA.
// ==========================================

export type MineralSupplementElement =
  | "calcium"
  | "phosphorus"
  | "magnesium"
  | "sodium"

/**
 * حد أدنى لتركيز عنصر (غ/كغ MS) حتى يُعتمد مكوّن مصدرًا
 * لسد عجز ذلك العنصر في المحسّن: Mg/P ‏≥50 ‏(5%) و
 * Ca/Na ‏≥100 ‏(10%). حماية دائمة من قسمة عجز على تركيز
 * أثري (Mg ‏1-2غ/كغ في فوسفات/كربونات أنتج 250-270غ).
 */
export function mineralSupplementMinGPerKg(
  element: MineralSupplementElement
): number {
  const mins =
    INRA_STANDARDS.RATION_CONSTRAINTS
      .MINERAL_SUPPLEMENT_MIN_G_PER_KG
  switch (element) {
    case "calcium":
      return mins.CALCIUM
    case "phosphorus":
      return mins.PHOSPHORUS
    case "magnesium":
      return mins.MAGNESIUM
    case "sodium":
      return mins.SODIUM
  }
}

export function isMeaningfulMineralSource(
  feed: FeedIngredient,
  element: MineralSupplementElement
): boolean {
  const content = feed[element]
  return (
    content !== undefined &&
    Number.isFinite(content) &&
    content >= mineralSupplementMinGPerKg(element)
  )
}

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

export function isBicarbonateFeed(feed: FeedIngredient): boolean {
  const text = feedText(feed)
  return (
    text.includes("bicarbonate") ||
    text.includes("بيكربونات") ||
    text.includes("nahco3")
  )
}

export function isPhosphateFeed(feed: FeedIngredient): boolean {
  const text = feedText(feed)
  return (
    feed.type === "mineral" &&
    (text.includes("phosphate") || text.includes("فوسفات"))
  )
}

export function isCarbonateFeed(feed: FeedIngredient): boolean {
  const text = feedText(feed)
  return (
    feed.type === "mineral" &&
    (text.includes("carbonate") || text.includes("كربونات"))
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
 * دفعة مختبر مزروعة في المكتبة الافتراضية (تحليل نموذجي
 * بتاريخ قديم، لا تحليل مزرعة المستخدم): قيمها غير مصححة
 * على أساس INRA 2007 فلا يختارها المحسّن تلقائيًا ما دامت
 * بدائل جدولية موجودة. دفعة المستخدم الخاصة
 * (isCustomLabLot) ليست مزروعة وتُستعمل عاديًا، والجمع
 * اليدوي في تكوين العليقة يبقى متاحًا دائمًا.
 */
export function isSeededLabLot(feed: FeedIngredient): boolean {
  return Boolean(feed.labAnalysis) && !feed.isCustomLabLot
}

export function excludeSeededLabLots(
  feeds: FeedIngredient[]
): FeedIngredient[] {
  const withoutSeeded = feeds.filter((feed) => !isSeededLabLot(feed))
  return withoutSeeded.length > 0 ? withoutSeeded : feeds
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
    // صفات الشكل (مجروش/مطحون) لا تصنع علفًا مختلفًا:
    // «Maïs grain concassé» و«Maïs grain - Labo» نسختا ذرة
    // واحدة، فلا يجمعهما المحسّن كأنهما علفان
    .filter(
      (token) =>
        token &&
        ![
          "d",
          "de",
          "du",
          "des",
          "la",
          "le",
          "concassé",
          "concasse",
          "broyé",
          "broye",
          "مجروشة",
          "مجروش",
          "مطحونة",
          "مطحون",
        ].includes(token)
    )
    .sort()
  const nameKey = tokens.join(" ")
  return nameKey
    ? `${feed.type}:${nameKey}`
    : `${feed.type}:${feed.id.replace(/_lab$/i, "")}`
}

/**
 * نسبة تحلل نشا العلف في الكرش (0–1) — مقرر Nutrition
 * animale: نشا الذرة/السورغو يتحلل كرشيًا بنسبة 70–85%
 * (نأخذ 0.78 وسطًا عمليًا) مقابل الشعير/القمح/الشوفان
 * ~95% (0.95). الحقل الصريح starchRumenDegradability
 * يسبق الاستنتاج من الاسم. سيلاج الذرة مستثنى من
 * الاستنتاج (ليس حبة) وتبن القمح كذلك؛ غير الحبوب
 * المعروفة = null (غير معروف لا تخمين).
 */
export function getRumenStarchDegradability(
  feed: FeedIngredient
): number | null {
  const explicit = feed.starchRumenDegradability
  if (
    explicit !== undefined &&
    Number.isFinite(explicit) &&
    explicit >= 0 &&
    explicit <= 1
  ) {
    return explicit
  }
  const text = feedText(feed)
  const isSilageOrStraw =
    text.includes("ensilage") ||
    text.includes("silage") ||
    text.includes("سيلاج") ||
    text.includes("paille") ||
    text.includes("straw") ||
    text.includes("تبن")
  if (isSilageOrStraw) return null
  if (
    text.includes("maïs") ||
    text.includes("mais") ||
    text.includes("corn") ||
    text.includes("ذرة") ||
    text.includes("sorgho") ||
    text.includes("sorghum") ||
    text.includes("سورغو")
  ) {
    return 0.78
  }
  if (
    text.includes("orge") ||
    text.includes("barley") ||
    text.includes("شعير") ||
    text.includes("blé") ||
    text.includes("ble ") ||
    text.includes("wheat") ||
    text.includes("قمح") ||
    text.includes("avoine") ||
    text.includes("oats") ||
    text.includes("شوفان")
  ) {
    return 0.95
  }
  return null
}
