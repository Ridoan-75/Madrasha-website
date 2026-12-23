"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { saveMarksBatch } from "@/server/actions/admin/results-actions";
import { useUnsavedChangesWarning } from "@/components/admin/form/use-server-form";

export type GridSubject = { id: string; label: string; fullMarks: number; isOptional: boolean };
export type GridRow = {
  key: string;
  studentId: string | null;
  roll: string;
  registrationNo: string;
  studentNameBn: string;
  studentNameEn: string;
  fatherName: string;
  motherName: string;
  sectionName: string;
  marks: Record<string, { obtained: string; isAbsent: boolean }>;
  outcome?: string;
  gpa?: string;
};

/**
 * Spreadsheet-style marks entry. Enter moves to the next student in the same
 * subject; "AB" marks a student absent. Only changed rows are sent.
 */
export function MarksGrid({ examinationClassId, subjects, rows: initial, published }: { examinationClassId: string; subjects: GridSubject[]; rows: GridRow[]; published: boolean }) {
  const [rows, setRows] = useState(initial);
  const [reason, setReason] = useState("");
  const [filter, setFilter] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const initialByKey = useMemo(() => new Map(initial.map((r) => [r.key, JSON.stringify(r.marks)])), [initial]);
  const changed = rows.filter((r) => initialByKey.get(r.key) !== JSON.stringify(r.marks));
  useUnsavedChangesWarning(changed.length > 0 && !pending);

  const setMark = (key: string, subjectId: string, raw: string) =>
    setRows((rs) =>
      rs.map((r) => {
        if (r.key !== key) return r;
        const prev = r.marks[subjectId];
        // Deleting characters from "AB" clears the absent flag; typing "a" sets it.
        if (prev?.isAbsent && raw.trim().length < 2) return { ...r, marks: { ...r.marks, [subjectId]: { obtained: "", isAbsent: false } } };
        const absent = /^a/i.test(raw.trim());
        return { ...r, marks: { ...r.marks, [subjectId]: { obtained: absent ? "" : raw.replace(/[^\d.]/g, "").slice(0, 6), isAbsent: absent } } };
      }),
    );
  const toggleAbsent = (key: string, subjectId: string) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, marks: { ...r.marks, [subjectId]: { obtained: "", isAbsent: !r.marks[subjectId]?.isAbsent } } } : r)));

  const save = () =>
    start(async () => {
      const result = await saveMarksBatch({
        examinationClassId,
        reason,
        entries: changed.map((r) => ({
          studentId: r.studentId,
          roll: r.roll,
          registrationNo: r.registrationNo,
          studentNameBn: r.studentNameBn,
          studentNameEn: r.studentNameEn,
          fatherName: r.fatherName,
          motherName: r.motherName,
          sectionName: r.sectionName,
          marks: Object.fromEntries(subjects.map((s) => [s.id, { obtained: r.marks[s.id]?.isAbsent ? null : r.marks[s.id]?.obtained === "" || r.marks[s.id]?.obtained === undefined ? null : Number(r.marks[s.id].obtained), isAbsent: Boolean(r.marks[s.id]?.isAbsent) }])),
        })),
      });
      if (!result.ok) return void toast.error(result.error);
      toast.success(`Saved: ${result.data.created} new, ${result.data.updated} updated`);
      setReason("");
      router.refresh();
    });

  const visible = rows.filter((r) => !filter || `${r.roll} ${r.registrationNo} ${r.studentNameBn} ${r.studentNameEn}`.toLowerCase().includes(filter.toLowerCase()));
  const focusCell = (rowIndex: number, col: number) => document.querySelector<HTMLInputElement>(`[data-cell="${rowIndex}-${col}"]`)?.focus();
  const invalid = (s: GridSubject, v: string) => v !== "" && (Number.isNaN(Number(v)) || Number(v) < 0 || Number(v) > s.fullMarks);

  if (!subjects.length) return <Alert tone="warning">Add the examination subjects first (Subjects tab).</Alert>;
  if (!rows.length) return <Alert tone="info">No students are enrolled in this class for the examination’s academic year. Enroll students, import results from a file, or add results one by one.</Alert>;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by roll, registration or name…" className="sm:max-w-xs" aria-label="Filter students" />
        <p className="text-xs text-sand-600">Type marks, or <kbd className="rounded-xs border px-1">AB</kbd> for absent. <kbd className="rounded-xs border px-1">Enter</kbd> moves down.</p>
      </div>

      <div className="relative hidden overflow-x-auto rounded-md border border-sand-200 bg-white shadow-card md:block">
        <table className="w-full min-w-max text-sm">
          <thead className="bg-sand-50 text-xs text-sand-600">
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-sand-50 px-3 py-2 text-left font-semibold">Student</th>
              {subjects.map((s) => (
                <th key={s.id} scope="col" className="px-2 py-2 text-center font-semibold">
                  {s.label}
                  <span className="block font-normal text-sand-500">/{s.fullMarks}{s.isOptional ? " · opt." : ""}</span>
                </th>
              ))}
              <th scope="col" className="px-3 py-2 text-left font-semibold">Saved</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-100">
            {visible.map((r, ri) => {
              const dirty = initialByKey.get(r.key) !== JSON.stringify(r.marks);
              return (
                <tr key={r.key} className={cn(dirty && "bg-gold-50/60")}>
                  <th scope="row" className={cn("sticky left-0 z-10 max-w-56 px-3 py-1.5 text-left font-normal", dirty ? "bg-gold-50" : "bg-white")}>
                    <span className="block truncate font-medium text-sand-900">{r.studentNameEn || r.studentNameBn || "—"}</span>
                    <span className="block text-xs text-sand-500 tabular">Roll {r.roll}{r.sectionName ? ` · ${r.sectionName}` : ""} · Reg {r.registrationNo || "missing"}</span>
                  </th>
                  {subjects.map((s, ci) => {
                    const m = r.marks[s.id] ?? { obtained: "", isAbsent: false };
                    return (
                      <td key={s.id} className="px-1.5 py-1 text-center">
                        <input
                          data-cell={`${ri}-${ci}`}
                          value={m.isAbsent ? "AB" : m.obtained}
                          onChange={(e) => setMark(r.key, s.id, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); focusCell(ri + 1, ci); }
                            if (e.key === "ArrowUp") { e.preventDefault(); focusCell(ri - 1, ci); }
                          }}
                          inputMode="decimal"
                          aria-label={`${s.label} marks for roll ${r.roll}`}
                          aria-invalid={invalid(s, m.obtained) || undefined}
                          className={cn("h-9 w-16 rounded-xs border text-center tabular focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20", m.isAbsent ? "border-warning-700/30 bg-warning-50 font-semibold text-warning-700" : "border-sand-300", invalid(s, m.obtained) && "border-danger-600 bg-danger-50")}
                        />
                      </td>
                    );
                  })}
                  <td className="whitespace-nowrap px-3 py-1.5 text-xs text-sand-600">{r.outcome ? `${r.outcome.toLowerCase()}${r.gpa ? ` · ${r.gpa}` : ""}` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="space-y-2 md:hidden">
        {visible.map((r) => (
          <li key={r.key} className={cn("rounded-md border bg-white p-3 shadow-card", initialByKey.get(r.key) !== JSON.stringify(r.marks) ? "border-gold-400" : "border-sand-200")}>
            <p className="font-medium text-sand-900">{r.studentNameEn || r.studentNameBn || "—"}</p>
            <p className="text-xs text-sand-500 tabular">Roll {r.roll} · Reg {r.registrationNo || "missing"} {r.outcome ? `· ${r.outcome.toLowerCase()} ${r.gpa ?? ""}` : ""}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {subjects.map((s) => {
                const m = r.marks[s.id] ?? { obtained: "", isAbsent: false };
                return (
                  <label key={s.id} className="text-xs text-sand-600">
                    <span className="block truncate">{s.label} /{s.fullMarks}</span>
                    <span className="mt-0.5 flex gap-1">
                      <input value={m.isAbsent ? "AB" : m.obtained} disabled={m.isAbsent} onChange={(e) => setMark(r.key, s.id, e.target.value)} inputMode="decimal" className={cn("h-10 w-full min-w-0 rounded-xs border px-2 tabular", invalid(s, m.obtained) ? "border-danger-600" : "border-sand-300")} aria-invalid={invalid(s, m.obtained) || undefined} />
                      <button type="button" onClick={() => toggleAbsent(r.key, s.id)} aria-pressed={m.isAbsent} className={cn("h-10 shrink-0 rounded-xs border px-2 text-[0.6875rem] font-semibold", m.isAbsent ? "border-warning-700 bg-warning-50 text-warning-700" : "border-sand-300 text-sand-600")}>AB</button>
                    </span>
                  </label>
                );
              })}
            </div>
          </li>
        ))}
      </ul>

      <div className="sticky bottom-16 z-20 flex flex-col gap-2 border-t border-sand-200 bg-white/95 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-end lg:bottom-0">
        {published ? <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for correcting published results (required)" className="sm:max-w-md" aria-label="Reason for correction" /> : null}
        <span className="text-sm text-sand-600">{changed.length ? `${changed.length} student(s) changed` : "No unsaved changes"}</span>
        <Button type="button" onClick={save} loading={pending} disabled={!changed.length || (published && !reason.trim())}>
          {!pending ? <Save aria-hidden /> : null} Save marks
        </Button>
      </div>
    </div>
  );
}
