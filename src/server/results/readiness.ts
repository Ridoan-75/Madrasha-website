import "server-only";
import { db } from "@/server/db";
import { loadExamClass } from "./service";

/** Checks that must pass before results can be published (shown in the UI and enforced on publish). */
export async function publicationReadiness(examinationClassId: string) {
  const ec = await loadExamClass(examinationClassId);
  const [count, incomplete] = await Promise.all([
    db.studentResult.count({ where: { examinationClassId } }),
    db.studentResult.count({ where: { examinationClassId, outcome: "INCOMPLETE" } }),
  ]);
  const blockers: string[] = [];
  if (!ec.gradingScheme) blockers.push("No grading scheme selected.");
  else if (!ec.gradingScheme.isVerified) blockers.push(`Grading scheme “${ec.gradingScheme.name}” has not been verified by an authorised administrator.`);
  if (!ec.subjects.length) blockers.push("No examination subjects defined.");
  if (count === 0) blockers.push("No results have been entered.");
  const warnings: string[] = [];
  if (incomplete) warnings.push(`${incomplete} result(s) are incomplete (missing marks).`);
  const pendingImports = await db.resultImport.count({ where: { examinationClassId, status: "NEEDS_REVIEW" } });
  if (pendingImports) warnings.push(`${pendingImports} import(s) are still awaiting review.`);
  return { ec, count, blockers, warnings };
}
