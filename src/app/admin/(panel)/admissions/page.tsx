import Link from "next/link";
import { ClipboardList, Pencil, Plus } from "lucide-react";
import { DataTable, RowLink, StatusBadge } from "@/components/admin/data-table";
import { AdminPage } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/i18n/format";
import { can, requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual } from "@/server/queries/admin";

export const metadata = { title: "Admission sessions" };

export default async function AdmissionSessions() {
  const user = await requirePagePermission("admissions.manage");
  const rows = await db.admissionSession.findMany({ orderBy: { createdAt: "desc" }, include: { academicYear: true, _count: { select: { applications: true, classes: true } } } });
  return (
    <AdmissionsShell canReview={can(user, "admissions.review")}>
      <DataTable
        caption="Admission sessions"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No admission sessions. Create one to publish admission information."
        columns={[
          { key: "title", header: "Session", mobile: "primary", cell: (r) => <RowLink href={`/admin/admissions/${r.id}`} sub={r.academicYear?.name}>{bilingual(r.titleBn, r.titleEn)}</RowLink> },
          { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
          { key: "online", header: "Online", cell: (r) => (r.acceptOnlineApplications ? `Yes${r.applicationClosesAt ? ` · closes ${formatDateTime(r.applicationClosesAt, "en", { month: "short" })}` : ""}` : "No") },
          { key: "classes", header: "Classes", cell: (r) => r._count.classes },
          { key: "apps", header: "Applications", cell: (r) => r._count.applications },
        ]}
        actions={(r) => <Button asChild size="sm" variant="ghost"><Link href={`/admin/admissions/${r.id}`}><Pencil aria-hidden /> Edit</Link></Button>}
      />
    </AdmissionsShell>
  );
}

function AdmissionsShell({ children, canReview }: { children: React.ReactNode; canReview: boolean }) {
  return (
    <AdminPage
      title="Admission sessions"
      description="Admission information shown on the website and the optional online application form."
      crumbs={[{ label: "Admissions" }]}
      actions={
        <>
          {canReview ? <Button asChild variant="outline"><Link href="/admin/admissions/applications"><ClipboardList aria-hidden /> Applications</Link></Button> : null}
          <Button asChild><Link href="/admin/admissions/new"><Plus aria-hidden /> New session</Link></Button>
        </>
      }
    >
      {children}
    </AdminPage>
  );
}
