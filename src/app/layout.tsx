import type { Metadata } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import { defaultLocale, getMessages } from "@/i18n";
import { siteUrl } from "@/lib/env";
import { ThemeKeeper } from "@/components/settings/theme-picker";
import { themeScript } from "@/lib/theme";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

/** Just Inter's ₹. Without it, every page with a price fetches 84 KB of other letters to get that one. */
const rupee = localFont({
  src: "./fonts/inter-rupee.woff2",
  variable: "--font-rupee",
  weight: "100 900",
  display: "swap",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+20B9" }],
});

const t = getMessages();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: t.meta.title, template: "%s | Fixfolio" },
  description: t.meta.description,
  applicationName: "Fixfolio",
  openGraph: { title: t.meta.title, description: t.meta.description, siteName: "Fixfolio", locale: "en_IN", type: "website" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={defaultLocale} className={`${rupee.variable} ${inter.variable} antialiased`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          {t.common.skipToContent}
        </a>
        {children}
        <ThemeKeeper />
      </body>
    </html>
  );
}
