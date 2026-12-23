import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Convert Bengali (and Arabic-Indic) digits to ASCII digits. */
export function toAsciiDigits(value: string): string {
  return value
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

/** Normalise identifiers such as roll / registration numbers for comparison. */
export function normalizeIdentifier(value: string): string {
  return toAsciiDigits(value).normalize("NFKC").replace(/[\s​-‍]+/g, "").toUpperCase();
}

/** URL-safe slug. Keeps Bengali letters so Bengali-only titles still produce readable slugs. */
export function slugify(input: string): string {
  const base = toAsciiDigits(input)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return base || "item";
}

export function randomSuffix(length = 5): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isSafeRelativeHref(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//");
}

/** Allow relative app links and http(s) links only (blocks javascript: etc). */
export function sanitizeHref(href: string | null | undefined): string {
  const value = (href ?? "").trim();
  if (!value) return "";
  if (isSafeRelativeHref(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:" || url.protocol === "mailto:" || url.protocol === "tel:") return url.toString();
  } catch {
    /* invalid */
  }
  return "";
}

export function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max - 1).trimEnd() + "…";
}
