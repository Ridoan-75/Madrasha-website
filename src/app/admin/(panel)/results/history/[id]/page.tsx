import { notFound } from "next/navigation";
import { AdminPage, Panel } from "@/components/admin/page";
import { formatDateTime } from "@/lib/i18n/format";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";

export const metadata = { title: "Result history" };

type Snap = { gpa: number | null; letterGrade: string; outcome: string; totalObtained: number | null; roll: string; registrationNo: string; marks: { examSubjectId: string; obtained: number | null; isAbsent: boolean }[] };

export default async function ResultHistory(props: PageProps<"/admin/results/history/[id]">) {
  await requirePagePermission("results.manage");
  const { id } = await props.params;
  const r = await db.studentResult.findUnique({ where: { id }, include: { revisions: { orderBy: { version: "desc" } }, examinationClass: { include: { subjects: true, class: true, examination: true } } } });
  if (!r) notFound();
  const names = new Map(r.examinationClass.subjects.map((s) => [s.id, s.code || s.nameEn || s.nameBn]));
  return (
    <AdminPage title={`Revision history — roll ${r.roll}`} description={`Registration ${r.registrationNo} · current version ${r.version}`} crumbs={[{ label: "Results", href: "/admin/results" }, { label: r.examinationClass.class.nameEn || r.examinationClass.class.nameBn, href: `/admin/results/classes/${r.examinationClassId}?tab=results` }, { label: "History" }]} width="narrow">
      <ol className="space-y-3">
        {r.revisions.map((rev) => {
          const before = rev.before as unknown as Snap;
          const after = rev.after as unknown as Snap;
          const markChanges = after.marks
            .map((m) => ({ m, b: before.marks.find((x) => x.examSubjectId === m.examSubjectId) }))
            .filter(({ m, b }) => !b || b.obtained !== m.obtained || b.isAbsent !== m.isAbsent);
          return (
            <li key={rev.id}>
              <Panel title={`Version ${rev.version} · ${formatDateTime(rev.createdAt, "en", { month: "short", hour: "numeric", minute: "2-digit" })}`} description={`${rev.changedBy || "Unknown"}${rev.wasPublished ? " · results were published" : ""}`}>
                {rev.reason ? <p className="mb-2 text-sm"><span className="text-sand-500">Reason:</span> {rev.reason}</p> : null}
                <ul className="space-y-1 text-sm tabular">
                  {before.gpa !== after.gpa || before.outcome !== after.outcome ? <li>GPA / result: {before.gpa ?? "—"} {before.letterGrade} ({before.outcome}) → <strong>{after.gpa ?? "—"} {after.letterGrade} ({after.outcome})</strong></li> : null}
                  {before.roll !== after.roll ? <li>Roll: {before.roll} → <strong>{after.roll}</strong></li> : null}
                  {markChanges.map(({ m, b }) => (
                    <li key={m.examSubjectId}>{names.get(m.examSubjectId) ?? "Subject"}: {b ? (b.isAbsent ? "AB" : (b.obtained ?? "—")) : "—"} → <strong>{m.isAbsent ? "AB" : (m.obtained ?? "—")}</strong></li>
                  ))}
                  {!markChanges.length && before.gpa === after.gpa && before.roll === after.roll ? <li className="text-sand-500">No change to marks or grades (details only).</li> : null}
                </ul>
              </Panel>
            </li>
          );
        })}
      </ol>
    </AdminPage>
  );
}
