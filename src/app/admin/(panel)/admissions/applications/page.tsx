import { AdminPagination, DataTable, FilterBar, RowLink, StatusBadge } from "@/components/admin/data-table";
import { AdminPage } from "@/components/admin/page";
import type { Prisma } from "@/generated/prisma/client";
import { formatDateTime } from "@/lib/i18n/format";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { pageParams } from "@/server/queries/admin";
import { classOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Admission applications" };

const STATUSES = ["SUBMITTED", "UNDER_REVIEW", "DOCUMENTS_REQUIRED", "ACCEPTED", "WAITLISTED", "REJECTED", "ENROLLED", "WITHDRAWN"];

export default async function Applications(props: PageProps<"/admin/admissions/applications">) {
  await requirePagePermission("admissions.review");
  const { get, page, skip, take } = pageParams(await props.searchParams);
  const q = get("q");
  const status = get("status");
  const classId = get("class");
  const session = get("session");
  const where: Prisma.AdmissionApplicationWhereInput = {
    ...(q ? { OR: [{ applicationNo: { contains: q.toUpperCase() } }, { applicantNameEn: { contains: q, mode: "insensitive" } }, { applicantNameBn: { contains: q } }, { guardianPhone: { contains: q } }] } : {}),
    ...(status ? { status: status as "SUBMITTED" } : {}),
    ...(classId ? { classId } : {}),
    ...(session ? { sessionId: session } : {}),
  };
  const [total, rows, classes, sessions, byStatus] = await Promise.all([
    db.admissionApplication.count({ where }),
    db.admissionApplication.findMany({ where, orderBy: { submittedAt: "desc" }, skip, take, include: { class: true, session: true } }),
    classOptions(),
    db.admissionSession.findMany({ orderBy: { createdAt: "desc" } }),
    db.admissionApplication.groupBy({ by: ["status"], _count: true, where: session ? { sessionId: session } : {} }),
  ]);
  return (
    <AdminPage title="Admission applications" description="Applications submitted through the public form. Applicant documents are private." crumbs={[{ label: "Admissions", href: "/admin/admissions" }, { label: "Applications" }]}>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {byStatus.map((s) => <span key={s.status} className="rounded-sm border border-sand-200 bg-white px-2.5 py-1"><StatusBadge status={s.status} /> <span className="ms-1 font-semibold tabular">{s._count}</span></span>)}
      </div>
      <FilterBar
        action="/admin/admissions/applications"
        q={q}
        placeholder="Application no., name or phone…"
        filters={[
          { name: "status", label: "Status", value: status, options: STATUSES.map((s) => ({ value: s, label: s.replace("_", " ").toLowerCase() })) },
          { name: "class", label: "Class", value: classId, options: classes },
          { name: "session", label: "Session", value: session, options: sessions.map((s) => ({ value: s.id, label: s.titleEn || s.titleBn })) },
        ]}
      />
      <DataTable
        caption="Applications"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No applications."
        columns={[
          { key: "name", header: "Applicant", mobile: "primary", cell: (r) => <RowLink href={`/admin/admissions/applications/${r.id}`} sub={r.applicationNo}>{r.applicantNameEn || r.applicantNameBn}</RowLink> },
          { key: "class", header: "Class", cell: (r) => r.class.nameEn || r.class.nameBn },
          { key: "guardian", header: "Guardian phone", cell: (r) => r.guardianPhone },
          { key: "date", header: "Submitted", cell: (r) => formatDateTime(r.submittedAt, "en", { month: "short", hour: "numeric", minute: "2-digit" }) },
          { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
      <AdminPagination basePath="/admin/admissions/applications" page={page} pageCount={Math.ceil(total / take)} total={total} params={{ q, status, class: classId, session }} />
    </AdminPage>
  );
}
