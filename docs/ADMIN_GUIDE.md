# Administrator guide

## First-time setup checklist

The dashboard shows a checklist until these are done.

1. **Institution settings** — official Bangla and English names, EIIN and madrasa code *only if issued*, affiliation, establishment year, address, phones, email, office hours, map coordinates, logo, favicon, principal and principal's message, footer text, default language, feature switches (public result search, online admission, contact form).
2. **Academic setup** — create the academic year (mark one as *current*), departments, programs (e.g. Ebtedayee, Dakhil, Hifz), classes with a unique short code, sections, and subjects. Assign subjects and teachers to classes per year.
3. **Teachers & staff** — add profiles; only *Active* profiles marked *Show on website* appear publicly. Phone/email stay private unless enabled per person.
4. **Homepage** — choose which sections appear and in which order, add real campus photographs as hero images, write the introduction, announcements and verified achievements. Sections without content are hidden automatically.
5. **Pages & About** — history, mission, vision, objectives, values, founder, recognition, infrastructure, committee members, facilities, custom pages and page SEO.
6. **Staff accounts** — create accounts for colleagues with the least-privileged role that fits their work.

## Roles

| Role | Can | Cannot |
| --- | --- | --- |
| Super Admin | Everything, including staff accounts and role permissions | — |
| Admin | All institutional modules, settings, audit log | Manage staff accounts or roles |
| Editor | Homepage, pages, notices, news, events, gallery, media, messages, admission information | Results, students, settings, security |
| Academic Manager | Academic setup, routines, calendar, documents, students, attendance, staff profiles, admission review | Publish results, accounts |
| Result Manager | Examinations, marks, imports, grading schemes, publication, result export | Staff accounts, website content |

Super Admins can edit the permissions of every role except Super Admin, and create custom roles (**Staff accounts → Roles & permissions**). Permissions are enforced on the server for every page, action, upload and export — hiding a menu item is only cosmetic.

## Content workflow

- **Draft** content is never public. **Published** content with a future *Publish at* time is *scheduled* and appears automatically within about five minutes of that time. **Unpublished/archived** content disappears immediately.
- Use **Preview** on notices to check both languages before publishing.
- Bangla and English fields are independent; if one is empty, visitors see the other.
- Notices can carry a PDF (viewable in the browser and downloadable) and images. *Pinned* notices stay on top; *Hide after* removes a notice automatically.

## Examinations and results

1. **Grading scheme** (Results → Grading schemes). The provided *Bangladesh 5-point GPA scale* is a template marked **not verified**. Check every band, the pass rule and the optional-subject rule against the official rules for your examination (board circular or madrasa regulations), adjust if needed, then **Mark as verified**. Editing a scheme removes its verification.
2. **Examination** — create it for an academic year, then **Add class** for every class that sits it (subjects can be copied from the class's subject assignments).
3. **Subjects** — set full marks, pass marks, optional (4th) subjects and whether each counts towards GPA. Exam dates/times appear on the public exam routine while the examination is *Scheduled* or *Ongoing*.
4. **Enter marks** — either the *Marks entry* grid (type marks, `A`/`AB` for absent, Enter moves down) or **Import**:
   - **CSV/Excel (recommended):** download the class template (pre-filled with enrolled students), fill marks, upload.
   - **PDF with text:** rows are recognised automatically; every row is flagged for verification.
   - **Scanned PDF:** optional OCR runs in your browser. Expect mistakes; check every value or use the template instead.
   Imported rows are **staged**. Review them: fix errors, *Skip* bad rows, tick *Overwrite* for duplicates you intend to replace, confirm that you compared them with the original sheet, then **Save**. Saving never publishes.
5. **Review** — the *Overview* tab shows pass/fail counts and blockers. *Send for review* lets a colleague with publication rights check.
6. **Publish** — requires a verified grading scheme, subjects and at least one result. Once published, students find their own result by examination, year, class, roll and registration number. Nothing else (no lists, no names) is searchable.
7. **Corrections** after publication require a reason; each change is stored as a revision (*History*) and in the audit log. *Withhold* or *Unpublish* (with a reason) hides results immediately.
8. **Merit positions** — *Calculate merit positions* ranks passed students by GPA, then total marks. Show them on marksheets via *Settings*.

### Result rules applied by the engine

- Subject grade from percentage bands; marks below the subject's pass marks, or absence, give the failing grade.
- GPA = average of compulsory GPA subjects' points + optional-subject points above the scheme threshold, capped at the maximum, **truncated** (never rounded up) to two decimals.
- If the scheme says so, failing any compulsory subject fails the result with GPA 0.00. Failing only the optional subject does not.
- Missing marks make a result *Incomplete* (no GPA). Absent in every subject makes it *Absent*.

## Students

Register students one by one or import CSV/Excel (template available). Roll numbers are unique within a section and registration numbers within an academic year; duplicates are rejected. Student personal details are visible only to staff with student permissions; exports require *students.export* and are audited.

## Admission

Create an **Admission session** with eligibility, required documents, procedure, fees, important dates and the classes that are open (with seats). To accept online applications, enable it both in the session (with an opening/closing window) and in Institution settings. Applicants upload a photo and up to three documents (1 MB each), stored privately. Review applications, verify documents, set statuses and **Enroll** accepted applicants as students.

## Fees

Create fee categories, then **Create dues** for a class/section and period. Record a payment only when money has actually been received (non-cash payments require a reference). A due's status is calculated from its valid payments; payments can be voided with a reason but are never deleted. Print receipts from the fee record. No online payment is processed.

## Attendance

Open the register for a section and date: everyone starts as present, mark the exceptions, save. Reports show present/late/excused/absent counts and attendance percentages for any period.

## Accounts and security

- New accounts get a temporary password and must change it at first sign-in.
- Five failed sign-ins lock an account for 15 minutes; a Super Admin can unlock it.
- Changing a password signs out other devices. Super Admins can sign a colleague out everywhere.
- There must always be at least one active Super Admin.
