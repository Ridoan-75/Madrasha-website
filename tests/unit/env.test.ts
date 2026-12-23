import { afterEach, describe, expect, it, vi } from "vitest";
import { isLocalDatabaseUrl, normalizeAppUrl } from "@/lib/env";

describe("APP_URL normalisation", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["https://www.example.edu.bd", "https://www.example.edu.bd"],
    ["https://www.example.edu.bd/", "https://www.example.edu.bd"],
    ['"https://madrasa.vercel.app"', "https://madrasa.vercel.app"],
    ["  madrasa.vercel.app  ", "https://madrasa.vercel.app"],
    ["http://localhost:3100", "http://localhost:3100"],
    ["https://দারুস-সালাম-একাডেমি.পাতা.বাংলা", "https://xn-----3xfy4dza1delv8db8eebetw0k.xn--45bl4db.xn--54b7fta0cc"],
    ["darussalam.বাংলা/", "https://darussalam.xn--54b7fta0cc"],
  ])("%s → %s", (input, expected) => expect(normalizeAppUrl(input)).toBe(expected));

  it("falls back to the platform URL when unset", () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "madrasha-website.vercel.app");
    expect(normalizeAppUrl("")).toBe("https://madrasha-website.vercel.app");
  });

  it("rejects values that are not addresses with a readable message", async () => {
    vi.resetModules();
    vi.stubEnv("APP_URL", "my madrasa site");
    const { env } = await import("@/lib/env");
    expect(() => env()).toThrow(/APP_URL: must be the site's full address.*received "https:\/\/my madrasa site"/);
  });
});

describe("DATABASE_URL validation", () => {
  it("detects local database hosts", () => {
    expect(isLocalDatabaseUrl("postgresql://madrasa:madrasa@localhost:54329/madrasa")).toBe(true);
    expect(isLocalDatabaseUrl("postgresql://madrasa:madrasa@127.0.0.1/madrasa")).toBe(true);
  });

  it("accepts managed database hosts", () => {
    expect(isLocalDatabaseUrl("postgresql://user:pass@db.example.com/neondb?sslmode=require")).toBe(false);
  });
});
