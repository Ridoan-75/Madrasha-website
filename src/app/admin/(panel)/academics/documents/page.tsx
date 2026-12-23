import { Pencil, Plus, Trash2 } from "lucide-react";
import { STATUS_OPTIONS } from "@/components/admin/content/field-sets";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { CrudDialog, type FieldDef } from "@/components/admin/crud-dialog";
import { DataTable, StatusBadge } from "@/components/admin/data-table";
import { AdminPage, Panel } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { deleteDocument, saveDocument } from "@/server/actions/admin/academic-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, media } from "@/server/queries/admin";
import { classOptions, yearOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Academic documents" };

const TYPES = [
  ["SYLLABUS", "Syllabus"], ["CLASS_ROUTINE", "Class routine (PDF)"], ["EXAM_ROUTINE", "Exam routine (PDF)"], ["CURRICULUM", "Curriculum"],
  ["ACADEMIC_CALENDAR", "Academic calendar (PDF)"], ["ADMISSION_FORM", "Admission form"], ["PROSPECTUS", "Prospectus"], ["OTHER", "Other"],
].map(([value, label]) => ({ value, label }));

export default async function DocumentsAdmin() {
  await requirePagePermission(["academics.manage", "admissions.manage"]);
  const [rows, classes, years, sessions] = await Promise.all([
    db.academicDocument.findMany({ where: { deletedAt: null }, orderBy: [{ type: "asc" }, { sortOrder: "asc" }], include: { file: true, class: true, academicYear: true } }),
    classOptions(),
    yearOptions(),
    db.admissionSession.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const sessionOptions = sessions.map((s) => ({ value: s.id, label: s.titleEn || s.titleBn }));
  const fields = (initial: ReturnType<typeof media>): FieldDef[] => [
    { type: "select", name: "type", label: "Document type", options: TYPES },
    { type: "select", name: "status", label: "Status", options: STATUS_OPTIONS },
    { type: "bilingual", name: "title", label: "Title", required: true },
    { type: "bilingual", name: "description", label: "Description", multiline: true, rows: 2 },
    { type: "media", name: "fileId", label: "PDF file", purpose: "public-document", initial, span: 2 },
    { type: "select", name: "classId", label: "Class", options: classes, placeholder: "All classes" },
    { type: "select", name: "academicYearId", label: "Academic year", options: years, placeholder: "Any" },
    { type: "select", name: "admissionSessionId", label: "Admission session", options: sessionOptions, placeholder: "None", hint: "Show on the admission page (for forms)." },
    { type: "number", name: "sortOrder", label: "Order", step: "1" },
  ];
  return (
    <AdminPage title="Academic documents" description="Syllabus, routines, forms and prospectus files available for download on the website." crumbs={[{ label: "Academic setup", href: "/admin/academics" }, { label: "Documents" }]} actions={<CrudDialog title="Upload document" fields={fields(null)} action={saveDocument} defaults={{ type: "SYLLABUS", titleBn: "", titleEn: "", descriptionBn: "", descriptionEn: "", fileId: "", classId: "", academicYearId: "", admissionSessionId: "", status: "PUBLISHED", sortOrder: 0 }} trigger={<Button><Plus aria-hidden /> Upload document</Button>} />}>
      <Panel bodyClassName="p-0 sm:p-0">
        <DataTable
          caption="Documents"
          rows={rows}
          rowKey={(r) => r.id}
          empty="No documents uploaded."
          columns={[
            { key: "title", header: "Title", mobile: "primary", cell: (r) => <a href={media(r.file)?.url} target="_blank" rel="noopener" className="font-medium text-brand-800 hover:underline">{bilingual(r.titleBn, r.titleEn)}</a> },
            { key: "type", header: "Type", cell: (r) => TYPES.find((t) => t.value === r.type)?.label },
            { key: "class", header: "Class / year", cell: (r) => [r.class?.nameEn || r.class?.nameBn, r.academicYear?.name].filter(Boolean).join(" · ") || "—" },
            { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
          ]}
          actions={(r) => (
            <>
              <CrudDialog title="Edit document" fields={fields(media(r.file))} action={saveDocument} defaults={{ id: r.id, type: r.type, titleBn: r.titleBn, titleEn: r.titleEn, descriptionBn: r.descriptionBn, descriptionEn: r.descriptionEn, fileId: r.fileId, classId: r.classId ?? "", academicYearId: r.academicYearId ?? "", admissionSessionId: r.admissionSessionId ?? "", status: r.status, sortOrder: r.sortOrder }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />
              <ConfirmAction action={deleteDocument.bind(null, { id: r.id })} title="Delete this document?" description="It will no longer be downloadable." confirmLabel="Delete" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Delete</Button>} />
            </>
          )}
        />
      </Panel>
    </AdminPage>
  );
}
