import Link from "next/link";
import { Plus, Scale } from "lucide-react";
import { CrudDialog } from "@/components/admin/crud-dialog";
import { StatusBadge } from "@/components/admin/data-table";
import { AdminPage, EmptyPanel } from "@/components/admin/page";
import { examFields } from "@/components/admin/results/exam-fields";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { formatDateOnly } from "@/lib/i18n/format";
import { saveExam } from "@/server/actions/admin/results-actions";
import { can, requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual } from "@/server/queries/admin";
import { yearOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Examinations & results" };

export default async function ResultsAdmin(props: PageProps<"/admin/results">) {
  const user = await requirePagePermission("results.manage");
  const sp = await props.searchParams;
  const years = await yearOptions();
  const current = await db.academicYear.findFirst({ where: { isCurrent: true } });
  const yearId = (typeof sp.year === "string" && sp.year) || current?.id || years[0]?.value || "";
  const exams = yearId
    ? await db.examination.findMany({
        where: { academicYearId: yearId, deletedAt: null },
        orderBy: [{ startsOn: "desc" }, { createdAt: "desc" }],
        include: { classes: { include: { class: true, gradingScheme: true, _count: { select: { results: true, imports: { where: { status: "NEEDS_REVIEW" } } } } }, orderBy: { class: { level: "asc" } } } },
      })
    : [];
  return (
    <AdminPage
      title="Examinations & results"
      description="Create examinations, enter or import marks, review, then publish. Published results become searchable by roll and registration number only."
      crumbs={[{ label: "Results" }]}
      actions={
        <>
          {can(user, "grading.manage") ? <Button asChild variant="outline"><Link href="/admin/results/grading"><Scale aria-hidden /> Grading schemes</Link></Button> : null}
          {years.length ? <CrudDialog title="New examination" fields={examFields(years)} action={saveExam} defaults={{ nameBn: "", nameEn: "", type: "ANNUAL", academicYearId: yearId, startsOn: "", endsOn: "", status: "DRAFT", descriptionBn: "", descriptionEn: "" }} trigger={<Button><Plus aria-hidden /> New examination</Button>} /> : null}
        </>
      }
    >
      {!years.length ? (
        <EmptyPanel title="Create an academic year first" action={<Button asChild><Link href="/admin/academics">Academic setup</Link></Button>} />
      ) : (
        <>
          <form method="get" className="mb-5 flex items-end gap-2">
            <label className="text-sm">Academic year<NativeSelect name="year" defaultValue={yearId}>{years.map((y) => <option key={y.value} value={y.value}>{y.label}</option>)}</NativeSelect></label>
            <Button type="submit" variant="outline">Show</Button>
          </form>
          {exams.length === 0 ? <EmptyPanel title="No examinations for this year" body="Create an examination, then add the classes that sit it." /> : null}
          <div className="space-y-4">
            {exams.map((e) => (
              <section key={e.id} className="rounded-md border border-sand-200 bg-white shadow-card">
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-200 px-4 py-3">
                  <div>
                    <Link href={`/admin/results/exams/${e.id}`} className="font-display text-lg font-semibold text-brand-900 hover:underline">{bilingual(e.nameBn, e.nameEn)}</Link>
                    <p className="text-xs text-sand-500">{[e.startsOn ? formatDateOnly(e.startsOn, "en", "short") : null, e.endsOn ? formatDateOnly(e.endsOn, "en", "short") : null].filter(Boolean).join(" – ") || "Dates not set"} · {e.status.toLowerCase()}</p>
                  </div>
                  <Button asChild size="sm" variant="outline"><Link href={`/admin/results/exams/${e.id}`}>Manage classes</Link></Button>
                </header>
                {e.classes.length ? (
                  <ul className="divide-y divide-sand-100">
                    {e.classes.map((c) => (
                      <li key={c.id}>
                        <Link href={`/admin/results/classes/${c.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-sand-25">
                          <span className="min-w-40 flex-1 font-medium text-sand-900">{c.class.nameEn || c.class.nameBn}</span>
                          <span className="text-sm text-sand-600">{c._count.results} result(s)</span>
                          {c._count.imports ? <span className="text-sm text-info-700">{c._count.imports} import(s) to review</span> : null}
                          {!c.gradingScheme ? <span className="text-sm text-warning-700">No grading scheme</span> : !c.gradingScheme.isVerified ? <span className="text-sm text-warning-700">Scheme not verified</span> : null}
                          <StatusBadge status={c.publicationStatus} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-4 py-4 text-sm text-sand-600">No classes added yet.</p>
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </AdminPage>
  );
}
