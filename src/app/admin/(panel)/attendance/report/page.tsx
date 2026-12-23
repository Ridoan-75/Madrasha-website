import { DataTable } from "@/components/admin/data-table";
import { AdminPage, Panel } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { fromDateInputValue } from "@/lib/i18n/format";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { sectionOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Attendance report" };

export default async function AttendanceReport(props: PageProps<"/admin/attendance/report">) {
  await requirePagePermission("attendance.manage");
  const sp = await props.searchParams;
  const sections = await sectionOptions();
  const sectionId = (typeof sp.section === "string" && sp.section) || sections[0]?.value || "";
  const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
  const monthStart = `${todayStr.slice(0, 8)}01`;
  const from = typeof sp.from === "string" && sp.from ? sp.from : monthStart;
  const to = typeof sp.to === "string" && sp.to ? sp.to : todayStr;
  const sessions = sectionId ? await db.attendanceSession.findMany({ where: { sectionId, date: { gte: fromDateInputValue(from)!, lte: fromDateInputValue(to)! } }, include: { records: { include: { enrollment: { include: { student: true } } } } } }) : [];
  const per = new Map<string, { roll: number; name: string; PRESENT: number; ABSENT: number; LATE: number; EXCUSED: number }>();
  for (const s of sessions) for (const r of s.records) {
    const key = r.enrollmentId;
    const row = per.get(key) ?? { roll: r.enrollment.roll, name: r.enrollment.student.nameEn || r.enrollment.student.nameBn, PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 };
    row[r.status]++;
    per.set(key, row);
  }
  const rows = [...per.entries()].map(([id, r]) => ({ id, ...r, total: r.PRESENT + r.ABSENT + r.LATE + r.EXCUSED })).sort((a, b) => a.roll - b.roll);
  return (
    <AdminPage title="Attendance report" crumbs={[{ label: "Attendance", href: "/admin/attendance" }, { label: "Report" }]}>
      <form method="get" className="mb-5 flex flex-col gap-2 rounded-md border border-sand-200 bg-white p-3 shadow-card sm:flex-row sm:items-end">
        <label className="flex-1 text-sm">Class & section<NativeSelect name="section" defaultValue={sectionId}>{sections.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</NativeSelect></label>
        <label className="text-sm">From<Input type="date" name="from" defaultValue={from} /></label>
        <label className="text-sm">To<Input type="date" name="to" defaultValue={to} /></label>
        <Button type="submit" variant="outline">Show</Button>
      </form>
      <Panel title={`${sessions.length} school day(s) recorded`}>
        <DataTable
          caption="Attendance summary"
          rows={rows}
          rowKey={(r) => r.id}
          empty="No attendance recorded in this period."
          columns={[
            { key: "name", header: "Student", mobile: "primary", cell: (r) => <span><span className="me-2 text-sand-500 tabular">{r.roll}</span>{r.name}</span> },
            { key: "p", header: "Present", align: "end", cell: (r) => r.PRESENT },
            { key: "l", header: "Late", align: "end", cell: (r) => r.LATE },
            { key: "e", header: "Excused", align: "end", cell: (r) => r.EXCUSED },
            { key: "a", header: "Absent", align: "end", cell: (r) => <span className={r.ABSENT ? "font-semibold text-danger-700" : undefined}>{r.ABSENT}</span> },
            { key: "rate", header: "Attendance", align: "end", cell: (r) => { const pct = r.total ? Math.round(((r.PRESENT + r.LATE) / r.total) * 100) : 0; return <span className={pct < 75 ? "font-semibold text-danger-700" : "font-semibold text-success-700"}>{pct}%</span>; } },
          ]}
        />
      </Panel>
    </AdminPage>
  );
}
