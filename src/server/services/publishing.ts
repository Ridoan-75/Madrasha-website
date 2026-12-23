import "server-only";
import { fromDateTimeLocalValue } from "@/lib/i18n/format";
import { randomSuffix, slugify } from "@/lib/utils";
import { ActionError } from "@/server/action";

/** Resolve status + publication time. A PUBLISHED item with a future time is scheduled. */
export function resolvePublication(status: "DRAFT" | "PUBLISHED" | "ARCHIVED", publishAt: string, existing?: Date | null) {
  if (status !== "PUBLISHED") return { status, publishedAt: existing ?? null };
  const at = publishAt ? fromDateTimeLocalValue(publishAt) : null;
  if (publishAt && !at) throw new ActionError("Invalid publication time", { publishAt: "Invalid date and time" });
  return { status, publishedAt: at ?? existing ?? new Date() };
}

/** Build a unique slug from the requested value or the title. */
export async function uniqueSlug(requested: string, titleEn: string, titleBn: string, exists: (slug: string) => Promise<boolean>, currentId?: string) {
  void currentId;
  const base = slugify(requested || titleEn || titleBn);
  let slug = base;
  for (let i = 0; i < 6; i++) {
    if (!(await exists(slug))) return slug;
    slug = `${base}-${randomSuffix(4)}`;
  }
  throw new ActionError("Could not create a unique URL slug. Enter one manually.", { slug: "Already in use" });
}
