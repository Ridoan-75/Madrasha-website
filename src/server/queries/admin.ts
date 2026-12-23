import "server-only";
import type { MediaAsset } from "@/generated/prisma/client";
import { toDateTimeLocalValue } from "@/lib/i18n/format";
import type { UploadedMedia } from "@/lib/upload-purposes";
import { db } from "@/server/db";
import { toUploadedMedia } from "@/server/storage/media";

export const ADMIN_PAGE_SIZE = 25;

export function pageParams(sp: Record<string, string | string[] | undefined>) {
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 120) : "");
  const page = Math.max(1, Number(get("page")) || 1);
  return { get, page, skip: (page - 1) * ADMIN_PAGE_SIZE, take: ADMIN_PAGE_SIZE };
}

export function media(asset: MediaAsset | null | undefined): UploadedMedia | null {
  return asset && !asset.deletedAt ? toUploadedMedia(asset) : null;
}

export function publishAtValue(status: string, publishedAt: Date | null) {
  return status === "PUBLISHED" && publishedAt ? toDateTimeLocalValue(publishedAt) : "";
}

export async function categoryOptions(scope: "NOTICE" | "NEWS" | "EVENT" | "GALLERY") {
  const rows = await db.category.findMany({ where: { scope }, orderBy: { sortOrder: "asc" } });
  return rows.map((c) => ({ value: c.id, label: c.nameEn || c.nameBn }));
}

export function bilingual(bn: string, en: string) {
  return en || bn || "(untitled)";
}
