import "server-only";
import type { MediaKind } from "@/generated/prisma/client";
import type { UploadKind } from "@/lib/upload-purposes";

export type DetectedFile = { kind: UploadKind; mediaKind: MediaKind; mimeType: string; extension: string };

function startsWith(buf: Buffer, bytes: number[], offset = 0) {
  return bytes.every((b, i) => buf[offset + i] === b);
}

/**
 * Detect the real file type from its content (magic bytes). The browser's
 * declared MIME type and file extension are never trusted on their own.
 */
export function detectFileType(buf: Buffer, fileName: string): DetectedFile | null {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return { kind: "image", mediaKind: "IMAGE", mimeType: "image/jpeg", extension: "jpg" };
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { kind: "image", mediaKind: "IMAGE", mimeType: "image/png", extension: "png" };
  if (startsWith(buf, [0x52, 0x49, 0x46, 0x46]) && startsWith(buf, [0x57, 0x45, 0x42, 0x50], 8)) return { kind: "image", mediaKind: "IMAGE", mimeType: "image/webp", extension: "webp" };
  if (startsWith(buf, [0x25, 0x50, 0x44, 0x46, 0x2d])) return { kind: "pdf", mediaKind: "PDF", mimeType: "application/pdf", extension: "pdf" };
  if (startsWith(buf, [0x50, 0x4b, 0x03, 0x04]) && ext === "xlsx") {
    // XLSX is a ZIP container that must hold the workbook part.
    if (buf.includes(Buffer.from("xl/"))) {
      return { kind: "spreadsheet", mediaKind: "SPREADSHEET", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", extension: "xlsx" };
    }
    return null;
  }
  if (ext === "csv" && looksLikeText(buf)) return { kind: "csv", mediaKind: "CSV", mimeType: "text/csv", extension: "csv" };
  return null;
}

function looksLikeText(buf: Buffer) {
  const sample = buf.subarray(0, Math.min(buf.length, 64 * 1024));
  if (sample.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(sample.subarray(0, sample.length - 4 > 0 ? sample.length - 4 : sample.length));
    return true;
  } catch {
    return false;
  }
}

/** Strip path components and control characters from a user-supplied file name. */
export function safeOriginalName(name: string): string {
  const base = name.split(/[\/]/).pop() ?? "file";
  return base.replace(/[\u0000-\u001f\u007f<>:"|?*]+/g, "").slice(0, 150) || "file";
}
