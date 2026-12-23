# Backup and restore

Back up **both** the database and the uploaded files. Backups contain personal data: store them encrypted, off-site, with restricted access, and test restores regularly.

## What to back up

| Data | Location | How |
| --- | --- | --- |
| Database (all records, results, audit log) | PostgreSQL | Provider backups/PITR **and** periodic `pg_dump` |
| Uploaded files with `STORAGE_DRIVER=cloudinary` | Cloudinary | Cloudinary backup add-on, or periodic export via the Admin API |
| Uploaded files with `STORAGE_DRIVER=local` | `LOCAL_STORAGE_DIR` | Included by `npm run backup`, or file-system snapshots |
| Configuration | Hosting environment variables | Keep an encrypted copy in a password manager |

## Recommended schedule

- Provider automated daily backups with 7–30 days retention (and point-in-time recovery if available).
- A weekly logical dump (`npm run backup`) copied off-site, kept for at least 3 months.
- An extra manual backup **before** large imports, result publications at the end of term, or upgrades.

## Creating a backup

Requires PostgreSQL client tools (`pg_dump`, `pg_restore`) matching your server's major version.

```bash
# Uses DIRECT_DATABASE_URL if set, otherwise DATABASE_URL
npm run backup                     # → backups/<timestamp>/database.dump (+ storage/ when local)
npm run backup -- --out /secure/backups
```

Manual equivalent:

```bash
pg_dump --format=custom --no-owner --no-privileges --file=madrasa.dump "$DIRECT_DATABASE_URL"
```

## Restoring

1. Put the site in maintenance (or stop the app) to avoid writes during the restore.
2. Restore into an **empty** database (preferably a new one, then switch `DATABASE_URL`):
   ```bash
   createdb -E UTF8 madrasa_restored        # or create it in the provider console (UTF-8)
   pg_restore --no-owner --no-privileges --dbname "<new database URL>" backups/<timestamp>/database.dump
   ```
   To restore over an existing database instead: `pg_restore --clean --if-exists --no-owner --dbname "<URL>" database.dump`.
3. Apply any newer migrations: `DATABASE_URL=<new URL> npx prisma migrate deploy`.
4. For local storage, copy the backed-up `storage/` folder back to `LOCAL_STORAGE_DIR`.
5. Start the app, sign in, and spot-check: settings, a published result search, a notice PDF and an image.
6. Sessions are restored too; to force everyone to sign in again run `DELETE FROM "Session";`.

## Restore test (do this quarterly)

Restore the latest dump into a temporary database, run `npx tsx scripts/check-db.ts` against it, compare record counts with production (students, results, notices), then delete the temporary database.
