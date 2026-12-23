import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { lang } from "next/root-params";
import "../globals.css";
import { Toaster } from "sonner";
import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";
import { env } from "@/lib/env";
import { fontVariables } from "@/lib/fonts";
import { getDictionary, isLocale, localeLabels, pick, type Locale } from "@/lib/i18n";
import { getFooterPages, getSiteSettings } from "@/server/queries/site";
import { getCurrentYear } from "@/server/queries/time";

export async function generateStaticParams() {
  return [{ lang: "bn" }, { lang: "en" }];
}

async function currentLocale(): Promise<Locale> {
  const value = await lang();
  if (!isLocale(value)) notFound();
  return value;
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await currentLocale();
  const s = await getSiteSettings();
  const name = pick(locale, s.nameBn, s.nameEn);
  const title = pick(locale, s.seoTitleBn, s.seoTitleEn) || name;
  return {
    metadataBase: new URL(env().APP_URL),
    title: { default: title, template: `%s | ${name}` },
    description: pick(locale, s.seoDescriptionBn, s.seoDescriptionEn) || pick(locale, s.taglineBn, s.taglineEn) || undefined,
    keywords: s.seoKeywords ? s.seoKeywords.split(",").map((k) => k.trim()).filter(Boolean) : undefined,
    applicationName: name,
    icons: s.favicon ? { icon: s.favicon.url, apple: s.favicon.url } : undefined,
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#0f4031",
  width: "device-width",
  initialScale: 1,
};

export default async function PublicRootLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await currentLocale();
  const t = getDictionary(locale);
  const [settings, pages, year] = await Promise.all([getSiteSettings(), getFooterPages(), getCurrentYear()]);

  return (
    <html lang={localeLabels[locale].htmlLang} className={fontVariables} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-sm bg-gold-400 px-4 py-2 font-medium text-brand-950 focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          {t.common.skipToContent}
        </a>
        <SiteHeader settings={settings} locale={locale} />
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <SiteFooter settings={settings} locale={locale} pages={pages} year={year} />
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
