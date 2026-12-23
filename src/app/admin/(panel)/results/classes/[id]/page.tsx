import Link from "next/link";
import { notFound } from "next/navigation";
import { Calculator, Download, FileText, History, Pencil, Plus, Trash2 } from "lucide-react";
import { ActionButton, ConfirmAction } from "@/components/admin/confirm-action";
import { CrudDialog, type FieldDef } from "@/components/admin/crud-dialog";
import { DataTable, StatusBadge } from "@/components/admin/data-table";
import { AdminPage, Panel, StatCard } from "@/components/admin/page";
import { examClassFields } from "@/components/admin/results/exam-fields";
import { ResultImportUploader } from "@/components/admin/results/import-uploader";
import { MarksGrid, type GridRow, type GridSubject } from "@/components/admin/results/marks-grid";
import { PublicationControls } from "@/components/admin/results/publication-controls";
import { ResultEntryDialog } from "@/components/admin/results/result-entry-dialog";
import { TabsNav } from "@/components/admin/tabs-nav";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime, toDateInputValue } from "@/lib/i18n/format";
import {
  calculateMerit, deleteExamSubject, deleteResult, deleteResultDocument, recalculateResults, saveExamClass, saveExamSubject, saveResultDocument,
} from "@/server/actions/admin/results-actions";
import { can, requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, media } from "@/server/queries/admin";
import { subjectOptions } from "@/server/queries/admin-options";
import { gradingSchemeOptions } from "@/server/queries/results-admin";
import { publicationReadiness } from "@/server/results/readiness";

export const metadata = { title: "Examination results" };

const TABS = [
  { value: "overview", label: "Overview & publish" },
  { value: "subjects", label: "Subjects" },
  { value: "marks", label: "Marks entry" },
  { value: "results", label: "Results" },
  { value: "imports", label: "Import" },
  { value: "documents", label: "Documents" },
  { value: "settings", label: "Settings" },
];

export default async function ExamClassWorkspace(props: PageProps<"/admin/results/classes/[id]">) {
  const user = await requirePagePermission("results.manage");
  const { id } = await props.params;
  const sp = await props.searchParams;
  const tab = TABS.some((t) => t.value === sp.tab) ? String(sp.tab) : "overview";
  const ec = await db.examinationClass.findUnique({
    where: { id },
    include: { examination: { include: { academicYear: true } }, class: true, gradingScheme: true, subjects: { orderBy: { sortOrder: "asc" } }, _count: { select: { results: true } } },
  });
  if (!ec || ec.examination.deletedAt) notFound();
  const subjects: GridSubject[] = ec.subjects.map((s) => ({ id: s.id, label: s.code || s.nameEn || s.nameBn, fullMarks: s.fullMarks.toNumber(), isOptional: s.isOptional }));
  const published = ec.publicationStatus === "PUBLISHED";
  const title = `${ec.class.nameEn || ec.class.nameBn} — ${bilingual(ec.examination.nameBn, ec.examination.nameEn)}`;

  return (
    <AdminPage
      title={title}
      description={<span className="flex flex-wrap items-center gap-2">{ec.examination.academicYear.name} <StatusBadge status={ec.publicationStatus} /> {ec.publishedAt && published ? <span>published {formatDateTime(ec.publishedAt, "en", { month: "short", hour: "numeric", minute: "2-digit" })}</span> : null}</span>}
      crumbs={[{ label: "Results", href: "/admin/results" }, { label: bilingual(ec.examination.nameBn, ec.examination.nameEn), href: `/admin/results/exams/${ec.examinationId}` }, { label: ec.class.nameEn || ec.class.nameBn }]}
      actions={can(user, "results.export") && ec._count.results ? (
        <>
          <Button asChild variant="outline"><a href={`/api/admin/export/results?ec=${ec.id}&format=xlsx`}><Download aria-hidden /> Excel</a></Button>
          <Button asChild variant="outline"><a href={`/api/admin/export/results?ec=${ec.id}&format=csv`}><Download aria-hidden /> CSV</a></Button>
        </>
      ) : null}
    >
      {published ? <Alert tone="info" className="mb-4" title="These results are public">Any correction requires a reason and is stored in the result’s revision history and the audit log.</Alert> : null}
      <TabsNav tabs={TABS} current={tab} basePath={`/admin/results/classes/${ec.id}`} />
      {tab === "overview" ? <Overview id={ec.id} canPublish={can(user, "results.publish")} /> : null}
      {tab === "subjects" ? <Subjects ecId={ec.id} published={published} /> : null}
      {tab === "marks" ? <Marks ecId={ec.id} subjects={subjects} published={published} yearId={ec.examination.academicYearId} classId={ec.classId} /> : null}
      {tab === "results" ? <Results ecId={ec.id} subjects={subjects} published={published} q={typeof sp.q === "string" ? sp.q : ""} /> : null}
      {tab === "imports" ? <Imports ecId={ec.id} published={published} /> : null}
      {tab === "documents" ? <Documents ecId={ec.id} /> : null}
      {tab === "settings" ? <Settings ecId={ec.id} /> : null}
    </AdminPage>
  );
}

async function Overview({ id, canPublish }: { id: string; canPublish: boolean }) {
  const { ec, count, blockers, warnings } = await publicationReadiness(id);
  const [pass, fail, absent, incomplete] = await Promise.all(["PASS", "FAIL", "ABSENT", "INCOMPLETE"].map((o) => db.studentResult.count({ where: { examinationClassId: id, outcome: o as "PASS" } })));
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Results" value={count} />
        <StatCard label="Passed" value={pass} hint={count ? `${Math.round((pass / count) * 100)}%` : undefined} />
        <StatCard label="Failed" value={fail} />
        <StatCard label="Absent" value={absent} />
        <StatCard label="Incomplete" value={incomplete} />
      </div>
      <Panel title="Publication" description="Publishing makes results searchable on the public result page. Only the exact roll + registration combination returns a result.">
        <PublicationControls examinationClassId={id} status={ec.publicationStatus} canPublish={canPublish} blockers={blockers} warnings={warnings} />
      </Panel>
      <Panel title="Maintenance">
        <div className="flex flex-wrap gap-2">
          <ActionButton action={recalculateResults.bind(null, { examinationClassId: id, reason: ec.publicationStatus === "PUBLISHED" ? "Recalculated after rule change" : "" })} successMessage="All results recalculated"><Calculator aria-hidden /> Recalculate all results</ActionButton>
          <ActionButton action={calculateMerit.bind(null, { examinationClassId: id })} successMessage="Merit positions calculated">Calculate merit positions</ActionButton>
        </div>
        <p className="mt-2 text-xs text-sand-600">Recalculate after changing full/pass marks or the grading scheme. Merit ranks passed students by GPA, then total marks; ties share a position.</p>
      </Panel>
    </div>
  );
}

async function Subjects({ ecId, published }: { ecId: string; published: boolean }) {
  const [rows, options] = await Promise.all([db.examinationSubject.findMany({ where: { examinationClassId: ecId }, orderBy: { sortOrder: "asc" }, include: { _count: { select: { marks: true } } } }), subjectOptions()]);
  const fields: FieldDef[] = [
    { type: "select", name: "subjectId", label: "Subject", options, placeholder: "Custom (enter name)" },
    { type: "text", name: "code", label: "Short code", hint: "Used as the column heading in imports." },
    { type: "bilingual", name: "name", label: "Name (overrides the subject name)" },
    { type: "number", name: "fullMarks", label: "Full marks", required: true },
    { type: "number", name: "passMarks", label: "Pass marks", required: true },
    { type: "switch", name: "isOptional", label: "Optional (4th) subject" },
    { type: "switch", name: "includeInGpa", label: "Counts towards GPA" },
    { type: "number", name: "sortOrder", label: "Order", step: "1" },
    { type: "date", name: "examDate", label: "Exam date", hint: "Shown on the public exam routine." },
    { type: "date", name: "startTime", label: "Start time", dateType: "time" },
    { type: "date", name: "endTime", label: "End time", dateType: "time" },
  ];
  return (
    <Panel
      title="Examination subjects"
      description="Full marks, pass marks and whether each subject counts towards GPA. Changes are blocked while results are published."
      actions={!published ? <CrudDialog title="Add subject" fields={fields} action={saveExamSubject} defaults={{ examinationClassId: ecId, subjectId: "", nameBn: "", nameEn: "", code: "", fullMarks: 100, passMarks: 33, isOptional: false, includeInGpa: true, sortOrder: rows.length, examDate: "", startTime: "", endTime: "" }} trigger={<Button size="sm"><Plus aria-hidden /> Add subject</Button>} /> : null}
    >
      <DataTable
        caption="Subjects"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No subjects yet."
        columns={[
          { key: "name", header: "Subject", mobile: "primary", cell: (r) => <span className="font-medium">{bilingual(r.nameBn, r.nameEn)} <code className="ms-1 text-xs text-sand-500">{r.code}</code> {r.isOptional ? <Badge tone="gold">Optional</Badge> : null}</span> },
          { key: "marks", header: "Full / pass", cell: (r) => `${r.fullMarks.toNumber()} / ${r.passMarks.toNumber()}` },
          { key: "gpa", header: "In GPA", cell: (r) => (r.includeInGpa ? "Yes" : "No") },
          { key: "date", header: "Exam date", cell: (r) => (r.examDate ? `${toDateInputValue(r.examDate)} ${r.startTime}` : "—") },
        ]}
        actions={!published ? (r) => (
          <>
            <CrudDialog title="Edit subject" fields={fields} action={saveExamSubject} defaults={{ id: r.id, examinationClassId: ecId, subjectId: r.subjectId ?? "", nameBn: r.nameBn, nameEn: r.nameEn, code: r.code, fullMarks: r.fullMarks.toNumber(), passMarks: r.passMarks.toNumber(), isOptional: r.isOptional, includeInGpa: r.includeInGpa, sortOrder: r.sortOrder, examDate: r.examDate ? toDateInputValue(r.examDate) : "", startTime: r.startTime, endTime: r.endTime }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />
            <ConfirmAction action={deleteExamSubject.bind(null, { id: r.id })} title="Remove this subject?" description="Only possible before marks are entered for it." confirmLabel="Remove" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /></Button>} />
          </>
        ) : undefined}
      />
    </Panel>
  );
}

async function Marks({ ecId, subjects, published, yearId, classId }: { ecId: string; subjects: GridSubject[]; published: boolean; yearId: string; classId: string }) {
  const [enrollments, results] = await Promise.all([
    db.enrollment.findMany({ where: { academicYearId: yearId, classId, status: { not: "LEFT" }, student: { deletedAt: null } }, include: { student: true, section: true }, orderBy: [{ section: { name: "asc" } }, { roll: "asc" }] }),
    db.studentResult.findMany({ where: { examinationClassId: ecId }, include: { marks: true } }),
  ]);
  const resultByReg = new Map(results.map((r) => [r.registrationNo, r]));
  const used = new Set<string>();
  const toMarks = (r: (typeof results)[number] | undefined) =>
    Object.fromEntries(subjects.map((s) => {
      const m = r?.marks.find((x) => x.examSubjectId === s.id);
      return [s.id, { obtained: m?.obtained != null ? String(m.obtained.toNumber()) : "", isAbsent: Boolean(m?.isAbsent) }];
    }));
  const rows: GridRow[] = enrollments.map((e) => {
    const r = e.registrationNo ? resultByReg.get(e.registrationNo) : undefined;
    if (r) used.add(r.id);
    return {
      key: e.id,
      studentId: e.studentId,
      roll: String(e.roll),
      registrationNo: e.registrationNo ?? "",
      studentNameBn: e.student.nameBn,
      studentNameEn: e.student.nameEn,
      fatherName: e.student.fatherNameBn || e.student.fatherNameEn,
      motherName: e.student.motherNameBn || e.student.motherNameEn,
      sectionName: e.section.name,
      marks: toMarks(r),
      outcome: r?.outcome,
      gpa: r?.gpa ? r.gpa.toFixed(2) : undefined,
    };
  });
  // Results without a matching enrollment (e.g. imported) stay editable too.
  for (const r of results.filter((x) => !used.has(x.id))) {
    rows.push({ key: r.id, studentId: r.studentId, roll: r.roll, registrationNo: r.registrationNo, studentNameBn: r.studentNameBn, studentNameEn: r.studentNameEn, fatherName: r.fatherName, motherName: r.motherName, sectionName: r.sectionName, marks: toMarks(r), outcome: r.outcome, gpa: r.gpa?.toFixed(2) });
  }
  return <MarksGrid examinationClassId={ecId} subjects={subjects} rows={rows} published={published} />;
}

async function Results({ ecId, subjects, published, q }: { ecId: string; subjects: GridSubject[]; published: boolean; q: string }) {
  const rows = await db.studentResult.findMany({
    where: { examinationClassId: ecId, ...(q ? { OR: [{ roll: { contains: q.toUpperCase() } }, { registrationNo: { contains: q.toUpperCase() } }, { studentNameEn: { contains: q, mode: "insensitive" } }, { studentNameBn: { contains: q } }] } : {}) },
    include: { marks: true, _count: { select: { revisions: true } } },
    orderBy: [{ sectionName: "asc" }, { roll: "asc" }],
    take: 1000,
  });
  const blank = { roll: "", registrationNo: "", studentNameBn: "", studentNameEn: "", fatherName: "", motherName: "", sectionName: "", remarks: "", marks: {} };
  return (
    <Panel title={`Results (${rows.length})`} actions={<ResultEntryDialog title="Add result" examinationClassId={ecId} subjects={subjects} published={published} initial={blank} trigger={<Button size="sm"><Plus aria-hidden /> Add result</Button>} />}>
      <form method="get" className="mb-3 flex gap-2">
        <input type="hidden" name="tab" value="results" />
        <input name="q" defaultValue={q} placeholder="Roll, registration or name" className="h-10 flex-1 rounded-sm border border-sand-300 px-3 text-sm" aria-label="Search results" />
        <Button type="submit" variant="outline">Search</Button>
      </form>
      <DataTable
        caption="Results"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No results yet."
        columns={[
          { key: "student", header: "Student", mobile: "primary", cell: (r) => <span><span className="font-medium">{r.studentNameEn || r.studentNameBn || "—"}</span><span className="block text-xs text-sand-500 tabular">Roll {r.roll} · Reg {r.registrationNo}{r.sectionName ? ` · ${r.sectionName}` : ""}</span></span> },
          { key: "total", header: "Total", cell: (r) => (r.totalObtained ? `${r.totalObtained.toNumber()}/${r.totalFullMarks?.toNumber() ?? ""}` : "—") },
          { key: "gpa", header: "GPA", cell: (r) => <span className="tabular">{r.gpa?.toFixed(2) ?? "—"} {r.letterGrade}</span> },
          { key: "outcome", header: "Result", cell: (r) => <StatusBadge status={r.outcome} /> },
          { key: "source", header: "Source", cell: (r) => <span className="text-xs text-sand-600">{r.source.replace("_", " ").toLowerCase()}{r._count.revisions ? <span className="ms-1 inline-flex items-center gap-0.5 text-info-700"><History className="size-3" aria-hidden />{r._count.revisions}</span> : null}</span> },
        ]}
        actions={(r) => (
          <>
            <ResultEntryDialog
              title={`Edit result — roll ${r.roll}`}
              examinationClassId={ecId}
              subjects={subjects}
              published={published}
              initial={{ resultId: r.id, roll: r.roll, registrationNo: r.registrationNo, studentNameBn: r.studentNameBn, studentNameEn: r.studentNameEn, fatherName: r.fatherName, motherName: r.motherName, sectionName: r.sectionName, remarks: r.remarks, marks: Object.fromEntries(subjects.map((s) => { const m = r.marks.find((x) => x.examSubjectId === s.id); return [s.id, { obtained: m?.obtained != null ? String(m.obtained.toNumber()) : "", isAbsent: Boolean(m?.isAbsent) }]; })) }}
              trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>}
            />
            {r._count.revisions ? <Button asChild size="sm" variant="ghost"><Link href={`/admin/results/history/${r.id}`}><History aria-hidden /> History</Link></Button> : null}
            {!published ? <ConfirmAction action={deleteResult.bind(null, { id: r.id, reason: "" })} title="Delete this result?" description="The result and its marks are removed. This is recorded in the audit log." confirmLabel="Delete" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /></Button>} /> : null}
          </>
        )}
      />
    </Panel>
  );
}

async function Imports({ ecId, published }: { ecId: string; published: boolean }) {
  const imports = await db.resultImport.findMany({ where: { examinationClassId: ecId }, orderBy: { createdAt: "desc" }, take: 30 });
  return (
    <div className="space-y-5">
      <Panel title="Import results" description="Imported rows are staged for review. Nothing is saved until you confirm, and imports never publish results." actions={!published ? <ResultImportUploader examinationClassId={ecId} /> : null}>
        <ul className="space-y-1.5 text-sm text-sand-700">
          <li><strong>CSV / Excel (recommended):</strong> columns <code>roll</code>, <code>registration</code>, optional <code>name_bn</code>, <code>name_en</code>, <code>father_name</code>, <code>mother_name</code>, <code>section</code>, then one column per subject headed with its code or name. Use <code>AB</code> for absent.{" "}
            <a className="font-medium text-brand-700 underline" href={`/api/admin/templates/results?ec=${ecId}`}>Download a template for this class</a>.</li>
          <li><strong>PDF with selectable text:</strong> rows are recognised automatically; every row is flagged for verification.</li>
          <li><strong>Scanned PDF:</strong> optional OCR runs in your browser; expect mistakes and check every value. If extraction is unreliable, use CSV/Excel instead.</li>
        </ul>
        {published ? <Alert tone="warning" className="mt-3">Unpublish the results before importing. Individual corrections can still be made in the Results tab.</Alert> : null}
      </Panel>
      <Panel title="Import history">
        <DataTable
          caption="Imports"
          rows={imports}
          rowKey={(r) => r.id}
          empty="No imports yet."
          columns={[
            { key: "file", header: "File", mobile: "primary", cell: (r) => <Link className="font-medium text-brand-800 hover:underline" href={`/admin/results/imports/${r.id}`}>{r.originalFileName || "Import"}</Link> },
            { key: "source", header: "Type", cell: (r) => r.source.replace("_", " ") },
            { key: "rows", header: "Rows", cell: (r) => `${r.totalRows} (${r.errorRows} errors, ${r.duplicateRows} duplicates)` },
            { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
            { key: "date", header: "Uploaded", cell: (r) => formatDateTime(r.createdAt, "en", { month: "short", hour: "numeric", minute: "2-digit" }) },
          ]}
        />
      </Panel>
    </div>
  );
}

async function Documents({ ecId }: { ecId: string }) {
  const docs = await db.resultDocument.findMany({ where: { examinationClassId: ecId }, include: { file: true }, orderBy: { createdAt: "desc" } });
  const fields: FieldDef[] = [
    { type: "bilingual", name: "title", label: "Title" },
    { type: "media", name: "fileId", label: "PDF", purpose: "result-document", span: 2 },
  ];
  return (
    <Panel title="Result documents" description="Official tabulation sheets or signed result PDFs for record keeping. These files are private — never published." actions={<CrudDialog title="Upload result document" fields={fields} action={saveResultDocument} defaults={{ examinationClassId: ecId, titleBn: "", titleEn: "", fileId: "" }} trigger={<Button size="sm"><Plus aria-hidden /> Upload</Button>} />}>
      <DataTable
        caption="Result documents"
        rows={docs}
        rowKey={(r) => r.id}
        empty="No documents."
        columns={[
          { key: "title", header: "Document", mobile: "primary", cell: (r) => <a href={media(r.file)?.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 font-medium text-brand-800 hover:underline"><FileText className="size-4" aria-hidden />{r.titleEn || r.titleBn || r.file.originalName}</a> },
          { key: "date", header: "Uploaded", cell: (r) => formatDateTime(r.createdAt, "en", { month: "short" }) },
        ]}
        actions={(r) => <ConfirmAction action={deleteResultDocument.bind(null, { id: r.id })} title="Remove this document?" description="The file stays in private storage until deleted from the media library." confirmLabel="Remove" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /></Button>} />}
      />
    </Panel>
  );
}

async function Settings({ ecId }: { ecId: string }) {
  const [ec, schemes] = await Promise.all([db.examinationClass.findUniqueOrThrow({ where: { id: ecId } }), gradingSchemeOptions()]);
  return (
    <Panel title="Marksheet & grading settings" description="Changing the grading scheme does not change saved results until you recalculate (Overview tab).">
      <CrudDialog
        title="Edit settings"
        fields={examClassFields([], schemes, false)}
        action={saveExamClass}
        defaults={{ id: ec.id, examinationId: ec.examinationId, classId: ec.classId, gradingSchemeId: ec.gradingSchemeId ?? "", showMeritPosition: ec.showMeritPosition, showParentNames: ec.showParentNames, resultNoteBn: ec.resultNoteBn, resultNoteEn: ec.resultNoteEn, copySubjects: false }}
        trigger={<Button><Pencil aria-hidden /> Edit settings</Button>}
      />
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
        <div><dt className="text-sand-500">Grading scheme</dt><dd className="font-medium">{schemes.find((s) => s.value === ec.gradingSchemeId)?.label ?? "—"}</dd></div>
        <div><dt className="text-sand-500">Parents’ names on marksheet</dt><dd className="font-medium">{ec.showParentNames ? "Shown" : "Hidden"}</dd></div>
        <div><dt className="text-sand-500">Merit position on marksheet</dt><dd className="font-medium">{ec.showMeritPosition ? "Shown" : "Hidden"}</dd></div>
      </dl>
    </Panel>
  );
}
