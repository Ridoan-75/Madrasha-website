import { Pencil, Plus, Trash2 } from "lucide-react";
import { STATUS_OPTIONS } from "@/components/admin/content/field-sets";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { CrudDialog, type FieldDef } from "@/components/admin/crud-dialog";
import { DataTable, StatusBadge } from "@/components/admin/data-table";
import { AdminPage, Panel } from "@/components/admin/page";
import { TabsNav } from "@/components/admin/tabs-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateOnly, toDateInputValue } from "@/lib/i18n/format";
import {
  deleteClass, deleteClassSubject, deleteDepartment, deleteProgram, deleteSection, deleteSubject, deleteYear,
  saveClass, saveClassSubject, saveDepartment, saveProgram, saveSection, saveSubject, saveYear,
} from "@/server/actions/admin/academic-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual } from "@/server/queries/admin";
import { classOptions, departmentOptions, programOptions, subjectOptions, teacherOptions, yearOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Academic setup" };

const TABS = [
  { value: "years", label: "Academic years" },
  { value: "classes", label: "Classes & sections" },
  { value: "subjects", label: "Subjects" },
  { value: "assignments", label: "Subject assignments" },
  { value: "programs", label: "Programs" },
  { value: "departments", label: "Departments" },
];

const edit = <Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>;
const del = <Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Delete</Button>;

export default async function AcademicSetup(props: PageProps<"/admin/academics">) {
  await requirePagePermission("academics.manage");
  const sp = await props.searchParams;
  const tab = TABS.some((t) => t.value === sp.tab) ? String(sp.tab) : "years";
  return (
    <AdminPage title="Academic setup" description="The structure everything else builds on: years, classes, sections and subjects." crumbs={[{ label: "Academic setup" }]}>
      <TabsNav tabs={TABS} current={tab} basePath="/admin/academics" />
      {tab === "years" ? <YearsTab /> : null}
      {tab === "classes" ? <ClassesTab /> : null}
      {tab === "subjects" ? <SubjectsTab /> : null}
      {tab === "assignments" ? <AssignmentsTab yearId={typeof sp.year === "string" ? sp.year : ""} classId={typeof sp.class === "string" ? sp.class : ""} /> : null}
      {tab === "programs" ? <ProgramsTab /> : null}
      {tab === "departments" ? <DepartmentsTab /> : null}
    </AdminPage>
  );
}

async function YearsTab() {
  const rows = await db.academicYear.findMany({ orderBy: { startsOn: "desc" }, include: { _count: { select: { enrollments: true, examinations: true } } } });
  const fields: FieldDef[] = [
    { type: "text", name: "name", label: "Name", required: true, hint: "e.g. 2026 or 2026–2027" },
    { type: "switch", name: "isCurrent", label: "Current academic year", hint: "Used by routines, calendar and enrollment defaults." },
    { type: "date", name: "startsOn", label: "Starts", required: true },
    { type: "date", name: "endsOn", label: "Ends", required: true },
  ];
  return (
    <Panel title="Academic years" actions={<CrudDialog title="New academic year" size="md" fields={fields} action={saveYear} defaults={{ name: "", startsOn: "", endsOn: "", isCurrent: rows.length === 0 }} trigger={<Button size="sm"><Plus aria-hidden /> New year</Button>} />}>
      <DataTable
        caption="Academic years"
        rows={rows}
        rowKey={(r) => r.id}
        empty="Create the first academic year to start enrolling students."
        columns={[
          { key: "name", header: "Year", mobile: "primary", cell: (r) => <span className="font-medium">{r.name} {r.isCurrent ? <Badge tone="success">Current</Badge> : null}</span> },
          { key: "dates", header: "Dates", cell: (r) => `${formatDateOnly(r.startsOn, "en", "short")} – ${formatDateOnly(r.endsOn, "en", "short")}` },
          { key: "usage", header: "Enrollments / exams", cell: (r) => `${r._count.enrollments} / ${r._count.examinations}` },
        ]}
        actions={(r) => (
          <>
            <CrudDialog title="Edit academic year" size="md" fields={fields} action={saveYear} defaults={{ id: r.id, name: r.name, startsOn: toDateInputValue(r.startsOn), endsOn: toDateInputValue(r.endsOn), isCurrent: r.isCurrent }} trigger={edit} />
            <ConfirmAction action={deleteYear.bind(null, { id: r.id })} title="Delete this academic year?" description="Only possible when it has no enrollments, examinations or fee records." confirmLabel="Delete" trigger={del} />
          </>
        )}
      />
    </Panel>
  );
}

async function ClassesTab() {
  const [rows, departments, programs] = await Promise.all([
    db.class.findMany({ orderBy: [{ level: "asc" }, { nameEn: "asc" }], include: { sections: { orderBy: { name: "asc" }, include: { _count: { select: { enrollments: true } } } }, department: true, program: true } }),
    departmentOptions(),
    programOptions(),
  ]);
  const fields = (isNew: boolean): FieldDef[] => [
    { type: "bilingual", name: "name", label: "Class name", required: true, hint: "e.g. ষষ্ঠ শ্রেণি / Class Six, দাখিল ৯ম / Dakhil 9" },
    { type: "text", name: "code", label: "Short code", required: true, hint: "Unique, e.g. C6, DAKHIL-9, HIFZ" },
    { type: "number", name: "level", label: "Order", step: "1", hint: "Lower numbers are listed first." },
    { type: "select", name: "programId", label: "Program", options: programs, placeholder: "None" },
    { type: "select", name: "departmentId", label: "Department", options: departments, placeholder: "None" },
    ...(isNew ? [{ type: "text", name: "defaultSection", label: "First section name", hint: "Defaults to “A”." } as FieldDef] : []),
    { type: "bilingual", name: "description", label: "Public description", multiline: true, rows: 2 },
    { type: "switch", name: "isActive", label: "Active" },
    { type: "switch", name: "showOnWebsite", label: "Show on website" },
  ];
  // The class id travels in the dialog defaults; only these fields are editable.
  const sectionFieldList: FieldDef[] = [
    { type: "text", name: "name", label: "Section name", required: true },
    { type: "number", name: "capacity", label: "Capacity", step: "1" },
    { type: "switch", name: "isActive", label: "Active", span: 2 },
  ];

  return (
    <Panel title="Classes" actions={<CrudDialog title="New class" fields={fields(true)} action={saveClass} defaults={{ code: "", nameBn: "", nameEn: "", level: rows.length + 1, departmentId: "", programId: "", descriptionBn: "", descriptionEn: "", isActive: true, showOnWebsite: true, defaultSection: "A" }} trigger={<Button size="sm"><Plus aria-hidden /> New class</Button>} />}>
      <DataTable
        caption="Classes"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No classes yet."
        columns={[
          { key: "name", header: "Class", mobile: "primary", cell: (r) => <span><span className="font-medium">{bilingual(r.nameBn, r.nameEn)}</span> <code className="ms-1 text-xs text-sand-500">{r.code}</code></span> },
          { key: "program", header: "Program", cell: (r) => r.program?.nameEn || r.program?.nameBn || "—" },
          {
            key: "sections",
            header: "Sections",
            cell: (r) => (
              <span className="flex flex-wrap items-center gap-1">
                {r.sections.map((s) => (
                  <CrudDialog key={s.id} title={`Section ${s.name}`} size="md" fields={sectionFieldList} action={saveSection} defaults={{ id: s.id, classId: r.id, name: s.name, capacity: s.capacity ?? "", isActive: s.isActive }} trigger={<button type="button" className="inline-flex h-7 items-center rounded-xs border border-sand-300 px-2 text-xs hover:bg-sand-50">{s.name} · {s._count.enrollments}</button>} />
                ))}
                <CrudDialog title="Add section" size="md" fields={sectionFieldList} action={saveSection} defaults={{ classId: r.id, name: "", capacity: "", isActive: true }} trigger={<button type="button" className="inline-flex h-7 items-center rounded-xs px-2 text-xs text-brand-700 hover:bg-brand-50">+ Section</button>} />
              </span>
            ),
          },
          { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} /> },
        ]}
        actions={(r) => (
          <>
            <CrudDialog title="Edit class" fields={fields(false)} action={saveClass} defaults={{ id: r.id, code: r.code, nameBn: r.nameBn, nameEn: r.nameEn, level: r.level, departmentId: r.departmentId ?? "", programId: r.programId ?? "", descriptionBn: r.descriptionBn, descriptionEn: r.descriptionEn, isActive: r.isActive, showOnWebsite: r.showOnWebsite, defaultSection: "" }} trigger={edit} />
            {r.sections.length > 1 ? (
              <ConfirmAction action={deleteSection.bind(null, { id: r.sections[r.sections.length - 1].id })} title={`Delete section ${r.sections[r.sections.length - 1].name}?`} description="Only possible when no students are enrolled in it." confirmLabel="Delete section" trigger={<Button size="sm" variant="ghost">− Section</Button>} />
            ) : null}
            <ConfirmAction action={deleteClass.bind(null, { id: r.id })} title="Delete this class?" description="Classes with students, exams or applications cannot be deleted — deactivate them instead." confirmLabel="Delete" trigger={del} />
          </>
        )}
      />
    </Panel>
  );
}

async function SubjectsTab() {
  const [rows, departments] = await Promise.all([db.subject.findMany({ orderBy: { code: "asc" }, include: { department: true } }), departmentOptions()]);
  const fields: FieldDef[] = [
    { type: "bilingual", name: "name", label: "Subject name", required: true },
    { type: "text", name: "code", label: "Code", required: true, hint: "e.g. QUR-101, ARB, BAN" },
    { type: "select", name: "departmentId", label: "Department", options: departments, placeholder: "None" },
    { type: "switch", name: "isActive", label: "Active", span: 2 },
  ];
  return (
    <Panel title="Subjects" actions={<CrudDialog title="New subject" size="md" fields={fields} action={saveSubject} defaults={{ code: "", nameBn: "", nameEn: "", departmentId: "", isActive: true }} trigger={<Button size="sm"><Plus aria-hidden /> New subject</Button>} />}>
      <DataTable
        caption="Subjects"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No subjects yet."
        columns={[
          { key: "name", header: "Subject", mobile: "primary", cell: (r) => <span className="font-medium">{bilingual(r.nameBn, r.nameEn)}</span> },
          { key: "code", header: "Code", cell: (r) => <code className="text-xs">{r.code}</code> },
          { key: "dept", header: "Department", cell: (r) => r.department?.nameEn || r.department?.nameBn || "—" },
          { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} /> },
        ]}
        actions={(r) => (
          <>
            <CrudDialog title="Edit subject" size="md" fields={fields} action={saveSubject} defaults={{ id: r.id, code: r.code, nameBn: r.nameBn, nameEn: r.nameEn, departmentId: r.departmentId ?? "", isActive: r.isActive }} trigger={edit} />
            <ConfirmAction action={deleteSubject.bind(null, { id: r.id })} title="Delete this subject?" description="Subjects used in examinations cannot be deleted." confirmLabel="Delete" trigger={del} />
          </>
        )}
      />
    </Panel>
  );
}

async function AssignmentsTab({ yearId, classId }: { yearId: string; classId: string }) {
  const [years, classes, subjects, teachers] = await Promise.all([yearOptions(), classOptions(), subjectOptions(), teacherOptions()]);
  const year = yearId || years[0]?.value || "";
  const klass = classId || classes[0]?.value || "";
  const rows = year && klass ? await db.classSubject.findMany({ where: { academicYearId: year, classId: klass }, orderBy: { sortOrder: "asc" }, include: { subject: true, teacher: true } }) : [];
  const fields: FieldDef[] = [
    { type: "select", name: "subjectId", label: "Subject", options: subjects, required: true },
    { type: "select", name: "teacherId", label: "Teacher", options: teachers, placeholder: "Not assigned" },
    { type: "number", name: "sortOrder", label: "Order", step: "1" },
    { type: "switch", name: "isOptional", label: "Optional subject" },
  ];
  return (
    <Panel
      title="Subject assignments"
      description="Which subjects each class studies this year, and who teaches them."
      actions={year && klass ? <CrudDialog title="Assign subject" size="md" fields={fields} action={saveClassSubject} defaults={{ classId: klass, academicYearId: year, subjectId: subjects[0]?.value ?? "", teacherId: "", isOptional: false, sortOrder: rows.length }} trigger={<Button size="sm"><Plus aria-hidden /> Assign subject</Button>} /> : null}
    >
      <form method="get" className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input type="hidden" name="tab" value="assignments" />
        <select name="year" defaultValue={year} className="h-10 rounded-sm border border-sand-300 bg-white px-3 text-sm" aria-label="Academic year">{years.map((y) => <option key={y.value} value={y.value}>{y.label}</option>)}</select>
        <select name="class" defaultValue={klass} className="h-10 rounded-sm border border-sand-300 bg-white px-3 text-sm" aria-label="Class">{classes.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select>
        <Button type="submit" variant="outline">Show</Button>
      </form>
      {!years.length || !classes.length ? (
        <p className="text-sm text-sand-600">Create an academic year and a class first.</p>
      ) : (
        <DataTable
          caption="Subject assignments"
          rows={rows}
          rowKey={(r) => r.id}
          empty="No subjects assigned to this class for the selected year."
          columns={[
            { key: "subject", header: "Subject", mobile: "primary", cell: (r) => <span className="font-medium">{bilingual(r.subject.nameBn, r.subject.nameEn)} {r.isOptional ? <Badge tone="gold">Optional</Badge> : null}</span> },
            { key: "teacher", header: "Teacher", cell: (r) => r.teacher?.nameEn || r.teacher?.nameBn || "—" },
          ]}
          actions={(r) => (
            <>
              <CrudDialog title="Edit assignment" size="md" fields={fields} action={saveClassSubject} defaults={{ id: r.id, classId: r.classId, academicYearId: r.academicYearId, subjectId: r.subjectId, teacherId: r.teacherId ?? "", isOptional: r.isOptional, sortOrder: r.sortOrder }} trigger={edit} />
              <ConfirmAction action={deleteClassSubject.bind(null, { id: r.id })} title="Remove this assignment?" description="The subject itself is not deleted." confirmLabel="Remove" trigger={del} />
            </>
          )}
        />
      )}
    </Panel>
  );
}

async function ProgramsTab() {
  const rows = await db.program.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { classes: true } } } });
  const fields: FieldDef[] = [
    { type: "bilingual", name: "name", label: "Program name", required: true, hint: "e.g. ইবতেদায়ী / Ebtedayee, দাখিল / Dakhil, হিফজুল কুরআন / Hifzul Quran" },
    { type: "bilingual", name: "level", label: "Level" },
    { type: "bilingual", name: "duration", label: "Duration" },
    { type: "richtext", name: "description", label: "Description" },
    { type: "select", name: "status", label: "Status", options: STATUS_OPTIONS },
    { type: "number", name: "sortOrder", label: "Order", step: "1" },
    { type: "text", name: "slug", label: "Slug" },
  ];
  return (
    <Panel title="Educational programs" actions={<CrudDialog title="New program" size="xl" fields={fields} action={saveProgram} defaults={{ slug: "", nameBn: "", nameEn: "", levelBn: "", levelEn: "", durationBn: "", durationEn: "", descriptionBn: "", descriptionEn: "", sortOrder: rows.length, status: "PUBLISHED" }} trigger={<Button size="sm"><Plus aria-hidden /> New program</Button>} />}>
      <DataTable
        caption="Programs"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No programs yet."
        columns={[
          { key: "name", header: "Program", mobile: "primary", cell: (r) => <span className="font-medium">{bilingual(r.nameBn, r.nameEn)}</span> },
          { key: "classes", header: "Classes", cell: (r) => r._count.classes },
          { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
        ]}
        actions={(r) => (
          <>
            <CrudDialog title="Edit program" size="xl" fields={fields} action={saveProgram} defaults={{ id: r.id, slug: r.slug, nameBn: r.nameBn, nameEn: r.nameEn, levelBn: r.levelBn, levelEn: r.levelEn, durationBn: r.durationBn, durationEn: r.durationEn, descriptionBn: r.descriptionBn, descriptionEn: r.descriptionEn, sortOrder: r.sortOrder, status: r.status }} trigger={edit} />
            <ConfirmAction action={deleteProgram.bind(null, { id: r.id })} title="Delete this program?" description="Classes linked to it remain, without a program." confirmLabel="Delete" trigger={del} />
          </>
        )}
      />
    </Panel>
  );
}

async function DepartmentsTab() {
  const rows = await db.department.findMany({ orderBy: { sortOrder: "asc" } });
  const fields: FieldDef[] = [
    { type: "bilingual", name: "name", label: "Department", required: true },
    { type: "bilingual", name: "description", label: "Description", multiline: true, rows: 2 },
    { type: "number", name: "sortOrder", label: "Order", step: "1" },
    { type: "text", name: "slug", label: "Slug" },
    { type: "switch", name: "isActive", label: "Active", span: 2 },
  ];
  return (
    <Panel title="Departments" actions={<CrudDialog title="New department" fields={fields} action={saveDepartment} defaults={{ slug: "", nameBn: "", nameEn: "", descriptionBn: "", descriptionEn: "", sortOrder: rows.length, isActive: true }} trigger={<Button size="sm"><Plus aria-hidden /> New department</Button>} />}>
      <DataTable
        caption="Departments"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No departments yet."
        columns={[
          { key: "name", header: "Department", mobile: "primary", cell: (r) => <span className="font-medium">{bilingual(r.nameBn, r.nameEn)}</span> },
          { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} /> },
        ]}
        actions={(r) => (
          <>
            <CrudDialog title="Edit department" fields={fields} action={saveDepartment} defaults={{ id: r.id, slug: r.slug, nameBn: r.nameBn, nameEn: r.nameEn, descriptionBn: r.descriptionBn, descriptionEn: r.descriptionEn, sortOrder: r.sortOrder, isActive: r.isActive }} trigger={edit} />
            <ConfirmAction action={deleteDepartment.bind(null, { id: r.id })} title="Delete this department?" description="Linked classes, subjects and staff keep their records." confirmLabel="Delete" trigger={del} />
          </>
        )}
      />
    </Panel>
  );
}
