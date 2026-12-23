import Link from "next/link";
import { notFound } from "next/navigation";
import { Ban, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { CrudDialog } from "@/components/admin/crud-dialog";
import { DataTable, StatusBadge } from "@/components/admin/data-table";
import { AdminPage, Panel, StatCard } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { formatDateOnly, toDateInputValue } from "@/lib/i18n/format";
import { deleteDue, recordPayment, updateDue, voidPayment } from "@/server/actions/admin/fee-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";

export const metadata = { title: "Fee record" };

const taka = (n: number) => `৳${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default async function FeeRecordPage(props: PageProps<"/admin/fees/[id]">) {
  await requirePagePermission("fees.manage");
  const { id } = await props.params;
  const r = await db.feeRecord.findUnique({ where: { id }, include: { student: true, category: true, academicYear: true, enrollment: { include: { class: true, section: true } }, payments: { orderBy: { paidOn: "desc" } } } });
  if (!r) notFound();
  const valid = r.payments.filter((p) => !p.voidedAt);
  const paid = valid.reduce((s, p) => s + p.amount.toNumber(), 0);
  const payable = r.amount.toNumber() - r.discount.toNumber();
  const remaining = Math.max(0, payable - paid);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
  return (
    <AdminPage
      title={`${r.category.nameEn || r.category.nameBn} — ${r.periodLabel}`}
      description={<span className="flex flex-wrap items-center gap-2"><Link className="text-brand-700 hover:underline" href={`/admin/students/${r.studentId}`}>{r.student.nameEn || r.student.nameBn}</Link> · {r.student.studentCode} · {r.academicYear.name} <StatusBadge status={r.status} /></span>}
      crumbs={[{ label: "Fees", href: "/admin/fees" }, { label: r.student.studentCode }]}
      actions={
        <>
          {remaining > 0 && r.status !== "CANCELLED" && r.status !== "WAIVED" ? (
            <CrudDialog
              title="Record a payment"
              description="Record only money actually received and verified by the office."
              fields={[
                { type: "number", name: "amount", label: `Amount (৳) — outstanding ${taka(remaining)}`, required: true },
                { type: "date", name: "paidOn", label: "Received on", required: true },
                { type: "select", name: "method", label: "Method", options: [{ value: "CASH", label: "Cash" }, { value: "BANK", label: "Bank deposit" }, { value: "MOBILE_BANKING", label: "Mobile banking (bKash/Nagad/Rocket)" }, { value: "CHEQUE", label: "Cheque" }, { value: "OTHER", label: "Other" }] },
                { type: "text", name: "reference", label: "Transaction / cheque reference", hint: "Required for non-cash payments." },
                { type: "textarea", name: "note", label: "Note", rows: 2, span: 2 },
              ]}
              action={recordPayment}
              defaults={{ feeRecordId: r.id, amount: remaining, paidOn: today, method: "CASH", reference: "", note: "" }}
              submitLabel="Record payment"
              successMessage="Payment recorded"
              trigger={<Button><Plus aria-hidden /> Record payment</Button>}
            />
          ) : null}
          <CrudDialog
            title="Edit due"
            fields={[
              { type: "number", name: "amount", label: "Amount (৳)", required: true },
              { type: "number", name: "discount", label: "Discount / scholarship (৳)" },
              { type: "date", name: "dueDate", label: "Due date" },
              { type: "select", name: "state", label: "State", options: [{ value: "OPEN", label: "Open (status from payments)" }, { value: "WAIVED", label: "Waived" }, { value: "CANCELLED", label: "Cancelled" }] },
              { type: "textarea", name: "note", label: "Note", rows: 2, span: 2 },
            ]}
            action={updateDue}
            defaults={{ id: r.id, amount: r.amount.toNumber(), discount: r.discount.toNumber(), dueDate: r.dueDate ? toDateInputValue(r.dueDate) : "", note: r.note, state: r.status === "WAIVED" || r.status === "CANCELLED" ? r.status : "OPEN" }}
            trigger={<Button variant="outline"><Pencil aria-hidden /> Edit</Button>}
          />
          {!r.payments.length ? <ConfirmAction action={deleteDue.bind(null, { id: r.id })} title="Delete this due?" description="Only unpaid dues without payment records can be deleted." confirmLabel="Delete" redirectTo="/admin/fees" trigger={<Button variant="danger-outline"><Trash2 aria-hidden /></Button>} /> : null}
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Amount" value={taka(r.amount.toNumber())} />
          <StatCard label="Discount" value={taka(r.discount.toNumber())} />
          <StatCard label="Paid (verified)" value={taka(paid)} />
          <StatCard label="Outstanding" value={taka(remaining)} />
        </div>
        <Panel title="Payments">
          <DataTable
            caption="Payments"
            rows={r.payments}
            rowKey={(p) => p.id}
            empty="No payments recorded."
            columns={[
              { key: "receipt", header: "Receipt", mobile: "primary", cell: (p) => <span className={p.voidedAt ? "text-sand-400 line-through" : "font-mono text-sm"}>{p.receiptNo}</span> },
              { key: "date", header: "Date", cell: (p) => formatDateOnly(p.paidOn, "en", "short") },
              { key: "amount", header: "Amount", align: "end", cell: (p) => <span className="tabular">{taka(p.amount.toNumber())}</span> },
              { key: "method", header: "Method", cell: (p) => `${p.method.replace("_", " ").toLowerCase()}${p.reference ? ` · ${p.reference}` : ""}` },
              { key: "state", header: "State", cell: (p) => (p.voidedAt ? <span className="text-xs text-danger-700">Voided: {p.voidReason}</span> : "Valid") },
            ]}
            actions={(p) =>
              p.voidedAt ? null : (
                <>
                  <Button asChild size="sm" variant="ghost"><Link href={`/admin/fees/receipts/${p.id}`}><Printer aria-hidden /> Receipt</Link></Button>
                  <CrudDialog title={`Void receipt ${p.receiptNo}?`} description="The payment stays on record as voided and the due is recalculated." size="md" fields={[{ type: "text", name: "voidReason", label: "Reason", required: true }]} action={voidPayment} defaults={{ id: p.id, voidReason: "" }} submitLabel="Void payment" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Ban aria-hidden /> Void</Button>} />
                </>
              )
            }
          />
        </Panel>
      </div>
    </AdminPage>
  );
}
