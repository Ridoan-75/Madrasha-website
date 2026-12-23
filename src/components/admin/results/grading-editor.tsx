"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { saveGradingScheme } from "@/server/actions/admin/results-actions";

type Band = { label: string; labelBn: string; minPercent: string; point: string; isFail: boolean };
type Scheme = { id?: string; name: string; description: string; calculatesGpa: boolean; maxGpa: string; optionalSubjectThreshold: string; failIfAnySubjectFails: boolean; overallGradeBasis: "GPA" | "PERCENTAGE"; bands: Band[] };

export function GradingEditor({ initial, locked }: { initial: Scheme; locked: boolean }) {
  const [s, setS] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const router = useRouter();
  const setBand = (i: number, patch: Partial<Band>) => setS({ ...s, bands: s.bands.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  const save = () =>
    start(async () => {
      setErrors({});
      const r = await saveGradingScheme({ ...s, maxGpa: s.maxGpa, optionalSubjectThreshold: s.optionalSubjectThreshold, bands: s.bands.map((b) => ({ ...b, minPercent: b.minPercent, point: b.point })) });
      if (!r.ok) {
        setErrors(r.fieldErrors ?? {});
        return void toast.error(r.error);
      }
      toast.success("Saved. The scheme must be verified again before results using it can be published.");
      router.push(`/admin/results/grading/${r.data.id}`);
      router.refresh();
    });
  return (
    <div className="space-y-5">
      {locked ? <Alert tone="warning">This scheme is used by published results and cannot be changed. Create a new scheme instead.</Alert> : null}
      <section className="grid gap-4 rounded-md border border-sand-200 bg-white p-4 shadow-card md:grid-cols-2">
        <label className="text-sm md:col-span-2">Name<Input value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} aria-invalid={Boolean(errors.name) || undefined} /></label>
        <label className="text-sm md:col-span-2">Description / source of these rules<Textarea rows={2} value={s.description} onChange={(e) => setS({ ...s, description: e.target.value })} /></label>
        <div className="flex items-center justify-between gap-3 rounded-sm border border-sand-200 px-3 py-2.5 text-sm">Calculate GPA <Switch checked={s.calculatesGpa} onCheckedChange={(v) => setS({ ...s, calculatesGpa: v })} aria-label="Calculate GPA" /></div>
        <div className="flex items-center justify-between gap-3 rounded-sm border border-sand-200 px-3 py-2.5 text-sm">Failing any compulsory subject fails the result <Switch checked={s.failIfAnySubjectFails} onCheckedChange={(v) => setS({ ...s, failIfAnySubjectFails: v })} aria-label="Fail if any subject fails" /></div>
        <label className="text-sm">Maximum GPA<Input inputMode="decimal" value={s.maxGpa} onChange={(e) => setS({ ...s, maxGpa: e.target.value })} disabled={!s.calculatesGpa} /></label>
        <label className="text-sm">Optional-subject threshold<Input inputMode="decimal" value={s.optionalSubjectThreshold} onChange={(e) => setS({ ...s, optionalSubjectThreshold: e.target.value })} disabled={!s.calculatesGpa} /><span className="text-xs text-sand-500">Points above this from an optional subject are added (e.g. 2.00).</span></label>
        <label className="text-sm">Overall grade based on
          <NativeSelect value={s.overallGradeBasis} onChange={(e) => setS({ ...s, overallGradeBasis: e.target.value as Scheme["overallGradeBasis"] })}>
            <option value="GPA">GPA</option>
            <option value="PERCENTAGE">Total percentage</option>
          </NativeSelect>
        </label>
      </section>
      <section className="rounded-md border border-sand-200 bg-white shadow-card">
        <header className="flex items-center justify-between border-b border-sand-200 px-4 py-3">
          <h2 className="font-semibold">Grade bands</h2>
          <Button size="sm" variant="outline" onClick={() => setS({ ...s, bands: [...s.bands, { label: "", labelBn: "", minPercent: "", point: "", isFail: false }] })}><Plus aria-hidden /> Band</Button>
        </header>
        {errors.bands ? <p role="alert" className="px-4 pt-3 text-sm text-danger-700">{errors.bands}</p> : null}
        <ul className="divide-y divide-sand-100">
          {s.bands.map((b, i) => (
            <li key={i} className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto_auto] sm:items-end">
              <label className="text-xs text-sand-600">Label<Input value={b.label} onChange={(e) => setBand(i, { label: e.target.value })} aria-invalid={Boolean(errors[`bands.${i}.label`]) || undefined} /></label>
              <label className="text-xs text-sand-600">Label (বাংলা)<Input lang="bn" value={b.labelBn} onChange={(e) => setBand(i, { labelBn: e.target.value })} /></label>
              <label className="text-xs text-sand-600">From %<Input inputMode="decimal" value={b.minPercent} onChange={(e) => setBand(i, { minPercent: e.target.value })} /></label>
              <label className="text-xs text-sand-600">Grade point<Input inputMode="decimal" value={b.point} onChange={(e) => setBand(i, { point: e.target.value })} aria-invalid={Boolean(errors[`bands.${i}.point`]) || undefined} /></label>
              <label className="flex h-10 items-center gap-2 text-xs"><input type="checkbox" className="size-4 accent-brand-700" checked={b.isFail} onChange={(e) => setBand(i, { isFail: e.target.checked })} /> Fail</label>
              <button type="button" onClick={() => setS({ ...s, bands: s.bands.filter((_, j) => j !== i) })} className="grid size-10 place-items-center rounded-xs text-danger-700 hover:bg-danger-50" aria-label="Remove band"><Trash2 className="size-4" /></button>
            </li>
          ))}
        </ul>
      </section>
      <div className="flex justify-end"><Button onClick={save} loading={pending} disabled={locked}>Save scheme</Button></div>
    </div>
  );
}
