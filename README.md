# Madrasa Platform

A bilingual (বাংলা / English) official website and management system for a Bangladeshi madrasa: a public institutional website and a private, role-based administration dashboard sharing one PostgreSQL database.

- **Public website** — homepage with admin-ordered sections, about, academics (programs, classes, weekly routines, calendar & holidays, documents), teachers & staff, notice board with PDF viewing/download, news, events, photo gallery with an accessible lightbox, admission information with an optional online application, contact form, and an **individual result search** with a printable A4 marksheet and PDF download.
- **Admin dashboard** — dashboard with real statistics and pending tasks; institution settings; homepage, pages and SEO; notices, news, events, gallery, media and messages; admission sessions and application review; academic setup, routines, calendar, documents and attendance; students (import/export), teachers & staff; **examinations and results** (manual entry, CSV/Excel/PDF import with review, grading schemes, publication workflow, revision history, export); fees and receipts; staff accounts, roles & permissions; audit log.
- **No public accounts.** There is no student, parent or public sign-up. Staff accounts are created by a Super Admin; the first Super Admin is provisioned from the command line.

## Technology

Next.js 16 (App Router, Cache Components, Server Actions) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Radix UI primitives · React Hook Form + Zod · Prisma 7 + PostgreSQL · Argon2id · Cloudinary (or local disk) · TipTap · unpdf / tesseract.js · Vitest · Playwright.

## Quick start (local)

Requirements: Node.js ≥ 20.19 (24 recommended). No PostgreSQL installation is needed for development.

```bash
npm install
cp .env.example .env            # then set APP_SECRET (see docs/ENVIRONMENT.md)
npm run db:local                # terminal 1: local PostgreSQL on port 54329 (UTF-8)
npm run db:deploy               # terminal 2: apply migrations
npm run db:seed                 # roles, permissions, settings placeholders, grading template
npm run admin:create -- --email you@example.com --name "Your Name"   # first Super Admin
npm run dev                     # http://localhost:3100  ·  admin at /admin/login
```

Optional sample content for preview and end-to-end tests (fictional, clearly labelled, refuses to run in production):

```bash
npm run db:demo -- --yes        # demo admin: admin@example.com / Demo-Admin-2026!
```

Docker users can run `docker compose up -d` instead of `npm run db:local`.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Develop, build, serve (port 3100) |
| `npm run lint` / `typecheck` | ESLint, TypeScript |
| `npm test` | Unit + integration tests (needs `TEST_DATABASE_URL`, local DB running) |
| `npm run test:e2e` | Playwright end-to-end tests (needs demo data) |
| `npm run db:local` | Local PostgreSQL for development |
| `npm run db:migrate` / `db:deploy` | Create a migration (dev) / apply migrations |
| `npm run db:seed` | Idempotent baseline data; `-- --reset-roles` restores default role permissions |
| `npm run admin:create` | Provision a Super Admin (hidden password prompt) |
| `npm run backup` | `pg_dump` + local storage copy into `./backups` |

## Documentation

- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — production deployment (Vercel + managed PostgreSQL + Cloudinary)
- [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) — every environment variable
- [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md) — first-time setup, roles, results workflow, imports
- [docs/SECURITY.md](docs/SECURITY.md) — implemented controls and deployment-dependent controls
- [docs/BACKUP.md](docs/BACKUP.md) — backup and restore
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — structure, caching, data model
- [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) — checklist and known limitations

## Project structure

```
prisma/              schema, migrations, baseline seed
scripts/             local DB, Super Admin provisioning, demo data, backup (dev/ = screenshot helpers)
src/app/[lang]/      public website (bn, en) — statically prerendered, tag-invalidated
src/app/admin/       login + authenticated admin application ((panel) route group)
src/app/api/admin/   uploads, private files, exports, import templates (all authorised)
src/components/      ui/ primitives · public/ website · admin/ dashboard
src/lib/             i18n, formatting, grading engine, import parsing, permissions (pure, tested)
src/server/          db, auth, security, storage, cached public queries, server actions, results services
src/validation/      Zod schemas shared by forms and Server Actions
tests/               unit, integration (real PostgreSQL), e2e (Playwright)
```

## Important notes

- Institution names, EIIN, logo, address and affiliation are **never invented**. A fresh install shows clearly marked setup placeholders until an administrator enters the official details.
- Grading rules are configurable. The seed provides a Bangladesh 5-point GPA **template marked unverified**; results cannot be published with a scheme until an authorised administrator verifies it against the official rules for that examination.
- Imported results (CSV, Excel, PDF, OCR) are staged for review and never published automatically.
