import "dotenv/config";
import { Client } from "pg";

/** Repeated e2e runs would otherwise trip the (intentional) result-search rate limits. */
export default async function globalSetup() {
  if (process.env.E2E_BASE_URL || !process.env.DATABASE_URL) return; // never touch a remote deployment's data
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query('DELETE FROM "RateLimit"');
  await client.end();
}
