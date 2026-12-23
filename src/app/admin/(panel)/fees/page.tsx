import Link from "next/link";
import { Plus, Tags } from "lucide-react";
import { CrudDialog } from "@/components/admin/crud-dialog";
import { AdminPagination, DataTable, FilterBar, RowLink, StatusBadge } from "@/components/admin/data-table";
import { AdminPage, EmptyPanel, StatCard } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import type { Prisma } from "@/generated/prisma/client";
import { formatDateOnly } from "@/lib/i18n/format";
import { generateDues } from "@/server/actions/admin/fee-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { pageParams } from "@/server/queries/admin";
import { classOptions, sectionOptions, yearOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Fees" };

const taka = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default async function FeesAdmin(props: PageProps<"/admin/fees">) {
  await requirePagePermission("fees.manage");
  const { get, page, skip, take } = pageParams(await props.searchParams);
  const [years, classes, sections, categories] = await Promise.all([yearOptions(), classOptions(), sectionOptions(), db.feeCategory.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } })]);
  const current = await db.academicYear.findFirst({ where: { isCurrent: true } });
  const yearId = get("year") || current?.id || years[0]?.value || "";
  const status = get("status");
  const classId = get("class");
  const categoryId = get("category");
  const q = get("q");
  const where: Prisma.FeeRecordWhereInput = {
    academicYearId: yearId,
    ...(status ? { status: status as "UNPAID" } : {}),
    ...(classId ? { enrollment: { classId } } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(q ? { OR: [{ student: { nameEn: { contains: q, mode: "insensitive" } } }, { student: { nameBn: { contains: q } } }, { student: { studentCode: { contains: q.toUpperCase() } } }, { periodLabel: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [total, rows, sums, collected] = await Promise.all([
    db.feeRecord.count({ where }),
    db.feeRecord.findMany({ where, orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }], skip, take, include: { student: true, category: true, enrollment: { include: { class: true, section: true } }, payments: { where: { voidedAt: null } } } }),
    db.feeRecord.aggregate({ where: { academicYearId: yearId, status: { notIn: ["CANCELLED", "WAIVED"] } }, _sum: { amount: true, discount: true } }),
    db.feePayment.aggregate({ where: { voidedAt: null, feeRecord: { academicYearId: yearId } }, _sum: { amount: true } }),
  ]);
  const billed = (sums._sum.amount?.toNumber() ?? 0) - (sums._sum.discount?.toNumber() ?? 0);
  const paid = collected._sum.amount?.toNumber() ?? 0;
  return (
    <AdminPage
      title="Fees"
      description="Dues and payments recorded by the office. A due is marked paid only when verified payment records cover it. No online payment is processed."
      crumbs={[{ label: "Fees" }]}
      actions={
        <>
          <Button asChild variant="outline"><Link href="/admin/fees/categories"><Tags aria-hidden /> Fee categories</Link></Button>
          {categories.length && years.length ? (
            <CrudDialog
              title="Create dues for a class"
              description="One due per active student. Students who already have this due for the same period are skipped."
              fields={[
                { type: "select", name: "categoryId", label: "Fee category", options: categories.map((c) => ({ value: c.id, label: `${c.nameEn || c.nameBn} (${c.code})` })), required: true },
                { type: "select", name: "academicYearId", label: "Academic year", options: years, required: true },
                { type: "select", name: "classId", label: "Class", options: classes, required: true },
                { type: "select", name: "sectionId", label: "Section", options: sections, placeholder: "All sections" },
                { type: "text", name: "periodLabel", label: "Period", required: true, hint: "e.g. January 2027, Annual 2027" },
                { type: "number", name: "amount", label: "Amount (৳)", required: true },
                { type: "date", name: "dueDate", label: "Due date" },
              ]}
              action={generateDues}
              defaults={{ categoryId: categories[0].id, academicYearId: yearId, classId: classes[0]?.value ?? "", sectionId: "", periodLabel: "", amount: categories[0].defaultAmount.toNumber(), dueDate: "" }}
              submitLabel="Create dues"
              successMessage="Dues created"
              trigger={<Button><Plus aria-hidden /> Create dues</Button>}
            />
          ) : null}
        </>
      }
    >
      {!categories.length ? (
        <EmptyPanel title="Create a fee category first" body="For example: monthly tuition, admission fee, examination fee." action={<Button asChild><Link href="/admin/fees/categories">Fee categories</Link></Button>} />
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatCard label="Billed this year" value={taka(billed)} />
            <StatCard label="Collected (verified)" value={taka(paid)} />
            <StatCard label="Outstanding" value={taka(Math.max(0, billed - paid))} />
          </div>
          <FilterBar
            action="/admin/fees"
            q={q}
            placeholder="Student name, ID or period…"
            filters={[
              { name: "year", label: "Year", value: yearId, options: years },
              { name: "class", label: "Class", value: classId, options: classes },
              { name: "category", label: "Category", value: categoryId, options: categories.map((c) => ({ value: c.id, label: c.nameEn || c.nameBn })) },
              { name: "status", label: "Status", value: status, options: ["UNPAID", "PARTIAL", "PAID", "WAIVED", "CANCELLED"].map((s) => ({ value: s, label: s.toLowerCase() })) },
            ]}
          />
          <DataTable
            caption="Fee records"
            rows={rows}
            rowKey={(r) => r.id}
            empty="No dues match these filters."
            columns={[
              { key: "student", header: "Student", mobile: "primary", cell: (r) => <RowLink href={`/admin/fees/${r.id}`} sub={`${r.student.studentCode}${r.enrollment ? ` · ${r.enrollment.class.nameEn || r.enrollment.class.nameBn} ${r.enrollment.section.name} · roll ${r.enrollment.roll}` : ""}`}>{r.student.nameEn || r.student.nameBn}</RowLink> },
              { key: "fee", header: "Fee", cell: (r) => <span>{r.category.nameEn || r.category.nameBn}<span className="block text-xs text-sand-500">{r.periodLabel}</span></span> },
              { key: "amount", header: "Payable", align: "end", cell: (r) => <span className="tabular">{taka(r.amount.toNumber() - r.discount.toNumber())}</span> },
              { key: "paid", header: "Paid", align: "end", cell: (r) => <span className="tabular">{taka(r.payments.reduce((s, p) => s + p.amount.toNumber(), 0))}</span> },
              { key: "due", header: "Due date", cell: (r) => (r.dueDate ? formatDateOnly(r.dueDate, "en", "short") : "—") },
              { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
            ]}
          />
          <AdminPagination basePath="/admin/fees" page={page} pageCount={Math.ceil(total / take)} total={total} params={{ q, year: yearId, class: classId, category: categoryId, status }} />
        </>
      )}
    </AdminPage>
  );
}
