import type { PermissionKey } from "@/lib/permissions";

export type UploadKind = "image" | "pdf" | "spreadsheet" | "csv";

/**
 * Every upload declares a purpose, which fixes the allowed file kinds, the
 * storage visibility and the permissions required to upload.
 */
export const UPLOAD_PURPOSES = {
  "content-image": { kinds: ["image"], visibility: "PUBLIC", permissions: ["homepage.manage", "pages.manage", "notices.manage", "news.manage", "gallery.manage", "media.manage", "settings.manage"] },
  "branding": { kinds: ["image"], visibility: "PUBLIC", permissions: ["settings.manage"] },
  "gallery-image": { kinds: ["image"], visibility: "PUBLIC", permissions: ["gallery.manage"] },
  "public-document": { kinds: ["pdf"], visibility: "PUBLIC", permissions: ["notices.manage", "academics.manage", "admissions.manage", "pages.manage", "media.manage"] },
  "staff-photo": { kinds: ["image"], visibility: "PUBLIC", permissions: ["staff.manage", "pages.manage"] },
  "student-photo": { kinds: ["image"], visibility: "PRIVATE", permissions: ["students.manage"] },
  "student-import": { kinds: ["csv", "spreadsheet"], visibility: "PRIVATE", permissions: ["students.manage"] },
  "result-import": { kinds: ["csv", "spreadsheet", "pdf"], visibility: "PRIVATE", permissions: ["results.manage"] },
  "result-document": { kinds: ["pdf"], visibility: "PRIVATE", permissions: ["results.manage"] },
  // Public admission uploads: stored privately, only reachable by reviewers.
  "admission-photo": { kinds: ["image"], visibility: "PRIVATE", permissions: [] },
  "admission-document": { kinds: ["image", "pdf"], visibility: "PRIVATE", permissions: [] },
} as const satisfies Record<string, { kinds: readonly UploadKind[]; visibility: "PUBLIC" | "PRIVATE"; permissions: readonly PermissionKey[] }>;

export type UploadPurpose = keyof typeof UPLOAD_PURPOSES;

export function isUploadPurpose(value: string): value is UploadPurpose {
  return value in UPLOAD_PURPOSES;
}

export const ACCEPT_BY_KIND: Record<UploadKind, string> = {
  image: "image/jpeg,image/png,image/webp",
  pdf: "application/pdf",
  spreadsheet: ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: ".csv,text/csv",
};

export function acceptFor(purpose: UploadPurpose): string {
  return UPLOAD_PURPOSES[purpose].kinds.map((k) => ACCEPT_BY_KIND[k]).join(",");
}

export type UploadedMedia = {
  id: string;
  url: string;
  kind: "IMAGE" | "PDF" | "SPREADSHEET" | "CSV" | "OTHER";
  mimeType: string;
  originalName: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
};
