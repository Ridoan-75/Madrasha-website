import { execSync } from "node:child_process";
import "dotenv/config";

/**
 * Integration tests run against TEST_DATABASE_URL (a separate database —
 * never the development or production one). Migrations and the baseline seed
 * are applied before the run.
 */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://madrasa:madrasa_local_only@localhost:54329/madrasa_test";
  if (/madrasa(\?|$)/.test(url.split("/").pop() ?? "") && !url.includes("test")) throw new Error("TEST_DATABASE_URL must point at a dedicated test database.");
  process.env.TEST_DATABASE_URL = url;
  const env = { ...process.env, DATABASE_URL: url, DIRECT_DATABASE_URL: "" };
  execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
  execSync("npx tsx prisma/seed.ts", { env, stdio: "pipe" });
}
