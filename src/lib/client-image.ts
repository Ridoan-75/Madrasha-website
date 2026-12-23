/**
 * Downscale a photo in the browser before upload so phone camera images fit
 * serverless request limits. Non-images and already-small files are returned
 * unchanged. The server re-encodes every image regardless.
 */
export async function shrinkImage(file: File, opts: { maxEdge?: number; maxBytes?: number; quality?: number } = {}): Promise<File> {
  const { maxEdge = 2000, maxBytes = 900 * 1024, quality = 0.86 } = opts;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size <= maxBytes) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    let q = quality;
    let blob: Blob | null = null;
    for (let i = 0; i < 4; i++) {
      blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", q));
      if (!blob || blob.size <= maxBytes) break;
      q -= 0.12;
    }
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.(png|webp|jpe?g)$/i, "") + ".jpg", { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    return file;
  }
}
