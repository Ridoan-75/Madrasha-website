import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";
import type { PutObject, StorageDriver } from "./types";

/**
 * Local-disk storage for development or a single server with a persistent
 * volume. Keys start with "public/" or "private/". Public files are served by
 * /media/[...key]; private files only through the authenticated admin route.
 * Files are kept outside /public so nothing is exposed by accident.
 */
export class LocalStorageDriver implements StorageDriver {
  readonly provider = "LOCAL" as const;
  // Resolved at runtime; excluded from build-time file tracing.
  private root = path.resolve(/*turbopackIgnore: true*/ process.cwd(), env().LOCAL_STORAGE_DIR);

  private resolve(visibility: string, key: string) {
    const expectedPrefix = visibility === "PUBLIC" ? "public/" : "private/";
    if (!key.startsWith(expectedPrefix)) throw new Error("Storage key does not match visibility");
    const full = path.resolve(this.root, key);
    if (!full.startsWith(this.root + path.sep)) throw new Error("Invalid storage key");
    return full;
  }

  async put(object: PutObject) {
    const target = this.resolve(object.visibility, object.key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, object.body, { flag: "wx" });
  }

  async delete(key: string, meta: { visibility: string }) {
    await fs.rm(this.resolve(meta.visibility, key), { force: true });
  }

  publicUrl(key: string) {
    return `/media/${key}`;
  }

  async read(key: string, meta: { visibility: string }) {
    return fs.readFile(this.resolve(meta.visibility, key));
  }

  /** Used by the public media route; returns null for anything outside public storage. */
  async readPublic(key: string): Promise<Buffer | null> {
    try {
      return await fs.readFile(this.resolve("PUBLIC", key));
    } catch {
      return null;
    }
  }
}
