import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { CrudDialog } from "@/components/admin/crud-dialog";
import { DataTable, StatusBadge } from "@/components/admin/data-table";
import { AdminPage, Panel } from "@/components/admin/page";
import { examClassFields, examFields } from "@/components/admin/results/exam-fields";
import { Button } from "@/components/ui/button";
import { toDateInputValue } from "@/lib/i18n/format";
import { deleteExam, deleteExamClass, saveExam, saveExamClass } from "@/server/actions/admin/results-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual } from "@/server/queries/admin";
import { classOptions, yearOptions } from "@/server/queries/admin-options";
import { gradingSchemeOptions } from "@/server/queries/results-admin";

export const metadata = { title: "Examination" };

export default async function ExamAdmin(props: PageProps<"/admin/results/exams/[id]">) {
  await requirePagePermission("results.manage");
  const { id } = await props.params;
  const e = await db.examination.findFirst({ where: { id, deletedAt: null }, include: { academicYear: true, classes: { include: { class: true, gradingScheme: true, _count: { select: { results: true, subjects: true } } }, orderBy: { class: { level: "asc" } } } } });
  if (!e) notFound();
  const [years, classes, schemes] = await Promise.all([yearOptions(), classOptions(), gradingSchemeOptions()]);
  const available = classes.filter((c) => !e.classes.some((x) => x.classId === c.value));
  const defaultScheme = (await db.gradingScheme.findFirst({ where: { isVerified: true }, orderBy: { createdAt: "asc" } }))?.id ?? schemes[0]?.value ?? "";
  return (
    <AdminPage
      title={bilingual(e.nameBn, e.nameEn)}
      description={`${e.academicYear.name} · ${e.status.toLowerCase()}`}
      crumbs={[{ label: "Results", href: "/admin/results" }, { label: "Examination" }]}
      actions={
        <>
          <CrudDialog title="Edit examination" fields={examFields(years)} action={saveExam} defaults={{ id: e.id, nameBn: e.nameBn, nameEn: e.nameEn, type: e.type, academicYearId: e.academicYearId, startsOn: e.startsOn ? toDateInputValue(e.startsOn) : "", endsOn: e.endsOn ? toDateInputValue(e.endsOn) : "", status: e.status, descriptionBn: e.descriptionBn, descriptionEn: e.descriptionEn }} trigger={<Button variant="outline"><Pencil aria-hidden /> Edit</Button>} />
          <ConfirmAction action={deleteExam.bind(null, { id: e.id })} title="Delete this examination?" description="Only possible when no results are published. Entered results are kept but hidden." confirmLabel="Delete examination" redirectTo="/admin/results" trigger={<Button variant="danger-outline"><Trash2 aria-hidden /> Delete</Button>} />
        </>
      }
    >
      <Panel
        title="Classes in this examination"
        description="Each class has its own subjects, marks and publication status."
        actions={available.length ? <CrudDialog title="Add class" fields={examClassFields(available, schemes, true)} action={saveExamClass} defaults={{ examinationId: e.id, classId: available[0].value, gradingSchemeId: defaultScheme, showMeritPosition: false, showParentNames: true, resultNoteBn: "", resultNoteEn: "", copySubjects: true }} trigger={<Button size="sm"><Plus aria-hidden /> Add class</Button>} /> : null}
      >
        <DataTable
          caption="Examination classes"
          rows={e.classes}
          rowKey={(r) => r.id}
          empty="No classes yet."
          columns={[
            { key: "class", header: "Class", mobile: "primary", cell: (r) => <Link className="font-medium text-brand-800 hover:underline" href={`/admin/results/classes/${r.id}`}>{r.class.nameEn || r.class.nameBn}</Link> },
            { key: "subjects", header: "Subjects", cell: (r) => r._count.subjects },
            { key: "results", header: "Results", cell: (r) => r._count.results },
            { key: "scheme", header: "Grading", cell: (r) => (r.gradingScheme ? `${r.gradingScheme.name}${r.gradingScheme.isVerified ? "" : " (unverified)"}` : "—") },
            { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.publicationStatus} /> },
          ]}
          actions={(r) => (
            <>
              <Button asChild size="sm" variant="ghost"><Link href={`/admin/results/classes/${r.id}`}>Open</Link></Button>
              <ConfirmAction action={deleteExamClass.bind(null, { id: r.id })} title="Remove this class from the examination?" description="Only possible before any results are entered." confirmLabel="Remove" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /></Button>} />
            </>
          )}
        />
      </Panel>
    </AdminPage>
  );
}
