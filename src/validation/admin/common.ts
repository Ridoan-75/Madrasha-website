import { z } from "zod";

export const text = (max = 300) => z.string().trim().max(max);
export const reqText = (max = 300, message = "Required") => z.string().trim().min(1, message).max(max);
export const html = z.string().max(200_000);
export const optionalId = z.string().max(64).nullable().optional().transform((v) => v || null);
export const requiredId = z.string().min(1, "Required").max(64);
export const slugField = z
  .string()
  .trim()
  .max(90)
  .refine((v) => v === "" || /^[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{M}\p{N}]+)*$/u.test(v), "Use letters, numbers and hyphens only");

export const publishStatus = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
/** <input type="datetime-local"> value, interpreted in Bangladesh time. Empty = now. */
export const dateTimeLocal = z
  .string()
  .max(20)
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v), "Invalid date and time")
  .default("");
export const dateInput = z
  .string()
  .max(10)
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Invalid date")
  .default("");
export const requiredDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date");
export const timeInput = z
  .string()
  .max(5)
  .refine((v) => v === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), "Use HH:MM")
  .default("");
export const intField = (min = 0, max = 1_000_000) =>
  z.union([z.number(), z.string()]).transform((v) => (v === "" ? 0 : Number(v))).pipe(z.number().int().min(min).max(max));
export const optionalInt = (min = 0, max = 1_000_000) =>
  z.union([z.number(), z.string(), z.null()]).transform((v) => (v === "" || v === null ? null : Number(v))).pipe(z.number().int().min(min).max(max).nullable());
export const decimalField = (min = 0, max = 1_000_000) =>
  z.union([z.number(), z.string()]).transform((v) => (v === "" ? NaN : Number(v))).pipe(z.number({ error: "Enter a number" }).min(min).max(max));
export const urlOrPath = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || v.startsWith("/") || /^https?:\/\//i.test(v), "Use a full https:// link or a site path starting with /");

/** At least one of the Bangla/English variants must be filled. */
export function requireOneLanguage<S extends z.ZodType>(schema: S, field: string, message = "Enter the text in Bangla or English"): S {
  return schema.superRefine((v, ctx) => {
    const record = v as Record<string, unknown>;
    const bn = String(record[`${field}Bn`] ?? "").trim();
    const en = String(record[`${field}En`] ?? "").trim();
    if (!bn && !en) ctx.addIssue({ code: "custom", path: [`${field}Bn`], message });
  });
}
