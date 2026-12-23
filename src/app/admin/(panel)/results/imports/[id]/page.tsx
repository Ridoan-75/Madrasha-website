import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { AdminPage } from "@/components/admin/page";
import { ImportReview, type ReviewRow } from "@/components/admin/results/import-review";
import { OcrRunner } from "@/components/admin/results/ocr-runner";
import { StatusBadge } from "@/components/admin/data-table";
import { Alert } from "@/components/ui/alert";
import type { Candidate, Issue } from "@/lib/result-import";
import { requirePagePermission } from "@/server/auth/guard";
import { bilingual, media } from "@/server/queries/admin";
import { getImportForReview } from "@/server/results/import-service";

export const metadata = { title: "Review import" };

export default async function ImportReviewPage(props: PageProps<"/admin/results/imports/[id]">) {
  await requirePagePermission("results.manage");
  const { id } = await props.params;
  const imp = await getImportForReview(id);
  if (!imp) notFound();
  const ec = imp.examinationClass;
  const file = media(imp.file);
  const editable = imp.status === "NEEDS_REVIEW";
  const rows: ReviewRow[] = imp.rows.map((r) => ({ id: r.id, rowNumber: r.rowNumber, rawText: r.rawText, data: r.data as unknown as Candidate, issues: (r.issues as unknown as Issue[]) ?? [], status: r.status, confidence: r.confidence, isEdited: r.isEdited, overwrite: r.overwrite }));
  return (
    <AdminPage
      title="Review imported results"
      description={<span className="flex flex-wrap items-center gap-2">{ec.class.nameEn || ec.class.nameBn} · {bilingual(ec.examination.nameBn, ec.examination.nameEn)} · {ec.examination.academicYear.name} <StatusBadge status={imp.status} /></span>}
      crumbs={[{ label: "Results", href: "/admin/results" }, { label: ec.class.nameEn || ec.class.nameBn, href: `/admin/results/classes/${ec.id}?tab=imports` }, { label: "Import review" }]}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-sm text-sand-700">
          {file ? <a href={file.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 font-medium text-brand-700 hover:underline"><FileText className="size-4" aria-hidden /> Open original file ({imp.originalFileName})</a> : null}
          <span>Source: {imp.source.replace("_", " ")}</span>
        </div>
        {imp.extractionNote ? <Alert tone={imp.source === "PDF_TEXT" || imp.source === "PDF_OCR" ? "warning" : "info"}>{imp.extractionNote}</Alert> : null}
        {editable && imp.source === "PDF_OCR" && rows.length === 0 && file ? <OcrRunner importId={imp.id} fileUrl={file.url} /> : null}
        {!editable ? <Alert tone="neutral">This import is {imp.status.toLowerCase()}{imp.committedRows ? ` — ${imp.committedRows} result(s) were saved` : ""}. It can no longer be changed.</Alert> : null}
        {rows.length ? (
          <ImportReview importId={imp.id} examinationClassId={ec.id} editable={editable} rows={rows} subjects={ec.subjects.map((s) => ({ id: s.id, label: s.code || s.nameEn || s.nameBn, fullMarks: s.fullMarks.toNumber() }))} />
        ) : null}
      </div>
    </AdminPage>
  );
}
