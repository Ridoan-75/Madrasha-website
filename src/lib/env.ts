import "server-only";
import { z } from "zod";

/**
 * Normalise the public site address: tolerate pasted quotes, spaces, a missing
 * "https://" and a trailing slash. When unset, fall back to the URL the
 * hosting platform provides (Vercel / Netlify), then to localhost.
 */
export function normalizeAppUrl(raw: unknown): string {
  let value = typeof raw === "string" ? raw.trim().replace(/^["']+|["']+$/g, "").trim() : "";
  if (!value) {
    const platform = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || process.env.URL;
    value = platform || "http://localhost:3000";
  }
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  value = value.replace(/\/+$/, "");
  // Bangla (IDN) domains are converted to their ASCII/Punycode form, which is
  // what browsers send and DNS uses (e.g. …বাংলা → …xn--54b7fta0cc).
  if (!/\s/.test(value)) {
    try {
      return new URL(value).origin;
    } catch {
      /* left as-is; validation reports it */
    }
  }
  return value;
}

function isHttpUrl(value: string) {
  try {
    const u = new URL(value);
    return (u.protocol === "https:" || u.protocol === "http:") && Boolean(u.hostname) && !/\s/.test(value);
  } catch {
    return false;
  }
}

export function isLocalDatabaseUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "::1";
  } catch {
    return false;
  }
}

/**
 * Server-side environment validation. Importing this module from client code
 * fails the build (server-only), so secrets can never reach browser bundles.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  APP_URL: z.preprocess(
    normalizeAppUrl,
    z.string().refine(isHttpUrl, { error: (issue) => `must be the site's full address, e.g. https://www.example.edu.bd (received "${String(issue.input)}")` }),
  ),
  APP_SECRET: z.string().min(32, "APP_SECRET must be at least 32 characters"),
  STORAGE_DRIVER: z.enum(["local", "cloudinary"]).default("local"),
  LOCAL_STORAGE_DIR: z.string().default("./storage"),
  CLOUDINARY_CLOUD_NAME: z.string().default(""),
  CLOUDINARY_API_KEY: z.string().default(""),
  CLOUDINARY_API_SECRET: z.string().default(""),
  CLOUDINARY_FOLDER: z.string().default("madrasa"),
  UPLOAD_MAX_IMAGE_MB: z.coerce.number().positive().max(50).default(4),
  UPLOAD_MAX_DOCUMENT_MB: z.coerce.number().positive().max(50).default(4),
  TURNSTILE_SECRET_KEY: z.string().default(""),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().default(""),
  TRUSTED_PROXY_COUNT: z.coerce.number().int().min(0).max(5).default(1),
  CLIENT_IP_HEADER: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]*$/, "CLIENT_IP_HEADER must be a header name")
    .default(""),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `  • ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  if (parsed.data.NODE_ENV === "production" && isLocalDatabaseUrl(parsed.data.DATABASE_URL)) {
    throw new Error("Invalid environment configuration:\n  • DATABASE_URL: production cannot use a local database");
  }
  const value = parsed.data;
  if (value.STORAGE_DRIVER === "cloudinary") {
    for (const key of ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"] as const) {
      if (!value[key]) throw new Error(`${key} is required when STORAGE_DRIVER=cloudinary`);
    }
  }
  if (value.NODE_ENV === "production" && value.APP_SECRET.startsWith("replace-with")) {
    throw new Error("APP_SECRET still has the example value. Generate a real secret.");
  }
  cached = value;
  return value;
}

export const isProduction = () => process.env.NODE_ENV === "production";
