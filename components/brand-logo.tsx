"use client"

// هوية التطبيق الديناميكية: لوغو SVG inline (قطرة حليب + ورقة)
// داخل بلاطة متدرجة متحركة، واسم بتدرج متحرك وشارة نابضة
// وعنوان فرعي دوّار. بلا أي ملف صورة خارجي (كانت صورة اللوغو
// مكسورة لغياب مجلد public). الحركة في globals.css وتتوقف
// كليًا مع prefers-reduced-motion.

import { useEffect, useState } from "react"

const ROTATING_SUBTITLES = [
  "Gestion laitière • INRA",
  "إدارة القطيع والعلائق",
  "Professional Edition",
]

/** علامة اللوغو وحدها: قطرة حليب بيضاء بداخلها ورقة زمردية ونقطة كهرمانية */
export function BrandMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      role="img"
      aria-label="Dairy Pro Suite"
    >
      <defs>
        <linearGradient id="brand-drop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#d9f2e4" />
        </linearGradient>
        <linearGradient id="brand-leaf" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#047857" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>
      {/* قطرة الحليب */}
      <path
        className="brand-drop-shape"
        d="M24 4c5.5 8.2 13 15.6 13 24a13 13 0 1 1-26 0c0-8.4 7.5-15.8 13-24z"
        fill="url(#brand-drop)"
      />
      {/* الورقة داخل القطرة */}
      <path
        d="M17.5 33.5c.4-6.8 4.6-11.6 12-13.2-.3 7-3.8 12-10.4 13.6l-1.6-.4z"
        fill="url(#brand-leaf)"
      />
      <path
        d="M18.6 33.2c2.4-3.9 5.6-7.4 9.6-10.4"
        fill="none"
        stroke="#ecfdf5"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* نقطة كهرمانية: الشمس/العلف الذهبي */}
      <circle cx="31.5" cy="15.5" r="3" fill="#fbbf24" />
    </svg>
  )
}

/** بلاطة اللوغو المتحركة (تدرج منساب + لمعة sweep + تموّج خفيف) */
export function BrandLogo({
  sizeClass = "h-11 w-11",
  markClass = "h-7 w-7",
}: {
  sizeClass?: string
  markClass?: string
}) {
  return (
    <div
      aria-hidden
      className={`brand-tile relative flex ${sizeClass} shrink-0 items-center justify-center overflow-hidden rounded-2xl shadow-[0_8px_18px_-8px_hsl(158_72%_27%/0.8)] ring-1 ring-amber-300/60 transition-transform duration-300 hover:scale-105 active:scale-95`}
    >
      <span className="brand-sweep" aria-hidden />
      <span className="brand-drop">
        <BrandMark className={markClass} />
      </span>
    </div>
  )
}

/**
 * اسم التطبيق + الشارة + العنوان الفرعي.
 * variant="light" للهيدر الفاتح، "dark" للشريط الجانبي الداكن.
 * إن وُجد اسم مزرعة/مستشار يُعرضان، وإلا عبارات دوّارة هادئة.
 */
export function BrandWordmark({
  variant = "light",
  farmName,
  consultantName,
}: {
  variant?: "light" | "dark"
  farmName?: string
  consultantName?: string
}) {
  const [index, setIndex] = useState(0)
  const hasIdentity = Boolean(farmName || consultantName)

  useEffect(() => {
    if (hasIdentity) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = window.setInterval(
      () => setIndex((i) => (i + 1) % ROTATING_SUBTITLES.length),
      4000,
    )
    return () => window.clearInterval(id)
  }, [hasIdentity])

  const subtitle = hasIdentity
    ? [farmName, consultantName].filter(Boolean).join(" • ")
    : ROTATING_SUBTITLES[index]

  return (
    <div className="min-w-0 leading-tight">
      <p
        className="flex items-center whitespace-nowrap font-extrabold tracking-tight"
        style={{ fontSize: "clamp(0.95rem, 4.2vw, 1.25rem)" }}
      >
        <span
          className={`brand-name ${variant === "dark" ? "brand-name-dark" : ""}`}
        >
          Dairy Pro Suite
        </span>
        <span className="brand-badge ml-1.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-950">
          V7
        </span>
      </p>
      <p
        key={subtitle}
        title={subtitle}
        className={`brand-subtitle truncate text-[11px] sm:text-xs ${
          variant === "dark"
            ? "font-medium text-emerald-200/75"
            : "font-semibold text-emerald-900/65"
        }`}
      >
        {hasIdentity && farmName ? (
          <>
            <span className={variant === "dark" ? "text-amber-200" : "text-emerald-800"}>
              {farmName}
            </span>
            {consultantName ? <span> • {consultantName}</span> : null}
          </>
        ) : (
          subtitle
        )}
      </p>
    </div>
  )
}
