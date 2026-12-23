import Link from "next/link";
import { Download, Plus, Upload } from "lucide-react";
import { AdminPagination, DataTable, FilterBar, RowLink, StatusBadge } from "@/components/admin/data-table";
import { AdminPage, EmptyPanel } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import type { Prisma } from "@/generated/prisma/client";
import { normalizeIdentifier } from "@/lib/utils";
import { can, requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, pageParams } from "@/server/queries/admin";
import { classOptions, sectionOptions, yearOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Students" };

export default async function StudentsAdmin(props: PageProps<"/admin/students">) {
  const user = await requirePagePermission(["students.view", "students.manage"]);
  const { get, page, skip, take } = pageParams(await props.searchParams);
  const [years, classes, sections] = await Promise.all([yearOptions(), classOptions(), sectionOptions()]);
  const current = await db.academicYear.findFirst({ where: { isCurrent: true } });
  const yearId = get("year") || current?.id || years[0]?.value || "";
  const q = get("q");
  const classId = get("class");
  const sectionId = get("section");
  const status = get("status");
  if (!years.length) {
    return (
      <AdminPage title="Students" crumbs={[{ label: "Students" }]}>
        <EmptyPanel title="Create an academic year first" body="Students are enrolled into a class and section for each academic year." action={<Button asChild><Link href="/admin/academics?tab=years">Academic setup</Link></Button>} />
      </AdminPage>
    );
  }
  const ident = normalizeIdentifier(q);
  const where: Prisma.EnrollmentWhereInput = {
    academicYearId: yearId,
    student: {
      deletedAt: null,
      ...(status ? { status: status as "ACTIVE" | "INACTIVE" | "GRADUATED" | "TRANSFERRED" | "DROPPED" } : {}),
      ...(q && !/^\d+$/.test(ident) ? { OR: [{ nameBn: { contains: q, mode: "insensitive" } }, { nameEn: { contains: q, mode: "insensitive" } }, { studentCode: { contains: q, mode: "insensitive" } }] } : {}),
    },
    ...(q && /^\d+$/.test(ident) ? { OR: [{ roll: Number(ident) }, { registrationNo: ident }, { student: { studentCode: { contains: ident } } }] } : {}),
    ...(classId ? { classId } : {}),
    ...(sectionId ? { sectionId } : {}),
  };
  const [total, rows] = await Promise.all([
    db.enrollment.count({ where }),
    db.enrollment.findMany({ where, orderBy: [{ class: { level: "asc" } }, { section: { name: "asc" } }, { roll: "asc" }], skip, take, include: { student: { include: { guardians: { where: { isPrimary: true }, take: 1 } } }, class: true, section: true } }),
  ]);
  const manage = can(user, "students.manage");
  const exportQs = new URLSearchParams({ year: yearId, ...(classId ? { class: classId } : {}), ...(sectionId ? { section: sectionId } : {}) }).toString();
  return (
    <AdminPage
      title="Students"
      description="Student records with their class, section and roll for the selected academic year."
      crumbs={[{ label: "Students" }]}
      actions={
        <>
          {can(user, "students.export") ? (
            <>
              <Button asChild variant="outline"><a href={`/api/admin/export/students?${exportQs}&format=xlsx`}><Download aria-hidden /> Excel</a></Button>
              <Button asChild variant="outline"><a href={`/api/admin/export/students?${exportQs}&format=csv`}><Download aria-hidden /> CSV</a></Button>
            </>
          ) : null}
          {manage ? <Button asChild variant="outline"><Link href="/admin/students/import"><Upload aria-hidden /> Import</Link></Button> : null}
          {manage ? <Button asChild><Link href="/admin/students/new"><Plus aria-hidden /> New student</Link></Button> : null}
        </>
      }
    >
      <FilterBar
        action="/admin/students"
        q={q}
        placeholder="Name, student ID, roll or registration…"
        filters={[
          { name: "year", label: "Year", value: yearId, options: years },
          { name: "class", label: "Class", value: classId, options: classes },
          { name: "section", label: "Section", value: sectionId, options: sections.filter((s) => !classId || s.classId === classId) },
          { name: "status", label: "Status", value: status, options: [{ value: "ACTIVE", label: "Active" }, { value: "INACTIVE", label: "Inactive" }, { value: "GRADUATED", label: "Graduated" }, { value: "TRANSFERRED", label: "Transferred" }, { value: "DROPPED", label: "Dropped" }] },
        ]}
      />
      <DataTable
        caption="Students"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No students match these filters."
        columns={[
          { key: "name", header: "Student", mobile: "primary", cell: (r) => <RowLink href={`/admin/students/${r.studentId}`} sub={r.student.studentCode}>{bilingual(r.student.nameBn, r.student.nameEn)}</RowLink> },
          { key: "class", header: "Class · Section", cell: (r) => `${r.class.nameEn || r.class.nameBn} · ${r.section.name}` },
          { key: "roll", header: "Roll", cell: (r) => <span className="tabular">{r.roll}</span> },
          { key: "reg", header: "Registration", cell: (r) => <span className="tabular">{r.registrationNo ?? "—"}</span> },
          { key: "guardian", header: "Guardian phone", mobile: "hide", cell: (r) => r.student.guardians[0]?.phone || r.student.phone || "—" },
          { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.student.status} /> },
        ]}
      />
      <AdminPagination basePath="/admin/students" page={page} pageCount={Math.ceil(total / take)} total={total} params={{ q, year: yearId, class: classId, section: sectionId, status }} />
    </AdminPage>
  );
}
