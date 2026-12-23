import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { DataTable, RowLink } from "@/components/admin/data-table";
import { AdminPage } from "@/components/admin/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { deleteGradingScheme } from "@/server/actions/admin/results-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";

export const metadata = { title: "Grading schemes" };

export default async function GradingList() {
  await requirePagePermission("grading.manage");
  const rows = await db.gradingScheme.findMany({ orderBy: { createdAt: "asc" }, include: { _count: { select: { bands: true, examClasses: true } } } });
  return (
    <AdminPage title="Grading schemes" description="Grading rules are configurable because not every examination uses the same rules. A scheme must be verified before results that use it can be published." crumbs={[{ label: "Results", href: "/admin/results" }, { label: "Grading" }]} actions={<Button asChild><Link href="/admin/results/grading/new"><Plus aria-hidden /> New scheme</Link></Button>}>
      <DataTable
        caption="Grading schemes"
        rows={rows}
        rowKey={(r) => r.id}
        columns={[
          { key: "name", header: "Scheme", mobile: "primary", cell: (r) => <RowLink href={`/admin/results/grading/${r.id}`} sub={r.description.slice(0, 90)}>{r.name}</RowLink> },
          { key: "verified", header: "Verification", cell: (r) => (r.isVerified ? <Badge tone="success">Verified</Badge> : <Badge tone="warning">Not verified</Badge>) },
          { key: "bands", header: "Bands", cell: (r) => r._count.bands },
          { key: "used", header: "Used by", cell: (r) => `${r._count.examClasses} class(es)` },
        ]}
        actions={(r) => (r._count.examClasses === 0 ? <ConfirmAction action={deleteGradingScheme.bind(null, { id: r.id })} title="Delete this scheme?" description="This cannot be undone." confirmLabel="Delete" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /></Button>} /> : null)}
      />
    </AdminPage>
  );
}
