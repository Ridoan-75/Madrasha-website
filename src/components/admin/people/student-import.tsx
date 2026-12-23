"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileSpreadsheet, Loader2, Upload, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { acceptFor } from "@/lib/upload-purposes";
import { uploadFile } from "@/lib/upload-client";
import { commitStudentImport, previewStudentImport } from "@/server/actions/admin/people-actions";

type Preview = { total: number; valid: number; rows: { row: number; values: Record<string, string>; issues: string[]; ok: boolean }[] };

export function StudentImport({ years }: { years: { value: string; label: string }[] }) {
  const [yearId, setYearId] = useState(years[0]?.value ?? "");
  const [file, setFile] = useState<{ id: string; name: string } | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const choose = async (f: File | undefined) => {
    if (!f) return;
    setPreview(null);
    setProgress(0);
    try {
      const m = await uploadFile(f, "student-import", setProgress);
      setFile({ id: m.id, name: m.originalName });
      start(async () => {
        const r = await previewStudentImport({ fileId: m.id, academicYearId: yearId });
        if (!r.ok) toast.error(r.error);
        else setPreview(r.data);
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setProgress(null);
      if (ref.current) ref.current.value = "";
    }
  };

  const commit = () =>
    start(async () => {
      if (!file) return;
      const r = await commitStudentImport({ fileId: file.id, academicYearId: yearId });
      if (!r.ok) return void toast.error(r.error);
      toast.success(`${r.data.created} student(s) imported, ${r.data.skipped} skipped`);
      router.push("/admin/students");
    });

  return (
    <div className="space-y-5">
      <div className="grid gap-3 rounded-md border border-sand-200 bg-white p-4 shadow-card sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="text-sm font-medium">Academic year for the enrollments
          <NativeSelect value={yearId} onChange={(e) => { setYearId(e.target.value); setPreview(null); }}>{years.map((y) => <option key={y.value} value={y.value}>{y.label}</option>)}</NativeSelect>
        </label>
        <div>
          <input ref={ref} type="file" accept={acceptFor("student-import")} className="sr-only" id="student-file" onChange={(e) => choose(e.target.files?.[0])} />
          <Button type="button" onClick={() => ref.current?.click()} disabled={progress !== null || pending || !yearId}>
            {progress !== null ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
            {progress !== null ? `Uploading ${progress}%` : "Choose CSV or Excel file"}
          </Button>
        </div>
      </div>
      {pending && !preview ? <p className="flex items-center gap-2 text-sm text-sand-600"><Loader2 className="size-4 animate-spin" /> Checking every row…</p> : null}
      {preview ? (
        <div className="space-y-4">
          <Alert tone={preview.valid === preview.total ? "success" : "warning"} title={`${preview.valid} of ${preview.total} rows are ready to import`}>
            Rows with problems are skipped. Fix them in the file and import again — duplicates are detected automatically. Nothing is saved until you confirm.
          </Alert>
          <div className="max-h-[28rem] overflow-auto rounded-md border border-sand-200 bg-white">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="sticky top-0 bg-sand-50 text-xs uppercase text-sand-600">
                <tr><th className="px-3 py-2">Row</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Class</th><th className="px-3 py-2">Roll</th><th className="px-3 py-2">Registration</th><th className="px-3 py-2">Check</th></tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {preview.rows.map((r) => (
                  <tr key={r.row} className={r.ok ? "" : "bg-danger-50/50"}>
                    <td className="px-3 py-2 tabular text-sand-500">{r.row}</td>
                    <td className="px-3 py-2">{r.values.nameEn || r.values.nameBn}</td>
                    <td className="px-3 py-2">{r.values.classCode} {r.values.section}</td>
                    <td className="px-3 py-2 tabular">{r.values.roll}</td>
                    <td className="px-3 py-2 tabular">{r.values.registrationNo || "—"}</td>
                    <td className="px-3 py-2">{r.ok ? <span className="inline-flex items-center gap-1 text-success-700"><CheckCircle2 className="size-4" aria-hidden /> Ready</span> : <span className="inline-flex items-start gap-1 text-danger-700"><XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{r.issues.join("; ")}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm text-sand-600"><FileSpreadsheet className="size-4" aria-hidden /> {file?.name}</p>
            <Button type="button" onClick={commit} loading={pending} disabled={preview.valid === 0}>Import {preview.valid} student(s)</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
