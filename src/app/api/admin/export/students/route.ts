import { connection } from "next/server";
import { audit } from "@/server/audit";
import { authorize, AuthorizationError } from "@/server/auth/guard";
import { db } from "@/server/db";
import { tableResponse } from "@/server/export/files";
import { rateLimit } from "@/server/security/rate-limit";

/** Permission-gated, audited student export (no unrestricted dumps). */
export async function GET(request: Request) {
  await connection();
  try {
    const user = await authorize("students.export");
    if (!(await rateLimit("export-students", user.id, 20, 3600)).allowed) return new Response("Too many exports", { status: 429 });
    const url = new URL(request.url);
    const yearId = url.searchParams.get("year") ?? "";
    const classId = url.searchParams.get("class") ?? undefined;
    const sectionId = url.searchParams.get("section") ?? undefined;
    const format = url.searchParams.get("format") === "csv" ? "csv" : "xlsx";
    if (!yearId) return new Response("Missing year", { status: 400 });
    const rows = await db.enrollment.findMany({
      where: { academicYearId: yearId, student: { deletedAt: null }, ...(classId ? { classId } : {}), ...(sectionId ? { sectionId } : {}) },
      include: { student: { include: { guardians: { where: { isPrimary: true }, take: 1 } } }, class: true, section: true, academicYear: true },
      orderBy: [{ class: { level: "asc" } }, { section: { name: "asc" } }, { roll: "asc" }],
      take: 20_000,
    });
    await audit({ actor: user, action: "student.export", entityType: "Student", summary: `Exported ${rows.length} student record(s) as ${format.toUpperCase()}`, metadata: { yearId, classId: classId ?? null, sectionId: sectionId ?? null } });
    return tableResponse(
      "students",
      ["Student ID", "Name (Bangla)", "Name (English)", "Year", "Class code", "Class", "Section", "Roll", "Registration", "Gender", "Date of birth", "Father", "Mother", "Guardian", "Guardian phone", "Status"],
      rows.map((r) => [
        r.student.studentCode, r.student.nameBn, r.student.nameEn, r.academicYear.name, r.class.code, r.class.nameEn || r.class.nameBn, r.section.name, r.roll, r.registrationNo ?? "",
        r.student.gender ?? "", r.student.dateOfBirth?.toISOString().slice(0, 10) ?? "", r.student.fatherNameEn || r.student.fatherNameBn, r.student.motherNameEn || r.student.motherNameBn,
        r.student.guardians[0]?.name ?? "", r.student.guardians[0]?.phone || r.student.phone, r.student.status,
      ]),
      format,
    );
  } catch (error) {
    if (error instanceof AuthorizationError) return new Response("Forbidden", { status: error.reason === "unauthenticated" ? 401 : 403 });
    console.error("[export] students failed", error instanceof Error ? error.message : error);
    return new Response("Export failed", { status: 500 });
  }
}
