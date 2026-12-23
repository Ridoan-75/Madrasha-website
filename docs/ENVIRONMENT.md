# Environment variables

All variables are validated at start-up (`src/lib/env.ts`); an invalid configuration fails fast with a list of problems. Only variables prefixed `NEXT_PUBLIC_` ever reach the browser — every secret stays server-side (`server-only` modules).

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | — | PostgreSQL connection string used by the app (pooled is fine). Must be a UTF-8 database. |
| `DIRECT_DATABASE_URL` | for pooled DBs | — | Direct (non-pooled) URL used only by `prisma migrate` and backups. |
| `APP_URL` | yes (prod) | `http://localhost:3000` | Public canonical URL without trailing slash. Used for canonical links, Open Graph and the sitemap. |
| `APP_SECRET` | yes | — | ≥ 32 random characters. Keys the HMAC used to hash IP addresses for rate limiting and audit logs. Rotating it resets rate-limit counters. |
| `STORAGE_DRIVER` | no | `local` | `local` or `cloudinary`. Use `cloudinary` on serverless hosts. |
| `LOCAL_STORAGE_DIR` | no | `./storage` | Folder for uploaded files when `STORAGE_DRIVER=local`. Keep it outside the web root and back it up. |
| `CLOUDINARY_CLOUD_NAME` | with cloudinary | — | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | with cloudinary | — | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | with cloudinary | — | Cloudinary API secret (server only). |
| `CLOUDINARY_FOLDER` | no | `madrasa` | Folder prefix for all uploads. |
| `UPLOAD_MAX_IMAGE_MB` | no | `4` | Maximum image size accepted by the server (after browser downscaling). |
| `UPLOAD_MAX_DOCUMENT_MB` | no | `4` | Maximum PDF/CSV/XLSX size. Keep ≤ 4.5 on Vercel. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | no | — | Cloudflare Turnstile site key. When set, the widget appears on the result search, contact and admission forms. |
| `TURNSTILE_SECRET_KEY` | with site key | — | Turnstile secret, verified server-side. |
| `TRUSTED_PROXY_COUNT` | no | `1` | Number of trusted proxies appending to `X-Forwarded-For` (Vercel: 1). |
| `CLIENT_IP_HEADER` | Netlify | — | Header set by the hosting platform with the real client IP. **Netlify: `x-nf-client-connection-ip`.** Leave empty on Vercel and self-hosted setups (a client could spoof it there). |
| `TEST_DATABASE_URL` | tests only | local `madrasa_test` | Separate database for automated tests. Never point it at real data. |

Provisioning-only (never stored in `.env` on servers):

| Variable | Description |
| --- | --- |
| `SUPER_ADMIN_PASSWORD` | Lets `npm run admin:create` run non-interactively. Remove it immediately afterwards. |
| `LOCAL_DB_PORT`, `LOCAL_DB_NAMES` | Options for `npm run db:local` (development PostgreSQL). |

Generate secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Never commit `.env` files. `.gitignore` excludes every `.env*` except `.env.example`.
