# Security

This application stores personal information about students, guardians and staff. The controls below are implemented in code; the last section lists controls that depend on how it is deployed.

## Authentication

- **No public accounts.** No sign-up page or endpoint exists. The first Super Admin is created with `npm run admin:create` (CLI, hidden password prompt); later accounts only by a user with `users.manage`.
- **Passwords** are hashed with **Argon2id** (`@node-rs/argon2`, m=19 MiB, t=2, p=1 — OWASP parameters). Minimum 12 characters, must mix letters with numbers/symbols, rejects highly repetitive strings. Plaintext passwords are never stored or logged.
- **Sessions** are random 256-bit tokens in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` and `__Host-` prefix in production). The database stores only the SHA-256 hash of the token. Idle timeout 12 h, absolute lifetime 7 days. Sessions are revoked on password change, account disable, deletion or by an administrator.
- **Sign-in throttling:** per-IP and per-account rate limits, plus a 15-minute lock after 5 consecutive failures. Responses never reveal whether an account exists; a dummy hash equalises timing for unknown emails. All attempts are audited.
- **Temporary passwords** force a change before any other action is allowed.

## Authorization

- Granular permissions (`src/lib/permissions.ts`) assigned through roles. Every admin page calls `requirePagePermission`, every Server Action is wrapped by `adminAction` (authenticate → authorize → validate), and every Route Handler calls `authorize`. Client-side menu filtering is cosmetic only.
- Role and user data are never taken from the client; permissions are loaded from the database on each request.
- Safeguards: at least one active Super Admin always remains; users cannot disable or delete themselves.

## Public result search

- Lookups run on the server through a Server Action (POST); no result data appears in URLs, and there is no public results API or listing.
- All five values (examination, year, class, roll, registration) must match a **published** result. Every mismatch returns the same generic message.
- Rate limits (PostgreSQL-backed, shared across instances): 30 searches / 10 min and 300 / day per IP, and 12 / hour per examination + class + roll (limits registration guessing even from many IPs). Optional Cloudflare Turnstile.
- Only stored, approved fields are shown; parents' names and merit positions can be hidden per examination.

## Input, output and files

- **Validation:** Zod schemas on every Server Action and public form, shared with the browser forms.
- **SQL injection:** Prisma parameterised queries only; the single raw query (rate limiter) uses tagged-template parameters.
- **XSS:** React escapes output; rich text is sanitised with an allow-list on save and again on render (no scripts, event handlers, iframes or `javascript:` URLs; external links get `rel="noopener noreferrer nofollow"`). JSON-LD escapes `<`. User-supplied links are restricted to http(s), mailto, tel and site paths.
- **CSRF:** Server Actions verify the Origin header (Next.js); state-changing Route Handlers check Origin/Host and a custom header. Cookies are `SameSite=Lax`.
- **Uploads:** purpose-based allow-lists, size limits, real type detection from file signatures (not the browser's MIME type), images re-encoded with sharp (strips EXIF/GPS, defeats polyglots), random storage keys, sanitised original names, private storage for sensitive files, per-user upload rate limits, and audit entries. SVG and HTML uploads are not accepted.
- **Exports** (students, results) require dedicated permissions, are rate-limited and audited, and neutralise spreadsheet formula injection.
- **Public forms** (contact, admission) have honeypots, rate limits, optional Turnstile and plain-text sanitisation.

## Headers

Content-Security-Policy (no plugins, no framing, restricted origins; admin routes additionally allow the OCR engine's CDN), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, HSTS in production, `X-Robots-Tag: noindex` on admin and API routes.

> **CSP note:** statically prerendered pages require `script-src 'unsafe-inline'` for Next.js bootstrap scripts. Nonce-based CSP would force every public page to render dynamically and lose static caching. The trade-off is mitigated by strict output encoding and sanitisation; revisit if the threat model changes.

## Logging & privacy

- The audit log records actor, action, entity, summary and a keyed hash of the IP address — never passwords, tokens or full personal records (only changed field names).
- Server errors log messages only, never request bodies.
- IP addresses are stored only as HMAC hashes (key: `APP_SECRET`).

## Controls that depend on deployment (must be enabled)

| Control | Where |
| --- | --- |
| HTTPS everywhere, HSTS | Hosting/CDN (Vercel enables by default; self-hosted: nginx/Caddy) |
| Database encryption at rest, network restrictions, automated backups / PITR | Database provider |
| Private Cloudinary account with 2FA; restrict API key usage | Cloudinary console |
| DDoS protection / WAF and bot management | Vercel Firewall, Cloudflare or equivalent |
| Turnstile on public forms (recommended) | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` |
| Strong unique `APP_SECRET`; secrets only in the host's environment settings | Hosting dashboard |
| 2FA on the hosting, Git and database provider accounts of everyone with access | Provider settings |
| Error monitoring with PII scrubbing | Sentry or equivalent |
| Correct `TRUSTED_PROXY_COUNT` behind custom proxies | Environment |
| Regular review of the audit log and staff accounts | Administrators |

Not implemented: two-factor authentication for staff accounts (recommended future enhancement), email-based password reset (resets are performed by a Super Admin by design, since there is no public account recovery surface).
