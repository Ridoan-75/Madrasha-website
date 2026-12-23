import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { AttendanceRegister } from "@/components/admin/attendance/register";
import { AdminPage, EmptyPanel, Panel } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { formatDateOnly, fromDateInputValue } from "@/lib/i18n/format";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { sectionOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Attendance" };

function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
}

export default async function AttendancePage(props: PageProps<"/admin/attendance">) {
  await requirePagePermission("attendance.manage");
  const sp = await props.searchParams;
  const date = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : today();
  const day = fromDateInputValue(date)!;
  const [allSections, year] = await Promise.all([sectionOptions(), db.academicYear.findFirst({ where: { startsOn: { lte: day }, endsOn: { gte: day } } })]);
  // Show how many active students each section has, and open one that has students by default.
  const counts = year
    ? new Map((await db.enrollment.groupBy({ by: ["sectionId"], where: { academicYearId: year.id, status: "ACTIVE", student: { deletedAt: null } }, _count: true })).map((c) => [c.sectionId, c._count]))
    : new Map<string, number>();
  const sections = allSections.map((o) => ({ ...o, count: counts.get(o.value) ?? 0 }));
  const withStudents = sections.filter((o) => o.count > 0);
  const sectionId = (typeof sp.section === "string" && sp.section) || withStudents[0]?.value || sections[0]?.value || "";
  const [enrollments, session, recent] = sectionId && year
    ? await Promise.all([
        db.enrollment.findMany({ where: { sectionId, academicYearId: year.id, status: "ACTIVE", student: { deletedAt: null } }, include: { student: true }, orderBy: { roll: "asc" } }),
        db.attendanceSession.findUnique({ where: { sectionId_date: { sectionId, date: day } }, include: { records: true } }),
        db.attendanceSession.findMany({ where: { sectionId }, orderBy: { date: "desc" }, take: 10, include: { records: { select: { status: true } } } }),
      ])
    : [[], null, []];
  const statusOf = new Map(session?.records.map((r) => [r.enrollmentId, r.status]) ?? []);
  return (
    <AdminPage title="Attendance" crumbs={[{ label: "Attendance" }]} actions={<Button asChild variant="outline"><Link href={`/admin/attendance/report?section=${sectionId}`}><BarChart3 aria-hidden /> Reports</Link></Button>}>
      {!sections.length ? (
        <EmptyPanel title="Create classes and sections first" />
      ) : (
        <div className="space-y-5">
          <form method="get" className="flex flex-col gap-2 rounded-md border border-sand-200 bg-white p-3 shadow-card sm:flex-row sm:items-end">
            <label className="flex-1 text-sm">Class & section<NativeSelect name="section" defaultValue={sectionId}>{sections.map((s) => <option key={s.value} value={s.value}>{s.label} ({s.count} {s.count === 1 ? "student" : "students"})</option>)}</NativeSelect></label>
            <label className="text-sm">Date<Input type="date" name="date" defaultValue={date} max={today()} /></label>
            <Button type="submit" variant="outline">Open register</Button>
          </form>
          {!year ? (
            <EmptyPanel title="No academic year covers this date" body="Create an academic year that includes this date first." action={<Button asChild><Link href="/admin/academics?tab=years">Academic years</Link></Button>} />
          ) : enrollments.length === 0 ? (
            <EmptyPanel
              title="No active students in this section"
              body={withStudents.length ? `Sections with students this year: ${withStudents.map((o) => o.label).join(", ")}.` : "No students are enrolled for this academic year yet. Register or import students, then take attendance."}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  {withStudents[0] ? <Button asChild><Link href={`/admin/attendance?section=${withStudents[0].value}&date=${date}`}>Open {withStudents[0].label}</Link></Button> : null}
                  <Button asChild variant="outline"><Link href="/admin/students/new">Register a student</Link></Button>
                  <Button asChild variant="outline"><Link href="/admin/students/import">Import students</Link></Button>
                </div>
              }
            />
          ) : (
            <Panel title={`Register — ${formatDateOnly(day, "en")}`} description={session ? "Attendance already recorded for this day; you can update it." : "Everyone starts as present; change only the exceptions."}>
              <AttendanceRegister key={`${sectionId}-${date}-${session?.updatedAt.getTime() ?? 0}`} sectionId={sectionId} date={date} alreadyTaken={Boolean(session)} note={session?.note ?? ""} students={enrollments.map((e) => ({ enrollmentId: e.id, roll: e.roll, name: e.student.nameEn || e.student.nameBn, status: statusOf.get(e.id) ?? null }))} />
            </Panel>
          )}
          {recent.length ? (
            <Panel title="Recent days">
              <ul className="divide-y divide-sand-100 text-sm">
                {recent.map((s) => {
                  const absent = s.records.filter((r) => r.status === "ABSENT").length;
                  return (
                    <li key={s.id}>
                      <Link href={`/admin/attendance?section=${sectionId}&date=${s.date.toISOString().slice(0, 10)}`} className="flex justify-between py-2 hover:text-brand-800">
                        <span>{formatDateOnly(s.date, "en", "short")}</span>
                        <span className="tabular">{s.records.length - absent}/{s.records.length} present</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ) : null}
        </div>
      )}
    </AdminPage>
  );
}
