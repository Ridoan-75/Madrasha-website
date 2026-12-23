import { localeLabels, TIME_ZONE, type Locale } from "./config";
import { toBengaliDigits } from "@/lib/utils";

type DateInput = Date | string | null | undefined;

function toDate(value: DateInput): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatNumber(value: number | string | null | undefined, locale: Locale, options?: Intl.NumberFormatOptions): string {
  if (value === null || value === undefined || value === "") return "";
  const n = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(n)) return String(value);
  const formatted = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, ...options }).format(n);
  return locale === "bn" ? toBengaliDigits(formatted) : formatted;
}

/** Digits only (roll numbers, years, phone numbers) — no grouping separators. */
export function formatDigits(value: string | number | null | undefined, locale: Locale): string {
  if (value === null || value === undefined) return "";
  return locale === "bn" ? toBengaliDigits(String(value)) : String(value);
}

/**
 * Format a timestamp in Bangladesh time. Bengali output uses Bengali month
 * names and digits.
 */
export function formatDateTime(value: DateInput, locale: Locale, options: Intl.DateTimeFormatOptions = {}): string {
  const d = toDate(value);
  if (!d) return "";
  const text = new Intl.DateTimeFormat(localeLabels[locale].intl, {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "long",
    day: "numeric",
    numberingSystem: locale === "bn" ? "beng" : "latn",
    ...options,
  }).format(d);
  // ICU data for bn-BD still prints AM/PM in Latin script.
  return locale === "bn" ? text.replace(/\bAM\b/g, "পূর্বাহ্ণ").replace(/\bPM\b/g, "অপরাহ্ণ") : text;
}

export function formatDate(value: DateInput, locale: Locale, style: "long" | "short" | "numeric" = "long"): string {
  const month = style === "long" ? "long" : style === "short" ? "short" : "2-digit";
  return formatDateTime(value, locale, { month, day: style === "numeric" ? "2-digit" : "numeric", hour: undefined, minute: undefined });
}

/** Date-only columns are stored at UTC midnight — format them in UTC to avoid day shifts. */
export function formatDateOnly(value: DateInput, locale: Locale, style: "long" | "short" = "long"): string {
  return formatDateTime(value, locale, { timeZone: "UTC", month: style });
}

export function formatTime(value: DateInput, locale: Locale): string {
  return formatDateTime(value, locale, { year: undefined, month: undefined, day: undefined, hour: "numeric", minute: "2-digit" });
}

/** "HH:MM" (24h) → localised 12h time, e.g. "10:30" → "১০:৩০ AM" */
export function formatClock(hhmm: string, locale: Locale): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return hhmm;
  const h = Number(m[1]);
  const suffix = h < 12 ? (locale === "bn" ? "পূর্বাহ্ণ" : "AM") : locale === "bn" ? "অপরাহ্ণ" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const text = `${h12}:${m[2]}`;
  return `${locale === "bn" ? toBengaliDigits(text) : text} ${suffix}`;
}

/** Day / short month parts for notice-board date badges. */
export function dateParts(value: DateInput, locale: Locale) {
  const d = toDate(value);
  if (!d) return { day: "", month: "", year: "" };
  const intl = localeLabels[locale].intl;
  const numberingSystem = locale === "bn" ? "beng" : "latn";
  return {
    day: new Intl.DateTimeFormat(intl, { timeZone: TIME_ZONE, day: "2-digit", numberingSystem }).format(d),
    month: new Intl.DateTimeFormat(intl, { timeZone: TIME_ZONE, month: "short" }).format(d),
    year: new Intl.DateTimeFormat(intl, { timeZone: TIME_ZONE, year: "numeric", numberingSystem }).format(d),
  };
}

export function toDateInputValue(value: DateInput): string {
  const d = toDate(value);
  if (!d) return "";
  return d.toISOString().slice(0, 10);
}

/** Value for <input type="datetime-local"> in Bangladesh time. */
export function toDateTimeLocalValue(value: DateInput): string {
  const d = toDate(value);
  if (!d) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Parse a datetime-local value entered in Bangladesh time (UTC+6, no DST). */
export function fromDateTimeLocalValue(value: string): Date | null {
  if (!value) return null;
  const d = new Date(`${value}:00+06:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function fromDateInputValue(value: string): Date | null {
  if (!value) return null;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}
