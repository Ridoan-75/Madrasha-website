/**
 * Database + local file backup.
 *
 *   npm run backup                 → ./backups/<timestamp>/database.dump (+ storage copy)
 *   npm run backup -- --out D:/bk  → custom destination
 *
 * Requires the PostgreSQL client tools (pg_dump) on PATH. Uses DIRECT_DATABASE_URL
 * when set (pooled URLs are not suitable for dumps). Cloudinary files are not
 * copied — enable Cloudinary's own backup or export them separately (see docs/BACKUP.md).
 */
import "dotenv/config";
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

async function main() {
  const url = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const outIndex = process.argv.indexOf("--out");
  const root = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : "backups");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = path.join(root, stamp);
  await fs.mkdir(dir, { recursive: true });

  const dump = path.join(dir, "database.dump");
  const result = spawnSync("pg_dump", ["--format=custom", "--no-owner", "--no-privileges", `--file=${dump}`, url], { stdio: "inherit" });
  if (result.error) throw new Error(`pg_dump could not be started (${result.error.message}). Install the PostgreSQL client tools.`);
  if (result.status !== 0) throw new Error(`pg_dump failed with exit code ${result.status}`);

  if ((process.env.STORAGE_DRIVER ?? "local") === "local") {
    const storage = path.resolve(process.env.LOCAL_STORAGE_DIR ?? "./storage");
    try {
      await fs.cp(storage, path.join(dir, "storage"), { recursive: true });
    } catch {
      console.warn(`No local storage folder found at ${storage}; skipped.`);
    }
  }
  const size = (await fs.stat(dump)).size;
  await fs.writeFile(path.join(dir, "README.txt"), `Backup created ${new Date().toISOString()}\nRestore: pg_restore --clean --if-exists --no-owner --dbname "<DATABASE_URL>" database.dump\n`);
  console.log(`Backup written to ${dir} (database ${(size / 1024 / 1024).toFixed(1)} MB)`);
  console.log("Store backups encrypted and off-site. They contain personal data of students and staff.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
