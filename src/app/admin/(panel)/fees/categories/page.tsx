import { Pencil, Plus } from "lucide-react";
import { CrudDialog, type FieldDef } from "@/components/admin/crud-dialog";
import { DataTable, StatusBadge } from "@/components/admin/data-table";
import { AdminPage } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { saveFeeCategory } from "@/server/actions/admin/fee-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual } from "@/server/queries/admin";

export const metadata = { title: "Fee categories" };

const FIELDS: FieldDef[] = [
  { type: "bilingual", name: "name", label: "Name", required: true },
  { type: "text", name: "code", label: "Code", required: true, hint: "e.g. TUITION, ADMISSION, EXAM" },
  { type: "number", name: "defaultAmount", label: "Default amount (৳)" },
  { type: "select", name: "frequency", label: "Frequency", options: [{ value: "MONTHLY", label: "Monthly" }, { value: "ANNUAL", label: "Annual" }, { value: "ONE_TIME", label: "One-time" }, { value: "PER_EXAM", label: "Per examination" }] },
  { type: "bilingual", name: "description", label: "Description", multiline: true, rows: 2 },
  { type: "number", name: "sortOrder", label: "Order", step: "1" },
  { type: "switch", name: "isActive", label: "Active" },
];

export default async function FeeCategories() {
  await requirePagePermission("fees.manage");
  const rows = await db.feeCategory.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { records: true } } } });
  return (
    <AdminPage title="Fee categories" crumbs={[{ label: "Fees", href: "/admin/fees" }, { label: "Categories" }]} actions={<CrudDialog title="New fee category" fields={FIELDS} action={saveFeeCategory} defaults={{ code: "", nameBn: "", nameEn: "", descriptionBn: "", descriptionEn: "", defaultAmount: 0, frequency: "MONTHLY", isActive: true, sortOrder: rows.length }} trigger={<Button><Plus aria-hidden /> New category</Button>} />}>
      <DataTable
        caption="Fee categories"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No fee categories."
        columns={[
          { key: "name", header: "Category", mobile: "primary", cell: (r) => <span className="font-medium">{bilingual(r.nameBn, r.nameEn)} <code className="ms-1 text-xs text-sand-500">{r.code}</code></span> },
          { key: "amount", header: "Default", cell: (r) => `৳${r.defaultAmount.toNumber().toLocaleString("en-IN")}` },
          { key: "freq", header: "Frequency", cell: (r) => r.frequency.replace("_", " ").toLowerCase() },
          { key: "records", header: "Dues", cell: (r) => r._count.records },
          { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} /> },
        ]}
        actions={(r) => <CrudDialog title="Edit fee category" fields={FIELDS} action={saveFeeCategory} defaults={{ id: r.id, code: r.code, nameBn: r.nameBn, nameEn: r.nameEn, descriptionBn: r.descriptionBn, descriptionEn: r.descriptionEn, defaultAmount: r.defaultAmount.toNumber(), frequency: r.frequency, isActive: r.isActive, sortOrder: r.sortOrder }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />}
      />
    </AdminPage>
  );
}
