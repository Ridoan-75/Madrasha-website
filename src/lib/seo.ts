import "server-only";
import type { Metadata } from "next";
import { env } from "@/lib/env";
import { localeLabels, locales, pick, type Locale } from "@/lib/i18n/config";
import { getPageSeo, getSiteSettings } from "@/server/queries/site";

export function siteUrl(path = "") {
  return `${env().APP_URL.replace(/\/$/, "")}${path}`;
}

/** Build metadata for a public page with canonical + hreflang alternates. */
export async function pageMetadata(opts: {
  locale: Locale;
  path: string; // without locale prefix, e.g. "/notices"
  title?: string;
  description?: string;
  routeKey?: string;
  image?: string | null;
  type?: "website" | "article";
  noIndex?: boolean;
}): Promise<Metadata> {
  const settings = await getSiteSettings();
  const seo = opts.routeKey ? await getPageSeo(opts.routeKey) : null;
  const siteName = pick(opts.locale, settings.nameBn, settings.nameEn);
  const title = (seo && pick(opts.locale, seo.titleBn, seo.titleEn)) || opts.title;
  const description =
    (seo && pick(opts.locale, seo.descriptionBn, seo.descriptionEn)) ||
    opts.description ||
    pick(opts.locale, settings.seoDescriptionBn, settings.seoDescriptionEn) ||
    pick(opts.locale, settings.taglineBn, settings.taglineEn);
  const path = opts.path === "/" ? "" : opts.path;
  const image = seo?.ogImage?.url ?? opts.image ?? settings.ogImage?.url ?? settings.logo?.url;
  return {
    title: title || undefined,
    description: description || undefined,
    alternates: {
      canonical: `/${opts.locale}${path}`,
      languages: Object.fromEntries(locales.map((l) => [localeLabels[l].htmlLang, `/${l}${path}`])),
    },
    openGraph: {
      type: opts.type ?? "website",
      siteName,
      title: title || siteName,
      description: description || undefined,
      locale: opts.locale === "bn" ? "bn_BD" : "en_US",
      url: `/${opts.locale}${path}`,
      images: image ? [{ url: image }] : undefined,
    },
    twitter: { card: image ? "summary_large_image" : "summary" },
    robots: opts.noIndex ? { index: false, follow: false } : undefined,
  };
}
