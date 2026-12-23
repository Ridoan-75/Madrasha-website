/**
 * Local development PostgreSQL (no Docker or system install required).
 *
 * Starts a real PostgreSQL server using the `embedded-postgres` binaries and
 * keeps it running until you press Ctrl+C. Data persists in ./.local/postgres.
 *
 *   npm run db:local
 *
 * Never use this for production — point DATABASE_URL at a managed PostgreSQL.
 */
import EmbeddedPostgres from "embedded-postgres";
import path from "node:path";
import fs from "node:fs";

const port = Number(process.env.LOCAL_DB_PORT ?? 54329);
const databaseDir = path.resolve(process.cwd(), ".local", "postgres");
const databases = (process.env.LOCAL_DB_NAMES ?? "madrasa,madrasa_test").split(",");

async function main() {
  const firstRun = !fs.existsSync(path.join(databaseDir, "PG_VERSION"));
  const pg = new EmbeddedPostgres({
    databaseDir,
    user: "madrasa",
    password: "madrasa_local_only",
    port,
    persistent: true,
    // Bangla text requires UTF-8. On Windows initdb otherwise defaults to WIN1252.
    initdbFlags: ["--encoding=UTF8", "--locale=C", "--lc-collate=C", "--lc-ctype=C"],
    onLog: () => {},
  });

  if (firstRun) {
    console.log("Initialising local PostgreSQL cluster…");
    await pg.initialise();
  }
  await pg.start();

  for (const name of databases) {
    try {
      await pg.createDatabase(name);
      console.log(`Created database "${name}"`);
    } catch {
      // already exists
    }
  }

  console.log(`\nLocal PostgreSQL running on port ${port}`);
  console.log(`DATABASE_URL=postgresql://madrasa:madrasa_local_only@localhost:${port}/madrasa`);
  console.log("Press Ctrl+C to stop.\n");

  const shutdown = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  setInterval(() => {}, 1 << 30);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
