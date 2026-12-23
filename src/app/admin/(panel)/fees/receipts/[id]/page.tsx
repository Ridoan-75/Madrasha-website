import { notFound } from "next/navigation";
import { PrintButton } from "@/components/admin/print-button";
import { formatDateOnly } from "@/lib/i18n/format";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";

export const metadata = { title: "Receipt" };

export default async function Receipt(props: PageProps<"/admin/fees/receipts/[id]">) {
  await requirePagePermission("fees.manage");
  const { id } = await props.params;
  const p = await db.feePayment.findUnique({ where: { id }, include: { feeRecord: { include: { student: true, category: true, academicYear: true, enrollment: { include: { class: true, section: true } } } } } });
  if (!p || p.voidedAt) notFound();
  const s = await db.institutionSettings.findUnique({ where: { id: "default" } });
  const r = p.feeRecord;
  const rows: [string, string][] = [
    ["Receipt no.", p.receiptNo],
    ["Date", formatDateOnly(p.paidOn, "en")],
    ["Student", `${r.student.nameEn || r.student.nameBn} (${r.student.studentCode})`],
    ["Class", r.enrollment ? `${r.enrollment.class.nameEn || r.enrollment.class.nameBn} · ${r.enrollment.section.name} · Roll ${r.enrollment.roll}` : "—"],
    ["Fee", `${r.category.nameEn || r.category.nameBn} — ${r.periodLabel} (${r.academicYear.name})`],
    ["Method", `${p.method.replace("_", " ").toLowerCase()}${p.reference ? ` · ${p.reference}` : ""}`],
  ];
  return (
    <main className="mx-auto max-w-2xl px-3 py-6">
      <div className="no-print mb-4 flex justify-end"><PrintButton /></div>
      <article className="print-area rounded-md border border-sand-300 bg-white p-8">
        <header className="border-b-2 border-brand-800 pb-4 text-center">
          <p className="font-display text-xl font-semibold text-brand-900">{s?.nameBn}</p>
          <p className="text-sm text-sand-700">{s?.nameEn}</p>
          <p className="text-xs text-sand-600">{[s?.addressEn || s?.addressBn, s?.phone].filter(Boolean).join(" · ")}</p>
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-gold-700">Money receipt</p>
        </header>
        <dl className="mt-5 divide-y divide-sand-100 text-sm">
          {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-sand-600">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
        </dl>
        <p className="mt-5 flex items-baseline justify-between border-t-2 border-brand-800 pt-3 text-lg"><span>Amount received</span><strong className="tabular">৳{p.amount.toNumber().toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong></p>
        <div className="mt-14 flex justify-between text-xs text-sand-600"><span className="border-t border-sand-400 pt-1">Received by</span><span className="border-t border-sand-400 pt-1">Office seal</span></div>
      </article>
    </main>
  );
}
