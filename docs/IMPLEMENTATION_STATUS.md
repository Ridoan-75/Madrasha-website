# Implementation status

Status as of this build. "Verified" means exercised by automated tests and/or inspected in a real browser during development.

## Phases

| Phase | Status |
| --- | --- |
| 1 — Architecture & database (55 models, migration, seed) | Done |
| 2 — Design system & public website | Done |
| 3 — Authentication & admin shell | Done |
| 4 — Content management & institutional modules | Done |
| 5 — Students & academic management (incl. attendance, fees) | Done |
| 6 — Results (manual, CSV/Excel/PDF/OCR import, publication) | Done |
| 7 — Mobile & accessibility | Done (see verification below) |
| 8 — Security hardening & automated tests | Done (77 unit/integration + 28 e2e tests passing) |
| 9 — Deployment preparation & documentation | Done (not yet deployed to a live host) |

## Verification performed

- `next build` (production) succeeds; `tsc --noEmit` and ESLint report no errors.
- **Unit tests (55):** grading engine, import parsing/validation, i18n formatting, sanitisation, input validation, password policy, role definitions.
- **Integration tests (22, real PostgreSQL):** result lookup isolation (wrong roll/registration/class/year, unpublished, withheld, deleted), generic errors, rate limiting, Bengali-digit input, server-side authorization, revisions with reasons, publication permissions and verified-scheme rule, CSV staging/duplicates/commit (nothing saved before confirmation, nothing published), real PDF text extraction flagged for review, sign-in (generic errors, lockout, disabled accounts, forged tokens, forced password change).
- **End-to-end (28, Chromium desktop + Pixel 7):** public admission application and contact form without an account, invalid mobile number rejected, public pages without login in both languages, language switching, PDF notice, hidden drafts/scheduled notices, 404s, result search success/failure and no data in URLs, no horizontal overflow at 320/375/768/1024/1440/1920 px, sitemap/robots, admin and API protection, no sign-up routes, editor restrictions, security headers, publish/unpublish reflected publicly, results workspace, mobile admin (drawer, tab bar, forms, no overflow).
- Visual review of rendered pages (homepage, results/marksheet, generated PDF, admin dashboard, notice editor) at mobile and desktop widths.

## Known limitations and honest notes

- **Admin interface language:** the admin UI is in English; all content fields are bilingual. Translating the admin UI would use the same dictionary approach as the public site.
- **Marksheet PDF** is rendered from the browser (image-based, ~300 KB per page) to guarantee correct Bangla shaping; its text is not selectable. *Print → Save as PDF* yields a vector PDF.
- **OCR** for scanned PDFs runs in the browser via tesseract.js and downloads the engine and Bangla/English language data from jsDelivr on first use. It was implemented but not exercised against a real scanned result sheet in this environment; OCR rows are always flagged for review. CSV/Excel remains the reliable path.
- **PDF text extraction** uses heuristics (roll, 6–20 digit registration, marks in subject order). Unusual layouts may not be recognised; every row must be reviewed.
- **Cloudinary driver** follows the official SDK but was not run against a live Cloudinary account here (local storage was used for all tests). Verify uploads, private downloads and deletions after configuring credentials.
- **Turnstile** is wired into all public forms but untested without real keys.
- **Not-found pages for unknown slugs** (e.g. an unpublished notice) return the not-found page with `noindex` and HTTP 200 — inherent to streaming with Next.js Cache Components. Fully unknown paths return 404.
- **No staff two-factor authentication or email-based password reset** (resets are done by a Super Admin). Recommended next enhancements: TOTP 2FA, email notifications for new applications/messages.
- **No online payments** by design; fees record verified offline payments only.
- **Rich text** does not embed images inline; images are attached to notices separately or used as cover images.
- **Unsaved-change warnings** cover tab close/reload and in-app link clicks; browser Back inside the app is not intercepted.
- Every class has at least one section (created automatically), so roll numbers are always unique within a section.

## Suggested next steps before go-live

1. Deploy to a preview environment with production-like settings (managed PostgreSQL, Cloudinary) and run `npm run test:e2e` against it with `E2E_BASE_URL` after loading demo data into a **staging** database.
2. Enter the official institution details and verify the grading scheme with the examination controller.
3. Enable Turnstile and the hosting provider's firewall.
4. Configure off-site backups and perform one restore test.
5. Train staff using [ADMIN_GUIDE.md](ADMIN_GUIDE.md).
