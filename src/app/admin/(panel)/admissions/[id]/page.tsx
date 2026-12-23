import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { admissionSections, emptySession } from "@/components/admin/content/admission-fields";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { CrudDialog, type FieldDef } from "@/components/admin/crud-dialog";
import { DataTable } from "@/components/admin/data-table";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage, Panel } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { formatDateOnly, toDateInputValue, toDateTimeLocalValue } from "@/lib/i18n/format";
import { deleteAdmissionClass, deleteAdmissionDate, deleteAdmissionSession, saveAdmissionClass, saveAdmissionDate, saveAdmissionSession } from "@/server/actions/admin/admission-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual } from "@/server/queries/admin";
import { classOptions, yearOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Admission session" };

export default async function AdmissionSessionPage(props: PageProps<"/admin/admissions/[id]">) {
  await requirePagePermission("admissions.manage");
  const { id } = await props.params;
  const years = await yearOptions();
  if (id === "new") {
    return (
      <AdminPage title="New admission session" crumbs={[{ label: "Admissions", href: "/admin/admissions" }, { label: "New" }]}>
        <DeclarativeForm action={saveAdmissionSession} redirectTo="/admin/admissions/:id" sections={admissionSections(years)} defaults={{ ...emptySession }} submitLabel="Create session" />
      </AdminPage>
    );
  }
  const s = await db.admissionSession.findUnique({ where: { id }, include: { classes: { include: { class: true }, orderBy: { class: { level: "asc" } } }, dates: { orderBy: [{ sortOrder: "asc" }, { date: "asc" }] }, _count: { select: { applications: true } } } });
  if (!s) notFound();
  const classes = await classOptions();
  const classFields: FieldDef[] = [
    { type: "select", name: "classId", label: "Class", options: classes, required: true },
    { type: "number", name: "seats", label: "Seats", step: "1" },
    { type: "bilingual", name: "note", label: "Note" },
  ];
  const dateFields: FieldDef[] = [
    { type: "bilingual", name: "label", label: "What", required: true, hint: "e.g. Admission test, Result publication" },
    { type: "date", name: "date", label: "Date", required: true },
    { type: "number", name: "sortOrder", label: "Order", step: "1" },
  ];
  return (
    <AdminPage
      title={bilingual(s.titleBn, s.titleEn)}
      crumbs={[{ label: "Admissions", href: "/admin/admissions" }, { label: "Session" }]}
      actions={!s._count.applications ? <ConfirmAction action={deleteAdmissionSession.bind(null, { id: s.id })} title="Delete this session?" description="This cannot be undone." confirmLabel="Delete" redirectTo="/admin/admissions" trigger={<Button variant="danger-outline"><Trash2 aria-hidden /> Delete</Button>} /> : null}
    >
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Classes open for admission" actions={<CrudDialog title="Add class" size="md" fields={classFields} action={saveAdmissionClass} defaults={{ sessionId: s.id, classId: classes[0]?.value ?? "", seats: "", noteBn: "", noteEn: "" }} trigger={<Button size="sm"><Plus aria-hidden /> Add</Button>} />}>
            <DataTable caption="Classes" rows={s.classes} rowKey={(r) => r.id} empty="No classes yet." columns={[{ key: "class", header: "Class", mobile: "primary", cell: (r) => r.class.nameEn || r.class.nameBn }, { key: "seats", header: "Seats", cell: (r) => r.seats ?? "—" }]} actions={(r) => (
              <>
                <CrudDialog title="Edit class" size="md" fields={classFields} action={saveAdmissionClass} defaults={{ id: r.id, sessionId: s.id, classId: r.classId, seats: r.seats ?? "", noteBn: r.noteBn, noteEn: r.noteEn }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /></Button>} />
                <ConfirmAction action={deleteAdmissionClass.bind(null, { id: r.id })} title="Remove this class?" description="Applicants will no longer be able to choose it." confirmLabel="Remove" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /></Button>} />
              </>
            )} />
          </Panel>
          <Panel title="Important dates" actions={<CrudDialog title="Add date" size="md" fields={dateFields} action={saveAdmissionDate} defaults={{ sessionId: s.id, labelBn: "", labelEn: "", date: "", sortOrder: s.dates.length }} trigger={<Button size="sm"><Plus aria-hidden /> Add</Button>} />}>
            <DataTable caption="Dates" rows={s.dates} rowKey={(r) => r.id} empty="No dates yet." columns={[{ key: "label", header: "What", mobile: "primary", cell: (r) => r.labelEn || r.labelBn }, { key: "date", header: "Date", cell: (r) => formatDateOnly(r.date, "en", "short") }]} actions={(r) => (
              <>
                <CrudDialog title="Edit date" size="md" fields={dateFields} action={saveAdmissionDate} defaults={{ id: r.id, sessionId: s.id, labelBn: r.labelBn, labelEn: r.labelEn, date: toDateInputValue(r.date), sortOrder: r.sortOrder }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /></Button>} />
                <ConfirmAction action={deleteAdmissionDate.bind(null, { id: r.id })} title="Remove this date?" description="It disappears from the admission page." confirmLabel="Remove" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /></Button>} />
              </>
            )} />
          </Panel>
        </div>
        <DeclarativeForm
          action={saveAdmissionSession}
          sections={admissionSections(years)}
          defaults={{ id: s.id, titleBn: s.titleBn, titleEn: s.titleEn, summaryBn: s.summaryBn, summaryEn: s.summaryEn, academicYearId: s.academicYearId ?? "", status: s.status, acceptOnlineApplications: s.acceptOnlineApplications, applicationOpensAt: s.applicationOpensAt ? toDateTimeLocalValue(s.applicationOpensAt) : "", applicationClosesAt: s.applicationClosesAt ? toDateTimeLocalValue(s.applicationClosesAt) : "", eligibilityBn: s.eligibilityBn, eligibilityEn: s.eligibilityEn, requiredDocumentsBn: s.requiredDocumentsBn, requiredDocumentsEn: s.requiredDocumentsEn, procedureBn: s.procedureBn, procedureEn: s.procedureEn, feesBn: s.feesBn, feesEn: s.feesEn }}
        />
        <p className="text-sm text-sand-600">Admission forms (PDF) are uploaded under <Link className="text-brand-700 underline" href="/admin/academics/documents">Academic documents</Link> with type “Admission form” and this session selected.</p>
      </div>
    </AdminPage>
  );
}
