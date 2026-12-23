import "server-only";
import { env } from "@/lib/env";
import { CloudinaryStorageDriver } from "./cloudinary";
import { LocalStorageDriver } from "./local";
import type { StorageDriver } from "./types";

let driver: StorageDriver | null = null;
let local: LocalStorageDriver | null = null;
let cloud: CloudinaryStorageDriver | null = null;

export function storage(): StorageDriver {
  driver ??= env().STORAGE_DRIVER === "cloudinary" ? (cloud ??= new CloudinaryStorageDriver()) : (local ??= new LocalStorageDriver());
  return driver;
}

/** Driver for a specific provider (assets keep working after switching drivers). */
export function storageFor(provider: "LOCAL" | "CLOUDINARY"): StorageDriver {
  if (provider === "CLOUDINARY") return (cloud ??= new CloudinaryStorageDriver());
  return (local ??= new LocalStorageDriver());
}

export function localDriver(): LocalStorageDriver {
  return (local ??= new LocalStorageDriver());
}
