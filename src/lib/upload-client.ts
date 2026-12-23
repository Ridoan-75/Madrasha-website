import type { UploadedMedia, UploadPurpose } from "@/lib/upload-purposes";
import { shrinkImage } from "@/lib/client-image";

/** Upload a file to the admin upload route with progress reporting (XHR). */
export async function uploadFile(file: File, purpose: UploadPurpose, onProgress?: (percent: number) => void): Promise<UploadedMedia> {
  const prepared = await shrinkImage(file, { maxEdge: 2400, maxBytes: 3.5 * 1024 * 1024, quality: 0.9 });
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/uploads");
    xhr.setRequestHeader("x-requested-with", "madrasa-admin");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      const body = xhr.response as { ok?: boolean; media?: UploadedMedia; error?: string } | null;
      if (xhr.status >= 200 && xhr.status < 300 && body?.media) resolve(body.media);
      else reject(new Error(body?.error ?? (xhr.status === 413 ? "The file is too large for the server." : `Upload failed (${xhr.status})`)));
    };
    xhr.onerror = () => reject(new Error("Network error during upload. Check your connection and try again."));
    const fd = new FormData();
    fd.set("file", prepared);
    fd.set("purpose", purpose);
    xhr.send(fd);
  });
}
