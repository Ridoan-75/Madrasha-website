import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { CrudDialog, type FieldDef } from "@/components/admin/crud-dialog";
import { DataTable, StatusBadge } from "@/components/admin/data-table";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage, Panel } from "@/components/admin/page";
import { studentProfileFields } from "@/components/admin/people/student-fields";
import { Button } from "@/components/ui/button";
import { toDateInputValue } from "@/lib/i18n/format";
import { deleteEnrollment, deleteGuardian, deleteStudent, saveEnrollment, saveGuardian, updateStudent } from "@/server/actions/admin/people-actions";
import { can, requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, media } from "@/server/queries/admin";
import { sectionOptions, yearOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Student" };

export default async function StudentProfile(props: PageProps<"/admin/students/[id]">) {
  const user = await requirePagePermission(["students.view", "students.manage"]);
  const manage = can(user, "students.manage");
  const { id } = await props.params;
  const s = await db.student.findFirst({
    where: { id, deletedAt: null },
    include: {
      photo: true,
      guardians: { orderBy: { isPrimary: "desc" } },
      enrollments: { include: { academicYear: true, class: true, section: true }, orderBy: { academicYear: { startsOn: "desc" } } },
      results: { include: { examinationClass: { include: { examination: true, class: true } } }, orderBy: { createdAt: "desc" }, take: 20 },
      feeRecords: { include: { payments: { where: { voidedAt: null } } } },
    },
  });
  if (!s) notFound();
  const [years, sections] = await Promise.all([yearOptions(), sectionOptions()]);
  const due = s.feeRecords.filter((f) => f.status !== "CANCELLED" && f.status !== "WAIVED").reduce((sum, f) => sum + (f.amount.toNumber() - f.discount.toNumber() - f.payments.reduce((p, x) => p + x.amount.toNumber(), 0)), 0);
  const enrollmentFields: FieldDef[] = [
    { type: "select", name: "academicYearId", label: "Academic year", options: years, required: true },
    { type: "select", name: "sectionId", label: "Class & section", options: sections, required: true },
    { type: "number", name: "roll", label: "Roll", required: true, step: "1" },
    { type: "text", name: "registrationNo", label: "Registration no." },
    { type: "select", name: "status", label: "Status", options: [{ value: "ACTIVE", label: "Active" }, { value: "PROMOTED", label: "Promoted" }, { value: "COMPLETED", label: "Completed" }, { value: "LEFT", label: "Left" }] },
  ];
  const guardianFields: FieldDef[] = [
    { type: "text", name: "name", label: "Name", required: true },
    { type: "text", name: "relation", label: "Relation", required: true },
    { type: "text", name: "phone", label: "Mobile", inputType: "tel" },
    { type: "text", name: "email", label: "Email", inputType: "email" },
    { type: "text", name: "occupation", label: "Occupation" },
    { type: "switch", name: "isPrimary", label: "Primary contact" },
    { type: "textarea", name: "address", label: "Address", rows: 2, span: 2 },
  ];

  return (
    <AdminPage
      title={bilingual(s.nameBn, s.nameEn)}
      description={<span className="flex flex-wrap items-center gap-2"><code>{s.studentCode}</code> <StatusBadge status={s.status} /> {due > 0 ? <span className="text-danger-700">Due: ৳{due.toLocaleString("en-IN")}</span> : null}</span>}
      crumbs={[{ label: "Students", href: "/admin/students" }, { label: s.studentCode }]}
      actions={manage ? <ConfirmAction action={deleteStudent.bind(null, { id: s.id })} title="Archive this student record?" description="The record is hidden from lists but kept for results and fee history." confirmLabel="Archive" redirectTo="/admin/students" trigger={<Button variant="danger-outline"><Trash2 aria-hidden /> Archive</Button>} /> : null}
    >
      <div className="space-y-6">
        <Panel title="Enrollments" actions={manage ? <CrudDialog title="Add enrollment" fields={enrollmentFields} action={saveEnrollment} defaults={{ studentId: s.id, academicYearId: years[0]?.value ?? "", sectionId: sections[0]?.value ?? "", roll: "", registrationNo: "", status: "ACTIVE" }} trigger={<Button size="sm"><Plus aria-hidden /> Add year</Button>} /> : null}>
          <DataTable
            caption="Enrollments"
            rows={s.enrollments}
            rowKey={(r) => r.id}
            empty="No enrollments."
            columns={[
              { key: "year", header: "Year", mobile: "primary", cell: (r) => r.academicYear.name },
              { key: "class", header: "Class · Section", cell: (r) => `${r.class.nameEn || r.class.nameBn} · ${r.section.name}` },
              { key: "roll", header: "Roll", cell: (r) => r.roll },
              { key: "reg", header: "Registration", cell: (r) => r.registrationNo ?? "—" },
              { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
            ]}
            actions={manage ? (r) => (
              <>
                <CrudDialog title="Edit enrollment" fields={enrollmentFields} action={saveEnrollment} defaults={{ id: r.id, studentId: s.id, academicYearId: r.academicYearId, sectionId: r.sectionId, roll: r.roll, registrationNo: r.registrationNo ?? "", status: r.status }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />
                <ConfirmAction action={deleteEnrollment.bind(null, { id: r.id })} title="Remove this enrollment?" description="Not possible when attendance or fee records exist." confirmLabel="Remove" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /></Button>} />
              </>
            ) : undefined}
          />
        </Panel>

        <Panel title="Guardians" actions={manage ? <CrudDialog title="Add guardian" fields={guardianFields} action={saveGuardian} defaults={{ studentId: s.id, name: "", relation: "", phone: "", email: "", occupation: "", address: "", isPrimary: s.guardians.length === 0 }} trigger={<Button size="sm"><Plus aria-hidden /> Add guardian</Button>} /> : null}>
          <DataTable
            caption="Guardians"
            rows={s.guardians}
            rowKey={(r) => r.id}
            empty="No guardians recorded."
            columns={[
              { key: "name", header: "Name", mobile: "primary", cell: (r) => <span className="font-medium">{r.name}{r.isPrimary ? <span className="ms-2 text-xs text-gold-700">Primary</span> : null}</span> },
              { key: "relation", header: "Relation", cell: (r) => r.relation },
              { key: "phone", header: "Mobile", cell: (r) => (r.phone ? <a href={`tel:${r.phone}`} className="text-brand-700 hover:underline">{r.phone}</a> : "—") },
            ]}
            actions={manage ? (r) => (
              <>
                <CrudDialog title="Edit guardian" fields={guardianFields} action={saveGuardian} defaults={{ id: r.id, studentId: s.id, name: r.name, relation: r.relation, phone: r.phone, email: r.email, occupation: r.occupation, address: r.address, isPrimary: r.isPrimary }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />
                <ConfirmAction action={deleteGuardian.bind(null, { id: r.id })} title="Remove this guardian?" description="This cannot be undone." confirmLabel="Remove" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /></Button>} />
              </>
            ) : undefined}
          />
        </Panel>

        {s.results.length ? (
          <Panel title="Examination results">
            <DataTable
              caption="Results"
              rows={s.results}
              rowKey={(r) => r.id}
              columns={[
                { key: "exam", header: "Examination", mobile: "primary", cell: (r) => <Link className="text-brand-800 hover:underline" href={`/admin/results/classes/${r.examinationClassId}`}>{bilingual(r.examinationClass.examination.nameBn, r.examinationClass.examination.nameEn)}</Link> },
                { key: "class", header: "Class", cell: (r) => r.examinationClass.class.nameEn || r.examinationClass.class.nameBn },
                { key: "gpa", header: "GPA / grade", cell: (r) => `${r.gpa?.toFixed(2) ?? "—"} ${r.letterGrade}` },
                { key: "outcome", header: "Result", cell: (r) => <StatusBadge status={r.outcome} /> },
              ]}
            />
          </Panel>
        ) : null}

        {manage ? (
          <DeclarativeForm
            action={updateStudent}
            successMessage="Student updated"
            sections={[{ title: "Student details", description: "Personal information is visible only to staff with student permissions.", fields: studentProfileFields("", media(s.photo)) }]}
            defaults={{ id: s.id, studentCode: s.studentCode, nameBn: s.nameBn, nameEn: s.nameEn, gender: s.gender ?? "", dateOfBirth: s.dateOfBirth ? toDateInputValue(s.dateOfBirth) : "", birthRegNo: s.birthRegNo, fatherNameBn: s.fatherNameBn, fatherNameEn: s.fatherNameEn, motherNameBn: s.motherNameBn, motherNameEn: s.motherNameEn, bloodGroup: (s.bloodGroup || "") as "", phone: s.phone, email: s.email, presentAddress: s.presentAddress, permanentAddress: s.permanentAddress, photoId: s.photoId, admissionDate: s.admissionDate ? toDateInputValue(s.admissionDate) : "", status: s.status, notes: s.notes }}
          />
        ) : (
          <Panel title="Student details">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {[["Father", s.fatherNameEn || s.fatherNameBn], ["Mother", s.motherNameEn || s.motherNameBn], ["Phone", s.phone], ["Address", s.presentAddress]].map(([k, v]) => (
                <div key={k}><dt className="text-sand-500">{k}</dt><dd className="font-medium">{v || "—"}</dd></div>
              ))}
            </dl>
          </Panel>
        )}
      </div>
    </AdminPage>
  );
}
