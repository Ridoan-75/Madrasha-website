import "server-only";
import sharp from "sharp";
import type { MediaAsset } from "@/generated/prisma/client";
import { env } from "@/lib/env";
import { UPLOAD_PURPOSES, type UploadedMedia, type UploadPurpose } from "@/lib/upload-purposes";
import { ActionError } from "@/server/action";
import { db } from "@/server/db";
import { sha256Hex } from "@/server/security/crypto";
import { storage, storageFor } from "./index";
import { detectFileType, safeOriginalName } from "./validate";

const MAX_IMAGE_EDGE = 2400;

type StoreInput = {
  buffer: Buffer;
  originalName: string;
  purpose: UploadPurpose;
  uploadedById?: string | null;
  /** Override limit in MB (public admission uploads use a smaller limit). */
  maxMb?: number;
  altBn?: string;
  altEn?: string;
};

function storageKey(extension: string, visibility: string) {
  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const prefix = visibility === "PUBLIC" ? "public" : "private";
  return `${prefix}/${yyyy}/${mm}/${crypto.randomUUID()}.${extension}`;
}

/**
 * Validate, process and store an uploaded file, returning its MediaAsset.
 * Images are re-encoded (EXIF/GPS metadata stripped, orientation fixed,
 * downscaled) which also neutralises polyglot payloads.
 */
export async function storeFile(input: StoreInput): Promise<MediaAsset> {
  const purpose = UPLOAD_PURPOSES[input.purpose];
  const detected = detectFileType(input.buffer, input.originalName);
  if (!detected || !(purpose.kinds as readonly string[]).includes(detected.kind)) {
    const allowed = purpose.kinds.join(", ").toUpperCase();
    throw new ActionError(`This file type is not allowed here. Allowed: ${allowed}.`);
  }

  const limits = env();
  const maxMb = input.maxMb ?? (detected.kind === "image" ? limits.UPLOAD_MAX_IMAGE_MB : limits.UPLOAD_MAX_DOCUMENT_MB);
  if (input.buffer.length > maxMb * 1024 * 1024) {
    throw new ActionError(`The file is too large. Maximum size is ${maxMb} MB.`);
  }
  if (input.buffer.length === 0) throw new ActionError("The file is empty.");

  let body = input.buffer;
  let mimeType = detected.mimeType;
  let extension = detected.extension;
  let width: number | null = null;
  let height: number | null = null;

  if (detected.kind === "image") {
    try {
      const image = sharp(input.buffer, { failOn: "error", limitInputPixels: 60_000_000 }).rotate();
      const output = await image
        .resize({ width: MAX_IMAGE_EDGE, height: MAX_IMAGE_EDGE, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82, effort: 4 })
        .toBuffer({ resolveWithObject: true });
      body = output.data;
      width = output.info.width;
      height = output.info.height;
      mimeType = "image/webp";
      extension = "webp";
    } catch {
      throw new ActionError("The image could not be processed. It may be corrupted.");
    }
  }

  const visibility = purpose.visibility;
  const key = storageKey(extension, visibility);
  const driver = storage();
  try {
    await driver.put({ key, body, contentType: mimeType, visibility, isImage: detected.kind === "image" });
  } catch (error) {
    console.error("[storage] upload failed", error instanceof Error ? error.message : error);
    throw new ActionError("The file could not be saved to storage. Please try again.");
  }

  try {
    return await db.mediaAsset.create({
      data: {
        provider: driver.provider,
        storageKey: key,
        visibility,
        kind: detected.mediaKind,
        mimeType,
        sizeBytes: body.length,
        width,
        height,
        originalName: safeOriginalName(input.originalName),
        checksum: sha256Hex(input.buffer),
        altBn: input.altBn ?? "",
        altEn: input.altEn ?? "",
        uploadedById: input.uploadedById ?? null,
      },
    });
  } catch (error) {
    await driver.delete(key, { visibility, isImage: detected.kind === "image" }).catch(() => {});
    throw error;
  }
}

/** URL for displaying/downloading an asset. Private assets go through the authenticated route. */
export function mediaUrl(asset: Pick<MediaAsset, "id" | "provider" | "storageKey" | "visibility" | "kind">): string {
  if (asset.visibility === "PRIVATE") return `/api/admin/files/${asset.id}`;
  return storageFor(asset.provider).publicUrl(asset.storageKey, { isImage: asset.kind === "IMAGE" });
}

export function toUploadedMedia(asset: MediaAsset): UploadedMedia {
  return {
    id: asset.id,
    url: mediaUrl(asset),
    kind: asset.kind,
    mimeType: asset.mimeType,
    originalName: asset.originalName,
    sizeBytes: asset.sizeBytes,
    width: asset.width,
    height: asset.height,
  };
}

export async function readMedia(asset: MediaAsset): Promise<Buffer> {
  return storageFor(asset.provider).read(asset.storageKey, { visibility: asset.visibility, isImage: asset.kind === "IMAGE" });
}

/** Permanently remove an asset from storage and the database. */
export async function destroyMedia(asset: MediaAsset) {
  await storageFor(asset.provider)
    .delete(asset.storageKey, { visibility: asset.visibility, isImage: asset.kind === "IMAGE" })
    .catch((error) => console.error("[storage] delete failed", error instanceof Error ? error.message : error));
  await db.mediaAsset.delete({ where: { id: asset.id } });
}
