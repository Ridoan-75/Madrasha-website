"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { saveAttendance } from "@/server/actions/admin/attendance-actions";
import { useUnsavedChangesWarning } from "@/components/admin/form/use-server-form";

type Status = "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";
type Student = { enrollmentId: string; roll: number; name: string; status: Status | null };
const OPTIONS: { value: Status; label: string; short: string; cls: string }[] = [
  { value: "PRESENT", label: "Present", short: "P", cls: "data-[on=true]:bg-success-700 data-[on=true]:text-white" },
  { value: "ABSENT", label: "Absent", short: "A", cls: "data-[on=true]:bg-danger-600 data-[on=true]:text-white" },
  { value: "LATE", label: "Late", short: "L", cls: "data-[on=true]:bg-warning-700 data-[on=true]:text-white" },
  { value: "EXCUSED", label: "Excused", short: "E", cls: "data-[on=true]:bg-info-700 data-[on=true]:text-white" },
];

/** Touch-friendly attendance register: one segmented control per student. */
export function AttendanceRegister({ sectionId, date, students, note: initialNote, alreadyTaken }: { sectionId: string; date: string; students: Student[]; note: string; alreadyTaken: boolean }) {
  const [rows, setRows] = useState(students.map((s) => ({ ...s, status: s.status ?? ("PRESENT" as Status) })));
  const [note, setNote] = useState(initialNote);
  const [pending, start] = useTransition();
  const router = useRouter();
  // Only real edits count as unsaved changes; merely opening a new day's register does not.
  const dirty = rows.some((r, i) => r.status !== (students[i].status ?? "PRESENT")) || note !== initialNote;
  useUnsavedChangesWarning(dirty && !pending);
  const counts = OPTIONS.map((o) => ({ ...o, n: rows.filter((r) => r.status === o.value).length }));
  const save = () =>
    start(async () => {
      const r = await saveAttendance({ sectionId, date, note, records: rows.map((x) => ({ enrollmentId: x.enrollmentId, status: x.status, note: "" })) });
      if (!r.ok) return void toast.error(r.error);
      toast.success(`Attendance saved for ${r.data.saved} student(s)`);
      router.refresh();
    });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {counts.map((c) => <span key={c.value} className="rounded-sm border border-sand-200 bg-white px-2.5 py-1 text-sm">{c.label}: <strong className="tabular">{c.n}</strong></span>)}
        <Button size="sm" variant="outline" className="ms-auto" onClick={() => setRows((rs) => rs.map((r) => ({ ...r, status: "PRESENT" })))}><CheckCheck aria-hidden /> Mark all present</Button>
      </div>
      <ul className="divide-y divide-sand-100 rounded-md border border-sand-200 bg-white shadow-card">
        {rows.map((r, i) => (
          <li key={r.enrollmentId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
            <span className="min-w-0"><span className="me-2 inline-block w-8 text-sm text-sand-500 tabular">{r.roll}</span><span className="font-medium">{r.name}</span></span>
            <div role="radiogroup" aria-label={`Attendance for roll ${r.roll}`} className="flex overflow-hidden rounded-sm border border-sand-300">
              {OPTIONS.map((o) => (
                <button key={o.value} type="button" role="radio" aria-checked={r.status === o.value} data-on={r.status === o.value} onClick={() => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, status: o.value } : x)))} className={cn("h-10 min-w-11 border-e border-sand-300 px-2 text-sm font-semibold text-sand-600 last:border-e-0 hover:bg-sand-50", o.cls)} title={o.label}>
                  <span aria-hidden>{o.short}</span><span className="sr-only">{o.label}</span>
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <div className="sticky bottom-16 z-20 flex flex-col gap-2 border-t border-sand-200 bg-white/95 py-3 backdrop-blur sm:flex-row sm:items-center lg:bottom-0">
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for this day (optional)" className="sm:max-w-md" aria-label="Note" />
        <span className="text-sm text-sand-600 sm:ms-auto" aria-live="polite">
          {dirty ? "Unsaved changes" : alreadyTaken ? "Saved" : "Not saved yet for this day"}
        </span>
        <Button onClick={save} loading={pending}>{alreadyTaken ? "Update attendance" : "Save attendance"}</Button>
      </div>
    </div>
  );
}
