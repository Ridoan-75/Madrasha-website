import "server-only";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { env } from "@/lib/env";
import type { PutObject, StorageDriver } from "./types";

/**
 * Cloudinary storage. Images use the "image" resource type; PDFs and other
 * documents use "raw" (unaffected by Cloudinary's PDF-delivery restriction).
 * Private assets use the "authenticated" delivery type and are only ever
 * fetched server-side with a short-lived signed URL.
 */
export class CloudinaryStorageDriver implements StorageDriver {
  readonly provider = "CLOUDINARY" as const;

  constructor() {
    const e = env();
    cloudinary.config({
      cloud_name: e.CLOUDINARY_CLOUD_NAME,
      api_key: e.CLOUDINARY_API_KEY,
      api_secret: e.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }

  private publicId(key: string, isImage: boolean) {
    const full = `${env().CLOUDINARY_FOLDER}/${key}`;
    return isImage ? full.replace(/\.[a-z0-9]+$/i, "") : full;
  }

  async put(object: PutObject) {
    const resourceType = object.isImage ? "image" : "raw";
    await new Promise<UploadApiResponse>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          public_id: this.publicId(object.key, object.isImage),
          resource_type: resourceType,
          type: object.visibility === "PUBLIC" ? "upload" : "authenticated",
          overwrite: false,
          unique_filename: false,
          use_filename: false,
        },
        (error, result) => (error || !result ? reject(error ?? new Error("Upload failed")) : resolve(result)),
      );
      stream.end(object.body);
    });
  }

  async delete(key: string, meta: { visibility: string; isImage: boolean }) {
    await cloudinary.uploader.destroy(this.publicId(key, meta.isImage), {
      resource_type: meta.isImage ? "image" : "raw",
      type: meta.visibility === "PUBLIC" ? "upload" : "authenticated",
      invalidate: true,
    });
  }

  publicUrl(key: string, meta: { isImage: boolean }) {
    const ext = key.split(".").pop() ?? "";
    return cloudinary.url(this.publicId(key, meta.isImage), {
      resource_type: meta.isImage ? "image" : "raw",
      type: "upload",
      secure: true,
      ...(meta.isImage ? { format: ext } : {}),
    });
  }

  async read(key: string, meta: { visibility: string; isImage: boolean }) {
    const ext = key.split(".").pop() ?? "";
    const url =
      meta.visibility === "PUBLIC"
        ? this.publicUrl(key, meta)
        : cloudinary.utils.private_download_url(this.publicId(key, meta.isImage), meta.isImage ? ext : "", {
            resource_type: meta.isImage ? "image" : "raw",
            type: "authenticated",
            expires_at: Math.floor(Date.now() / 1000) + 120,
          });
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`Storage read failed (${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  }
}
