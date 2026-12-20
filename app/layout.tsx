import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Geist لا يغطي الحروف العربية؛ بدون هذا الخط تعتمد العربية على خطوط النظام
const notoSansArabic = Noto_Sans_Arabic({
  variable: "--font-noto-arabic",
  subsets: ["arabic"],
});

export const metadata: Metadata = {
  title: "Dairy Pro Suite V7 | إدارة القطيع وتكوين العلائق",
  description:
    "تطبيق لإدارة قطيع الأبقار والعجول ومجموعات الإنتاج، وتكوين علائق متوازنة وفق نظام INRA، مع مكتبة أعلاف وحاسبات تغذية ومساعد ذكاء اصطناعي.",
  // أيقونة SVG داخل app/ تُبنى وتُنشر مع المصدر؛ لا اعتماد على
  // مجلد public غير الموجود في نشر file-upload.
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // الواجهة عربية أساسًا مع مصطلحات فرنسية. الاتجاه يبقى LTR عمدًا:
    // هيكل الصفحة (الشريط الجانبي والهوامش) مبني بخصائص فيزيائية،
    // وقلبه إلى RTL يحتاج ترحيلًا لخصائص منطقية ومراجعة بصرية شاملة.
    <html lang="ar">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${notoSansArabic.variable} antialiased`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
