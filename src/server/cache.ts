import "server-only";
import { revalidateTag, updateTag } from "next/cache";

/** Cache tags for public data. Every admin mutation invalidates the tags it affects. */
export const TAGS = {
  settings: "settings",
  home: "home",
  about: "about",
  pages: "pages",
  notices: "notices",
  news: "news",
  events: "events",
  gallery: "gallery",
  staff: "staff",
  academics: "academics",
  admission: "admission",
  results: "results-meta",
  achievements: "achievements",
  announcements: "announcements",
  seo: "seo",
} as const;

export type CacheTag = (typeof TAGS)[keyof typeof TAGS];

/** Use inside Server Actions: expires immediately so the next visitor sees fresh content. */
export function invalidate(...tags: CacheTag[]) {
  for (const tag of new Set(tags)) updateTag(tag);
}

/** Use inside Route Handlers (updateTag is Server-Action only). */
export function invalidateFromRoute(...tags: CacheTag[]) {
  for (const tag of new Set(tags)) revalidateTag(tag, { expire: 0 });
}
