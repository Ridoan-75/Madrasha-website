import { AdminPagination, DataTable, FilterBar } from "@/components/admin/data-table";
import { AdminPage } from "@/components/admin/page";
import type { Prisma } from "@/generated/prisma/client";
import { formatDateTime } from "@/lib/i18n/format";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { pageParams } from "@/server/queries/admin";

export const metadata = { title: "Audit log" };

const GROUPS = ["auth", "user", "role", "settings", "notice", "news", "event", "gallery", "page", "student", "employee", "result", "exam", "grading", "fee", "admission", "media"];

export default async function AuditLog(props: PageProps<"/admin/audit">) {
  await requirePagePermission("audit.view");
  const { get, page, skip } = pageParams(await props.searchParams);
  const take = 50;
  const q = get("q");
  const group = get("group");
  const where: Prisma.AuditLogWhereInput = {
    ...(q ? { OR: [{ summary: { contains: q, mode: "insensitive" } }, { actorName: { contains: q, mode: "insensitive" } }] } : {}),
    ...(group ? { action: { startsWith: `${group}.` } } : {}),
  };
  const [total, rows] = await Promise.all([db.auditLog.count({ where }), db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * take + 0 * skip, take })]);
  return (
    <AdminPage title="Audit log" description="Sign-ins, content changes, result imports and publications, account and settings changes. IP addresses are stored only as keyed hashes." crumbs={[{ label: "Audit log" }]}>
      <FilterBar action="/admin/audit" q={q} placeholder="Search summaries or people…" filters={[{ name: "group", label: "Area", value: group, options: GROUPS.map((g) => ({ value: g, label: g })) }]} />
      <DataTable
        caption="Audit log"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No entries."
        columns={[
          { key: "when", header: "When", cell: (r) => <span className="whitespace-nowrap tabular">{formatDateTime(r.createdAt, "en", { month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span> },
          { key: "summary", header: "Event", mobile: "primary", cell: (r) => <span><span className="text-sand-900">{r.summary}</span><code className="mt-0.5 block text-[0.6875rem] text-sand-500">{r.action}</code></span> },
          { key: "actor", header: "By", cell: (r) => r.actorName ?? "System / anonymous" },
        ]}
      />
      <AdminPagination basePath="/admin/audit" page={page} pageCount={Math.ceil(total / take)} total={total} params={{ q, group }} />
    </AdminPage>
  );
}
