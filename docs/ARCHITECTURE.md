# Architecture

## Overview

One Next.js 16 application serves both the public website and the admin dashboard from one PostgreSQL database.

```
Browser ──► proxy.ts (locale redirect, optimistic admin gate)
              │
              ├─ /bn/*, /en/*        public website  (Server Components, "use cache" + tags)
              ├─ /admin/*            admin app       (dynamic, session + permission checks)
              ├─ /api/admin/*        uploads, private files, exports, templates (authorised)
              ├─ /media/*            public files from local storage
              └─ Server Actions      all mutations (admin + public forms)
                     │
                     ▼
             src/server/*  ──►  Prisma 7 (adapter-pg)  ──►  PostgreSQL
                     │
                     └────►  Storage driver: Cloudinary | local disk
```

## Rendering & caching

- **Cache Components** is enabled. Public data functions in `src/server/queries/*` use `"use cache"` with `cacheLife("content")` (5-minute revalidate, 1-day expiry) and a **tag** per content area (`src/server/cache.ts`).
- Public pages live under the `[lang]` root segment with `generateStaticParams` for `bn` and `en`, so each page is prerendered per language. Pages that read `searchParams` or unknown slugs render their dynamic part inside `<Suspense>` (Partial Prerendering).
- Every admin mutation calls `invalidate(...tags)` → `updateTag`, expiring cached data immediately (read-your-own-writes). The 5-minute revalidation picks up scheduled publications.
- Admin routes set `instant = false` and render on demand; nothing personal is cached on the server.
- Client navigation components (header nav, language switch) read the URL inside `<Suspense>` with a hook-free fallback so the shell stays static.

## Internationalisation

- URL-based locales (`/bn`, `/en`). `/` redirects using the visitor's saved choice (cookie) or the administrator's **primary display language**.
- UI strings: typed dictionaries in `src/lib/i18n/dictionaries`. Content: paired columns (`titleBn` / `titleEn`) with automatic fallback (`pick`).
- Dates/times are formatted in `Asia/Dhaka` with Bengali digits and month names for `bn`. Identifier input accepts Bengali digits everywhere.
- Fonts: Hind Siliguri + Inter (body), Noto Serif Bengali + Source Serif 4 (display), Amiri (Arabic), self-hosted by `next/font`.

## Security layers

`proxy.ts` (cookie presence only) → `requirePagePermission` / `adminAction` / `authorize` (session + permission from DB) → Zod validation → service logic → audit log. See [SECURITY.md](SECURITY.md).

## Results subsystem

| Module | Role |
| --- | --- |
| `src/lib/grading.ts` | Pure grading engine (bands, pass marks, GPA, optional subject, fail rule) |
| `src/lib/result-import.ts` | Pure parsers for tables and PDF/OCR text lines; row validation & duplicate detection |
| `src/server/results/service.ts` | Load rules, compute & save results transactionally, revisions, merit |
| `src/server/results/import-service.ts` | PDF text extraction (unpdf, positioned items → rows), file parsing, staged re-validation |
| `src/server/results/lookup.ts` | Public lookup returning a serialisable marksheet DTO |
| `src/server/results/readiness.ts` | Publication blockers and warnings |
| `src/components/public/results/*` | Search form (Server Action) and marksheet (screen, print and A4 PDF) |

Import lifecycle: **upload (private) → parse → stage rows (`ResultImportRow`) → validate → human review/edit/skip/overwrite → confirm → commit (re-validated) → results (unpublished) → publish (separate permission)**.

The marksheet PDF is generated in the browser from the A4 layout (modern-screenshot + jsPDF) so that Bangla conjuncts are shaped correctly by the browser's text engine; *Print* produces vector output.

## Data model (main groups)

- **Identity:** `User`, `Role`, `Permission`, `RolePermission`, `UserRole`, `Session`, `RateLimit`, `AuditLog`
- **Media:** `MediaAsset` (metadata + storage key; files live in object storage)
- **Website:** `InstitutionSettings`, `SocialLink`, `PageSeo`, `HomeSection`, `HomeContent`, `HeroSlide`, `Announcement`, `Achievement`, `AboutContent`, `CommitteeMember`, `Facility`, `SitePage`, `Category`, `Notice`, `NoticeImage`, `NewsPost`, `Event`, `GalleryAlbum`, `GalleryImage`, `ContactMessage`
- **Academic:** `AcademicYear`, `Department`, `Program`, `Class`, `Section`, `Subject`, `ClassSubject`, `ClassRoutine`, `RoutineSlot`, `CalendarEvent`, `AcademicDocument`
- **People:** `Employee` (teachers & staff), `Student`, `Guardian`, `Enrollment` (unique student/year, section/year/roll, year/registration)
- **Attendance & fees:** `AttendanceSession`, `AttendanceRecord`, `FeeCategory`, `FeeRecord`, `FeePayment`
- **Examinations:** `GradingScheme`, `GradeBand`, `Examination`, `ExaminationClass`, `ExaminationSubject`, `StudentResult` (unique per exam-class + registration), `ResultSubjectMark`, `ResultRevision`, `ResultImport`, `ResultImportRow`, `ResultDocument`
- **Admission:** `AdmissionSession`, `AdmissionSessionClass`, `AdmissionDate`, `AdmissionApplication`, `AdmissionApplicationDocument`

Soft deletion (`deletedAt`) is used for people and publishable content; configuration rows are deleted only when unused.
