import { RoutineEditor } from "@/components/admin/academic/routine-editor";
import { AdminPage, EmptyPanel } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { sectionOptions, subjectOptions, teacherOptions, yearOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Class routines" };

export default async function RoutinesAdmin(props: PageProps<"/admin/academics/routines">) {
  await requirePagePermission("academics.manage");
  const sp = await props.searchParams;
  const [years, sections, subjects, teachers] = await Promise.all([yearOptions(), sectionOptions(), subjectOptions(), teacherOptions()]);
  const current = await db.academicYear.findFirst({ where: { isCurrent: true } });
  const yearId = (typeof sp.year === "string" && sp.year) || current?.id || years[0]?.value || "";
  const sectionId = (typeof sp.section === "string" && sp.section) || sections[0]?.value || "";
  const routine = yearId && sectionId ? await db.classRoutine.findUnique({ where: { academicYearId_sectionId: { academicYearId: yearId, sectionId } }, include: { slots: { orderBy: [{ day: "asc" }, { startTime: "asc" }] } } }) : null;
  return (
    <AdminPage title="Class routines" description="Weekly timetable for each section. Only the current academic year’s published routines appear on the website." crumbs={[{ label: "Academic setup", href: "/admin/academics" }, { label: "Routines" }]}>
      {!years.length || !sections.length ? (
        <EmptyPanel title="Set up academic years and classes first" body="Routines are created per section within an academic year." />
      ) : (
        <>
          <form method="get" className="mb-5 flex flex-col gap-2 rounded-md border border-sand-200 bg-white p-3 shadow-card sm:flex-row sm:items-end">
            <label className="flex-1 text-sm">Academic year<NativeSelect name="year" defaultValue={yearId}>{years.map((y) => <option key={y.value} value={y.value}>{y.label}</option>)}</NativeSelect></label>
            <label className="flex-1 text-sm">Class & section<NativeSelect name="section" defaultValue={sectionId}>{sections.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</NativeSelect></label>
            <Button type="submit" variant="outline">Open</Button>
          </form>
          <RoutineEditor
            key={`${yearId}-${sectionId}-${routine?.updatedAt.getTime() ?? 0}`}
            academicYearId={yearId}
            sectionId={sectionId}
            status={routine?.status ?? "DRAFT"}
            noteBn={routine?.noteBn ?? ""}
            noteEn={routine?.noteEn ?? ""}
            subjects={subjects}
            teachers={teachers}
            initial={(routine?.slots ?? []).map((s) => ({ day: s.day, startTime: s.startTime, endTime: s.endTime, subjectId: s.subjectId ?? "", teacherId: s.teacherId ?? "", labelBn: s.labelBn, labelEn: s.labelEn, room: s.room }))}
          />
        </>
      )}
    </AdminPage>
  );
}
