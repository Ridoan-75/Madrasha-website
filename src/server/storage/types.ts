import type { MediaVisibility } from "@/generated/prisma/client";

export type PutObject = {
  key: string;
  body: Buffer;
  contentType: string;
  visibility: MediaVisibility;
  isImage: boolean;
};

export interface StorageDriver {
  readonly provider: "LOCAL" | "CLOUDINARY";
  put(object: PutObject): Promise<void>;
  delete(key: string, meta: { visibility: MediaVisibility; isImage: boolean }): Promise<void>;
  /** Public delivery URL (PUBLIC assets only). */
  publicUrl(key: string, meta: { isImage: boolean }): string;
  /** Read a stored object server-side (used for private files and imports). */
  read(key: string, meta: { visibility: MediaVisibility; isImage: boolean }): Promise<Buffer>;
}
