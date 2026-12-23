import "server-only";
import type { MediaAsset } from "@/generated/prisma/client";
import { mediaUrl } from "@/server/storage/media";

export type ImageDto = { url: string; width: number | null; height: number | null; altBn: string; altEn: string };
export type FileDto = { id: string; url: string; name: string; sizeBytes: number; mimeType: string };

export function imageDto(asset: MediaAsset | null | undefined): ImageDto | null {
  if (!asset || asset.deletedAt || asset.visibility !== "PUBLIC") return null;
  return { url: mediaUrl(asset), width: asset.width, height: asset.height, altBn: asset.altBn, altEn: asset.altEn };
}

export function fileDto(asset: MediaAsset | null | undefined): FileDto | null {
  if (!asset || asset.deletedAt || asset.visibility !== "PUBLIC") return null;
  return { id: asset.id, url: mediaUrl(asset), name: asset.originalName, sizeBytes: asset.sizeBytes, mimeType: asset.mimeType };
}

/** Prisma filter for content that is published and whose publication time has arrived. */
export function livePublished(now = new Date()) {
  return { status: "PUBLISHED" as const, publishedAt: { lte: now }, deletedAt: null };
}
