import type { MetadataRoute } from "next";
import { locales } from "@/lib/i18n/config";
import { siteUrl } from "@/lib/seo";
import { getSitemapEntries } from "@/server/queries/content";

const STATIC_PATHS = ["", "/about", "/academics", "/academics/routine", "/academics/calendar", "/academics/documents", "/teachers", "/notices", "/news", "/events", "/gallery", "/admission", "/results", "/contact"];

/** XML sitemap with hreflang alternates for both languages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const e = await getSitemapEntries();
  const entry = (path: string, lastModified?: Date, priority = 0.6): MetadataRoute.Sitemap[number] => ({
    url: siteUrl(`/${locales[0]}${path}`),
    lastModified,
    priority,
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, siteUrl(`/${l}${path}`)])) },
  });
  return [
    ...STATIC_PATHS.map((p) => entry(p, undefined, p === "" ? 1 : 0.7)),
    ...e.notices.map((n) => entry(`/notices/${n.slug}`, n.updatedAt, 0.6)),
    ...e.news.map((n) => entry(`/news/${n.slug}`, n.updatedAt, 0.5)),
    ...e.events.map((n) => entry(`/events/${n.slug}`, n.updatedAt, 0.5)),
    ...e.albums.map((n) => entry(`/gallery/${n.slug}`, n.updatedAt, 0.4)),
    ...e.pages.map((n) => entry(`/pages/${n.slug}`, n.updatedAt, 0.5)),
  ];
}
