"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Pencil, RotateCcw, SkipForward } from "lucide-react";
import { toast } from "sonner";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { Candidate, Issue } from "@/lib/result-import";
import { cn } from "@/lib/utils";
import { cancelResultImport, commitResultImport, flagImportRow, updateImportRow } from "@/server/actions/admin/results-actions";

type Subject = { id: string; label: string; fullMarks: number };
export type ReviewRow = { id: string; rowNumber: number; rawText: string; data: Candidate; issues: Issue[]; status: string; confidence: number | null; isEdited: boolean; overwrite: boolean };

const TONE: Record<string, "success" | "warning" | "danger" | "info" | "neutral"> = { VALID: "success", WARNING: "warning", ERROR: "danger", DUPLICATE: "info", SKIPPED: "neutral" };

export function ImportReview({ importId, examinationClassId, subjects, rows, editable }: { importId: string; examinationClassId: string; subjects: Subject[]; rows: ReviewRow[]; editable: boolean }) {
  const [filter, setFilter] = useState<string>("ALL");
  const [editing, setEditing] = useState<ReviewRow | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const counts = useMemo(() => rows.reduce<Record<string, number>>((a, r) => ({ ...a, [r.status]: (a[r.status] ?? 0) + 1 }), {}), [rows]);
  const toSave = rows.filter((r) => r.status === "VALID" || r.status === "WARNING" || (r.status === "DUPLICATE" && r.overwrite)).length;
  const visible = filter === "ALL" ? rows : rows.filter((r) => r.status === filter);

  const flag = (rowId: string, patch: { skip?: boolean; overwrite?: boolean }) =>
    start(async () => {
      const r = await flagImportRow({ rowId, ...patch });
      if (!r.ok) toast.error(r.error);
      router.refresh();
    });

  const commit = () =>
    start(async () => {
      const r = await commitResultImport({ importId, confirm: true });
      if (!r.ok) return void toast.error(r.error);
      toast.success(`${r.data.saved} result(s) saved, ${r.data.skipped} skipped. Results are not published yet.`);
      router.push(`/admin/results/classes/${r.data.examinationClassId}?tab=results`);
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter rows">
        {["ALL", "VALID", "WARNING", "DUPLICATE", "ERROR", "SKIPPED"].map((s) => (
          <button key={s} type="button" onClick={() => setFilter(s)} aria-pressed={filter === s} className={cn("inline-flex h-9 items-center gap-1.5 rounded-sm border px-3 text-sm", filter === s ? "border-brand-700 bg-brand-50 font-semibold text-brand-800" : "border-sand-300 bg-white")}>
            {s === "ALL" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}
            <span className="rounded-full bg-sand-100 px-1.5 text-xs">{s === "ALL" ? rows.length : (counts[s] ?? 0)}</span>
          </button>
        ))}
      </div>

      <ul className="space-y-2" aria-busy={pending}>
        {visible.map((r) => (
          <li key={r.id} className={cn("rounded-md border bg-white shadow-card", r.status === "ERROR" ? "border-danger-600/30" : r.status === "SKIPPED" ? "border-dashed border-sand-300 opacity-70" : "border-sand-200")}>
            <div className="flex flex-wrap items-start gap-3 p-3">
              <span className="w-10 shrink-0 text-xs text-sand-500 tabular">#{r.rowNumber}</span>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sand-900">
                  {r.data.studentNameEn || r.data.studentNameBn || <span className="italic text-sand-500">no name</span>}
                  <span className="ms-2 text-xs font-normal text-sand-500 tabular">Roll {r.data.roll || "—"} · Reg {r.data.registrationNo || "—"}{r.data.sectionName ? ` · ${r.data.sectionName}` : ""}</span>
                </p>
                <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-sand-700 tabular">
                  {subjects.map((s) => {
                    const m = r.data.marks[s.id];
                    const bad = r.issues.some((i) => i.field === `marks.${s.id}` && i.severity === "error");
                    return <span key={s.id} className={bad ? "font-semibold text-danger-700" : undefined}>{s.label}: {m?.isAbsent ? "AB" : (m?.obtained ?? "—")}</span>;
                  })}
                </p>
                {r.issues.length ? (
                  <ul className="mt-1.5 space-y-0.5 text-xs">
                    {r.issues.map((i, n) => <li key={n} className={i.severity === "error" ? "text-danger-700" : "text-warning-700"}>{i.severity === "error" ? "✕" : "!"} {i.message}</li>)}
                  </ul>
                ) : null}
                {r.rawText ? (
                  <details className="mt-1.5 text-xs text-sand-500">
                    <summary className="inline-flex cursor-pointer items-center gap-1">Original text <ChevronDown className="size-3" aria-hidden /></summary>
                    <pre className="mt-1 whitespace-pre-wrap break-all rounded-xs bg-sand-50 p-2 font-mono">{r.rawText}</pre>
                  </details>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <Badge tone={TONE[r.status]}>{r.status.toLowerCase()}</Badge>
                {r.isEdited ? <span className="text-[0.6875rem] text-sand-500">edited</span> : null}
              </div>
            </div>
            {editable ? (
              <div className="flex flex-wrap gap-1 border-t border-sand-100 p-2">
                <Button size="sm" variant="ghost" onClick={() => setEditing(r)}><Pencil aria-hidden /> Edit</Button>
                {r.status === "SKIPPED" ? (
                  <Button size="sm" variant="ghost" onClick={() => flag(r.id, { skip: false })}><RotateCcw aria-hidden /> Include</Button>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => flag(r.id, { skip: true })}><SkipForward aria-hidden /> Skip</Button>
                )}
                {r.status === "DUPLICATE" ? (
                  <label className="ms-auto flex items-center gap-2 px-2 text-sm">
                    <input type="checkbox" className="size-4 accent-brand-700" checked={r.overwrite} onChange={(e) => flag(r.id, { overwrite: e.target.checked })} />
                    Overwrite the saved result
                  </label>
                ) : null}
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      {editable ? (
        <div className="sticky bottom-16 z-20 space-y-3 rounded-md border border-sand-200 bg-white p-4 shadow-raised lg:bottom-3">
          <Alert tone={counts.ERROR ? "warning" : "info"}>
            {toSave} row(s) will be saved. {counts.ERROR ?? 0} row(s) with errors and {counts.SKIPPED ?? 0} skipped row(s) will not be saved. Duplicates are only saved when “Overwrite” is ticked. Saving does <strong>not</strong> publish results.
          </Alert>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 accent-brand-700" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            I have compared these rows with the original result sheet and confirm they are correct.
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <ConfirmAction action={cancelResultImport.bind(null, { id: importId })} title="Cancel this import?" description="No results will be saved. The uploaded file stays in private storage." confirmLabel="Cancel import" redirectTo={`/admin/results/classes/${examinationClassId}?tab=imports`} trigger={<Button variant="ghost">Cancel import</Button>} />
            <Button onClick={commit} loading={pending} disabled={!confirmed || toSave === 0}>Save {toSave} result(s)</Button>
          </div>
        </div>
      ) : null}

      <RowEditor key={editing?.id ?? "none"} row={editing} subjects={subjects} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); router.refresh(); }} />
    </div>
  );
}

function RowEditor({ row, subjects, onClose, onSaved }: { row: ReviewRow | null; subjects: Subject[]; onClose: () => void; onSaved: () => void }) {
  const [data, setData] = useState<Candidate | null>(row?.data ?? null);
  const [pending, start] = useTransition();
  if (!row || !data) return null;
  const set = (k: keyof Omit<Candidate, "marks">, v: string) => setData({ ...data, [k]: v });
  const save = () =>
    start(async () => {
      const r = await updateImportRow({ rowId: row.id, data });
      if (!r.ok) return void toast.error(r.error);
      toast.success("Row updated and re-checked");
      onSaved();
    });
  const text = (k: keyof Omit<Candidate, "marks">, label: string, lang?: string) => (
    <label className="text-sm">{label}<Input lang={lang} value={data[k]} onChange={(e) => set(k, e.target.value)} /></label>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Edit row ${row.rowNumber}`} size="xl">
        {row.rawText ? <pre className="mb-4 whitespace-pre-wrap break-all rounded-sm bg-sand-50 p-3 font-mono text-xs text-sand-700">{row.rawText}</pre> : null}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {text("roll", "Roll")}
          {text("registrationNo", "Registration no.")}
          {text("sectionName", "Section")}
          {text("remarks", "Remarks")}
          {text("studentNameBn", "Name (বাংলা)", "bn")}
          {text("studentNameEn", "Name (English)")}
          {text("fatherName", "Father’s name")}
          {text("motherName", "Mother’s name")}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {subjects.map((s) => {
            const m = data.marks[s.id] ?? { obtained: null, isAbsent: false, raw: "" };
            return (
              <div key={s.id} className="rounded-sm border border-sand-200 p-2.5 text-sm">
                <label>{s.label} <span className="text-xs text-sand-500">/ {s.fullMarks}</span>
                  <Input inputMode="decimal" disabled={m.isAbsent} value={m.obtained ?? ""} onChange={(e) => setData({ ...data, marks: { ...data.marks, [s.id]: { obtained: e.target.value === "" ? null : Number(e.target.value.replace(/[^\d.]/g, "")), isAbsent: false, raw: e.target.value } } })} />
                </label>
                <label className="mt-1.5 flex items-center gap-2 text-xs"><input type="checkbox" className="size-4 accent-brand-700" checked={m.isAbsent} onChange={(e) => setData({ ...data, marks: { ...data.marks, [s.id]: { obtained: null, isAbsent: e.target.checked, raw: e.target.checked ? "AB" : "" } } })} /> Absent</label>
              </div>
            );
          })}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} loading={pending}>Save row</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
