import { connection } from "next/server";
import { authorize, AuthorizationError } from "@/server/auth/guard";
import { db } from "@/server/db";
import { tableResponse } from "@/server/export/files";

/** Import template with one column per examination subject, pre-filled with enrolled students. */
export async function GET(request: Request) {
  await connection();
  try {
    await authorize("results.manage");
    const ecId = new URL(request.url).searchParams.get("ec") ?? "";
    const ec = await db.examinationClass.findUnique({ where: { id: ecId }, include: { examination: true, class: true, subjects: { orderBy: { sortOrder: "asc" } } } });
    if (!ec) return new Response("Not found", { status: 404 });
    const enrollments = await db.enrollment.findMany({ where: { academicYearId: ec.examination.academicYearId, classId: ec.classId, status: { not: "LEFT" }, student: { deletedAt: null } }, include: { student: true, section: true }, orderBy: [{ section: { name: "asc" } }, { roll: "asc" }] });
    const headers = ["roll", "registration", "name_bn", "name_en", "father_name", "mother_name", "section", ...ec.subjects.map((s) => s.code || s.nameEn || s.nameBn)];
    const rows = enrollments.map((e) => [e.roll, e.registrationNo ?? "", e.student.nameBn, e.student.nameEn, e.student.fatherNameBn || e.student.fatherNameEn, e.student.motherNameBn || e.student.motherNameEn, e.section.name, ...ec.subjects.map(() => "")]);
    return tableResponse(`result-template-${ec.class.code}`, headers, rows, "xlsx");
  } catch (error) {
    if (error instanceof AuthorizationError) return new Response("Forbidden", { status: 403 });
    return new Response("Error", { status: 500 });
  }
}
