# Deployment

The application is a standard Next.js 16 app. The recommended production setup is **Vercel + a managed PostgreSQL (Neon, Supabase or similar) + Cloudinary**. Any Node.js host with a persistent disk can run it as well.

## 1. Database

1. Create a PostgreSQL 15+ database. **The database encoding must be UTF-8** (managed providers use UTF-8 by default) — Bangla text cannot be stored otherwise. `npx tsx scripts/check-db.ts` verifies the encoding.
2. Note two connection strings:
   - `DATABASE_URL` — used by the running app. A pooled URL is fine (and recommended on serverless).
   - `DIRECT_DATABASE_URL` — a direct, non-pooled URL used only by Prisma migrations. Required when `DATABASE_URL` is a PgBouncer/pooler URL.
3. Enable automated backups / point-in-time recovery at the provider (see [BACKUP.md](BACKUP.md)).

## 2. File storage (Cloudinary)

Serverless hosts have no persistent disk, so set `STORAGE_DRIVER=cloudinary` in production.

1. Create a Cloudinary account and copy *cloud name*, *API key* and *API secret*.
2. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` and optionally `CLOUDINARY_FOLDER`.
3. Public files (images, notice PDFs) use the `upload` delivery type. Private files (result sheets, student photos, admission documents, import files) use the `authenticated` type and are only ever fetched server-side with short-lived signed URLs, then streamed to authorised staff.
4. Images and PDFs are stored as separate resource types (`image` / `raw`), so Cloudinary's "PDF delivery" restriction does not affect notice PDFs.

`STORAGE_DRIVER=local` is suitable for development or a single VPS with a persistent volume (`LOCAL_STORAGE_DIR`). Files are kept outside `/public`; public files are served by `/media/...` and private files only through `/api/admin/files/...`.

## 3. Vercel

1. Import the repository in Vercel. Framework: Next.js.
2. Add the environment variables from [ENVIRONMENT.md](ENVIRONMENT.md) for the Production (and Preview) environments. Generate `APP_SECRET` with:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```
3. `vercel.json` sets the build command and function region (`iad1`, Washington, D.C.) to keep server functions close to the current Neon `us-east-2` database. For lower latency to Bangladesh users, place the database in Singapore and set the function region to `sin1` instead. The build command is:
   ```
   prisma generate && prisma migrate deploy && prisma db seed && next build
   ```
   Migrations are applied before every build; the seed is idempotent (it never overwrites content or customised role permissions).
4. Set `APP_URL` to the final domain (e.g. `https://www.example.edu.bd`). It is used for canonical URLs, Open Graph and the sitemap.
5. Add the custom domain in Vercel and enforce HTTPS (default).

**Request size limit:** Vercel limits request bodies to 4.5 MB. Uploads are capped by `UPLOAD_MAX_IMAGE_MB` / `UPLOAD_MAX_DOCUMENT_MB` (default 4 MB) and large phone photos are downscaled in the browser before upload. Split very large PDFs, or use the CSV/Excel import for results.

## 3b. Netlify (alternative)

`netlify.toml` is included (build command `npm run build:deploy`, Node 22). Netlify deploys Next.js 16 through its OpenNext adapter automatically.

1. Import the repository in Netlify.
2. In **Site configuration → Environment variables**, add the same variables as for Vercel, each with scopes **Builds** and **Functions**, plus:
   `CLIENT_IP_HEADER = x-nf-client-connection-ip` (required for correct per-visitor rate limiting on Netlify).
3. Netlify functions do not "sleep", but an idle function has a short cold start. Synchronous functions have a ~6 MB request limit (≈4.5 MB for binary uploads — the 4 MB upload limit fits) and a short default timeout (10 s on most plans). **Import large result or student files in batches of about 150–200 rows.**
4. Choose the database region close to the functions' region (see the Netlify site's *Functions → Region* setting).
5. After the first deploy, publish a test notice in the admin and confirm it appears on the public notice board within seconds, then unpublish it. This verifies cache invalidation on the platform.

## 4. First Super Admin (secure provisioning)

There is no sign-up page or endpoint. Provision the first account from a trusted machine with access to the production database:

```bash
DATABASE_URL="<production direct URL>" npm run admin:create -- --email principal@example.edu.bd --name "Full Name"
```

The password is entered with a hidden prompt (minimum 12 characters). For automated pipelines `SUPER_ADMIN_PASSWORD` can be supplied once, then removed. The script refuses to run when a Super Admin already exists unless `--additional` is passed. All further staff accounts are created in **Admin → Staff accounts**.

## 5. After the first deploy

1. Sign in at `/admin/login`.
2. Complete **Institution settings** (official names, EIIN only if issued, address, contact, logo, principal). The dashboard checklist tracks what is missing.
3. Create academic years, classes, subjects (Academic setup) and verify a grading scheme before publishing results.
4. Optionally enable Cloudflare Turnstile for public forms (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`).

## 6. Self-hosting (VPS)

```bash
npm ci
npm run db:deploy && npm run db:seed
npm run build
npm start            # port 3100; put nginx/Caddy with HTTPS in front
```

- Set `TRUSTED_PROXY_COUNT` to the number of reverse proxies that append to `X-Forwarded-For` (1 for a single nginx). This keeps rate limiting accurate and unspoofable.
- Run the process under a supervisor (systemd, pm2). Do not run `next dev` in production.
- With `STORAGE_DRIVER=local`, back up `LOCAL_STORAGE_DIR` together with the database.

## 7. Monitoring (recommended)

- **Errors:** add Sentry (`@sentry/nextjs`) or Vercel's observability. Server code only logs error messages, never request bodies or personal data — keep it that way when adding tooling.
- **Uptime:** monitor `/bn` and `/admin/login` with any uptime service.
- **Database:** enable slow-query logging and storage alerts at the provider.
- **Audit log:** review **Admin → Audit log** regularly, especially failed sign-ins and result publications.

## 8. Caching behaviour

Public pages are prerendered per language and cached with tags. Every admin change invalidates the affected tags immediately (`updateTag`), so the next visitor sees fresh content. Cached content also revalidates every 5 minutes, which is how **scheduled** notices/news become visible at their publication time without a cron job. On multi-instance self-hosted setups, configure a shared cache handler (`cacheHandlers`) so invalidations reach every instance.
