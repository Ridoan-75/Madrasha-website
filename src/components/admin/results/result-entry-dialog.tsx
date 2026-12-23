"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { saveResultEntry } from "@/server/actions/admin/results-actions";
import type { GridSubject } from "./marks-grid";

type Value = { resultId?: string; roll: string; registrationNo: string; studentNameBn: string; studentNameEn: string; fatherName: string; motherName: string; sectionName: string; remarks: string; marks: Record<string, { obtained: string; isAbsent: boolean }> };

export function ResultEntryDialog({ examinationClassId, subjects, initial, published, trigger, title }: { examinationClassId: string; subjects: GridSubject[]; initial: Value; published: boolean; trigger: React.ReactNode; title: string }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(initial);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const field = (k: keyof Omit<Value, "marks" | "resultId">, label: string, opts: { required?: boolean; lang?: string } = {}) => (
    <label className="text-sm">
      {label}{opts.required ? <span className="text-danger-600" aria-hidden> *</span> : null}
      <Input value={v[k]} lang={opts.lang} onChange={(e) => setV({ ...v, [k]: e.target.value })} aria-invalid={Boolean(errors[k]) || undefined} />
      {errors[k] ? <span role="alert" className="text-xs text-danger-700">{errors[k]}</span> : null}
    </label>
  );
  const save = () =>
    start(async () => {
      setError(null);
      const r = await saveResultEntry({
        examinationClassId,
        resultId: v.resultId,
        roll: v.roll,
        registrationNo: v.registrationNo,
        studentNameBn: v.studentNameBn,
        studentNameEn: v.studentNameEn,
        fatherName: v.fatherName,
        motherName: v.motherName,
        sectionName: v.sectionName,
        remarks: v.remarks,
        reason,
        marks: Object.fromEntries(subjects.map((s) => [s.id, { obtained: v.marks[s.id]?.isAbsent || v.marks[s.id]?.obtained === "" || v.marks[s.id]?.obtained === undefined ? null : Number(v.marks[s.id].obtained), isAbsent: Boolean(v.marks[s.id]?.isAbsent) }])),
      });
      if (!r.ok) {
        setError(r.error);
        setErrors(r.fieldErrors ?? {});
        return;
      }
      toast.success("Result saved");
      setOpen(false);
      router.refresh();
    });
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setV(initial); setReason(""); setErrors({}); setError(null); } }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={title} size="xl">
        <div className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {field("roll", "Roll", { required: true })}
            {field("registrationNo", "Registration no.", { required: true })}
            {field("sectionName", "Section")}
            {field("remarks", "Remarks")}
            {field("studentNameBn", "Name (বাংলা)", { lang: "bn" })}
            {field("studentNameEn", "Name (English)")}
            {field("fatherName", "Father’s name")}
            {field("motherName", "Mother’s name")}
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-sand-900">Marks</legend>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {subjects.map((s) => {
                const m = v.marks[s.id] ?? { obtained: "", isAbsent: false };
                return (
                  <div key={s.id} className="rounded-sm border border-sand-200 p-2.5">
                    <label className="text-sm">
                      {s.label} <span className="text-xs text-sand-500">/ {s.fullMarks}{s.isOptional ? " · optional" : ""}</span>
                      <Input inputMode="decimal" value={m.obtained} disabled={m.isAbsent} onChange={(e) => setV({ ...v, marks: { ...v.marks, [s.id]: { obtained: e.target.value.replace(/[^\d.]/g, ""), isAbsent: false } } })} aria-invalid={Boolean(errors[`marks.${s.id}`]) || undefined} />
                    </label>
                    <label className="mt-1.5 flex items-center gap-2 text-xs text-sand-700">
                      <input type="checkbox" className="size-4 accent-brand-700" checked={m.isAbsent} onChange={(e) => setV({ ...v, marks: { ...v.marks, [s.id]: { obtained: "", isAbsent: e.target.checked } } })} /> Absent
                    </label>
                    {errors[`marks.${s.id}`] ? <p role="alert" className="text-xs text-danger-700">{errors[`marks.${s.id}`]}</p> : null}
                  </div>
                );
              })}
            </div>
          </fieldset>
          {published || initial.resultId ? (
            <label className="block text-sm">
              Reason for change {published ? <span className="text-danger-600">* (results are published)</span> : <span className="text-sand-500">(kept in revision history)</span>}
              <Input value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={Boolean(errors.reason) || undefined} />
            </label>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} loading={pending} disabled={published && !reason.trim()}>Save result</Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
