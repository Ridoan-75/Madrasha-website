"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { saveRoutine } from "@/server/actions/admin/academic-actions";
import { useUnsavedChangesWarning } from "@/components/admin/form/use-server-form";

const DAYS = [
  ["SAT", "Saturday"], ["SUN", "Sunday"], ["MON", "Monday"], ["TUE", "Tuesday"], ["WED", "Wednesday"], ["THU", "Thursday"], ["FRI", "Friday"],
] as const;
type Day = (typeof DAYS)[number][0];
type Slot = { day: Day; startTime: string; endTime: string; subjectId: string; teacherId: string; labelBn: string; labelEn: string; room: string };
type Option = { value: string; label: string };

export function RoutineEditor({ academicYearId, sectionId, initial, status: initialStatus, noteBn, noteEn, subjects, teachers }: { academicYearId: string; sectionId: string; initial: Slot[]; status: "DRAFT" | "PUBLISHED" | "ARCHIVED"; noteBn: string; noteEn: string; subjects: Option[]; teachers: Option[] }) {
  const [slots, setSlots] = useState<Slot[]>(initial);
  const [status, setStatus] = useState(initialStatus);
  const [note, setNote] = useState({ bn: noteBn, en: noteEn });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const router = useRouter();
  const dirty = JSON.stringify({ slots, status, note }) !== JSON.stringify({ slots: initial, status: initialStatus, note: { bn: noteBn, en: noteEn } });
  useUnsavedChangesWarning(dirty && !pending);

  const set = (i: number, patch: Partial<Slot>) => setSlots((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const add = (day: Day) => {
    const last = [...slots].reverse().find((s) => s.day === day);
    setSlots((s) => [...s, { day, startTime: last?.endTime ?? "08:00", endTime: "", subjectId: "", teacherId: "", labelBn: "", labelEn: "", room: "" }]);
  };
  const copyDay = (from: Day, to: Day) => setSlots((s) => [...s.filter((x) => x.day !== to), ...s.filter((x) => x.day === from).map((x) => ({ ...x, day: to }))]);
  const save = () =>
    start(async () => {
      setErrors({});
      const r = await saveRoutine({ academicYearId, sectionId, status, noteBn: note.bn, noteEn: note.en, slots });
      if (!r.ok) {
        setErrors(r.fieldErrors ?? {});
        toast.error(r.error);
        return;
      }
      toast.success(status === "PUBLISHED" ? "Routine saved and published" : "Routine saved");
      router.refresh();
    });

  return (
    <div className="space-y-5">
      {DAYS.map(([day, label]) => {
        const rows = slots.map((s, i) => ({ s, i })).filter((x) => x.s.day === day).sort((a, b) => a.s.startTime.localeCompare(b.s.startTime));
        return (
          <section key={day} className="rounded-md border border-sand-200 bg-white shadow-card" aria-labelledby={`day-${day}`}>
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-sand-200 px-4 py-2.5">
              <h3 id={`day-${day}`} className="font-semibold text-sand-900">{label} <span className="ms-1 text-xs font-normal text-sand-500">{rows.length} period(s)</span></h3>
              <div className="flex flex-wrap gap-1">
                {rows.length ? (
                  <NativeSelect aria-label={`Copy ${label} to another day`} className="h-9 w-40 text-xs" value="" onChange={(e) => e.target.value && copyDay(day, e.target.value as Day)}>
                    <option value="">Copy to…</option>
                    {DAYS.filter(([d]) => d !== day).map(([d, l]) => <option key={d} value={d}>{l}</option>)}
                  </NativeSelect>
                ) : null}
                <Button type="button" size="sm" variant="outline" onClick={() => add(day)}><Plus aria-hidden /> Period</Button>
              </div>
            </header>
            {rows.length ? (
              <ul className="divide-y divide-sand-100">
                {rows.map(({ s, i }) => (
                  <li key={i} className="grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-[6rem_6rem_1fr_1fr_1fr_5rem_auto] lg:items-start">
                    <label className="text-xs text-sand-600">Start<Input type="time" value={s.startTime} onChange={(e) => set(i, { startTime: e.target.value })} aria-invalid={Boolean(errors[`slots.${i}.startTime`]) || undefined} /></label>
                    <label className="text-xs text-sand-600">End<Input type="time" value={s.endTime} onChange={(e) => set(i, { endTime: e.target.value })} aria-invalid={Boolean(errors[`slots.${i}.endTime`]) || undefined} /></label>
                    <label className="text-xs text-sand-600">Subject
                      <NativeSelect value={s.subjectId} onChange={(e) => set(i, { subjectId: e.target.value })} aria-invalid={Boolean(errors[`slots.${i}.subjectId`]) || undefined}>
                        <option value="">— (use label)</option>
                        {subjects.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </NativeSelect>
                    </label>
                    <label className="text-xs text-sand-600">Teacher
                      <NativeSelect value={s.teacherId} onChange={(e) => set(i, { teacherId: e.target.value })}>
                        <option value="">—</option>
                        {teachers.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </NativeSelect>
                    </label>
                    <label className="text-xs text-sand-600">Label (e.g. Break, Assembly)<Input value={s.labelEn} onChange={(e) => set(i, { labelEn: e.target.value })} placeholder="English" /><Input lang="bn" className="mt-1" value={s.labelBn} onChange={(e) => set(i, { labelBn: e.target.value })} placeholder="বাংলা" /></label>
                    <label className="text-xs text-sand-600">Room<Input value={s.room} onChange={(e) => set(i, { room: e.target.value })} /></label>
                    <div className="flex items-end gap-1 lg:pt-5">
                      <button type="button" onClick={() => setSlots((x) => [...x, { ...s }])} className="grid size-10 place-items-center rounded-xs hover:bg-sand-100" aria-label="Duplicate period"><Copy className="size-4" /></button>
                      <button type="button" onClick={() => setSlots((x) => x.filter((_, j) => j !== i))} className="grid size-10 place-items-center rounded-xs text-danger-700 hover:bg-danger-50" aria-label="Remove period"><Trash2 className="size-4" /></button>
                    </div>
                    {["startTime", "endTime", "subjectId"].map((f) => (errors[`slots.${i}.${f}`] ? <p key={f} role="alert" className="text-xs font-medium text-danger-700 sm:col-span-2 lg:col-span-7">{errors[`slots.${i}.${f}`]}</p> : null))}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-3 text-sm text-sand-500">No classes on this day.</p>
            )}
          </section>
        );
      })}
      <section className="grid gap-3 rounded-md border border-sand-200 bg-white p-4 shadow-card md:grid-cols-3">
        <label className="text-sm">Status
          <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
            <option value="DRAFT">Draft — not public</option>
            <option value="PUBLISHED">Published on website</option>
            <option value="ARCHIVED">Archived</option>
          </NativeSelect>
        </label>
        <label className="text-sm">Note (বাংলা)<Input lang="bn" value={note.bn} onChange={(e) => setNote({ ...note, bn: e.target.value })} /></label>
        <label className="text-sm">Note (English)<Input value={note.en} onChange={(e) => setNote({ ...note, en: e.target.value })} /></label>
      </section>
      {Object.keys(errors).length ? <Alert tone="danger">Some periods need attention — check the highlighted fields.</Alert> : null}
      <div className="sticky bottom-16 z-20 flex items-center justify-end gap-3 border-t border-sand-200 bg-white/95 py-3 backdrop-blur lg:static lg:border-0 lg:bg-transparent">
        <span className="text-sm text-sand-600">{dirty ? "Unsaved changes" : "Saved"}</span>
        <Button type="button" onClick={save} loading={pending}>Save routine</Button>
      </div>
    </div>
  );
}
