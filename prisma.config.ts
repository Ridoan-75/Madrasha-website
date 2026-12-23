import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Prisma CLI configuration.
 *
 * Migrations use DIRECT_DATABASE_URL when provided (recommended for pooled
 * providers such as Neon or Supabase, where the pooled URL cannot run DDL).
 * The application runtime always uses DATABASE_URL (see src/server/db.ts).
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DIRECT_DATABASE_URL"] || process.env["DATABASE_URL"],
  },
});
