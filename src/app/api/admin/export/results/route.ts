import { connection } from "next/server";
import { audit } from "@/server/audit";
import { authorize, AuthorizationError } from "@/server/auth/guard";
import { db } from "@/server/db";
import { tableResponse } from "@/server/export/files";
import { rateLimit } from "@/server/security/rate-limit";

/** Export results of one exam-class only (never an unrestricted dump). */
export async function GET(request: Request) {
  await connection();
  try {
    const user = await authorize("results.export");
    if (!(await rateLimit("export-results", user.id, 30, 3600)).allowed) return new Response("Too many exports", { status: 429 });
    const url = new URL(request.url);
    const ecId = url.searchParams.get("ec") ?? "";
    const format = url.searchParams.get("format") === "csv" ? "csv" : "xlsx";
    const ec = await db.examinationClass.findUnique({ where: { id: ecId }, include: { class: true, examination: { include: { academicYear: true } }, subjects: { orderBy: { sortOrder: "asc" } } } });
    if (!ec) return new Response("Not found", { status: 404 });
    const results = await db.studentResult.findMany({ where: { examinationClassId: ecId }, include: { marks: true }, orderBy: [{ sectionName: "asc" }, { roll: "asc" }] });
    await audit({ actor: user, action: "result.export", entityType: "ExaminationClass", entityId: ecId, summary: `Exported ${results.length} result(s) as ${format.toUpperCase()}` });
    const headers = ["Roll", "Registration", "Name (Bangla)", "Name (English)", "Father", "Mother", "Section", ...ec.subjects.map((s) => s.code || s.nameEn || s.nameBn), "Total", "GPA", "Grade", "Result", "Merit"];
    const rows = results.map((r) => [
      r.roll, r.registrationNo, r.studentNameBn, r.studentNameEn, r.fatherName, r.motherName, r.sectionName,
      ...ec.subjects.map((s) => { const m = r.marks.find((x) => x.examSubjectId === s.id); return m?.isAbsent ? "AB" : (m?.obtained?.toNumber() ?? ""); }),
      r.totalObtained?.toNumber() ?? "", r.gpa?.toFixed(2) ?? "", r.letterGrade, r.outcome, r.meritPosition ?? "",
    ]);
    const name = `results-${ec.examination.academicYear.name}-${ec.class.code}`.replace(/[^\w-]+/g, "-");
    return tableResponse(name, headers, rows, format);
  } catch (error) {
    if (error instanceof AuthorizationError) return new Response("Forbidden", { status: error.reason === "unauthenticated" ? 401 : 403 });
    console.error("[export] results failed", error instanceof Error ? error.message : error);
    return new Response("Export failed", { status: 500 });
  }
}
