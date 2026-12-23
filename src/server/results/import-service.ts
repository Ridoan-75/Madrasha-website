import "server-only";
import { extractTextItems, getDocumentProxy } from "unpdf";
import type { Prisma } from "@/generated/prisma/client";
import { candidatesFromLines, candidatesFromTable, validateCandidates, type Candidate, type ExamSubjectRef } from "@/lib/result-import";
import { ActionError } from "@/server/action";
import { db } from "@/server/db";
import { parseTabular } from "@/server/import/tabular";
import type { LoadedExamClass } from "./service";

/** Rebuild visual text lines from positioned PDF text items (rows of a result sheet). */
export async function extractPdfLines(buffer: Buffer): Promise<{ lines: string[]; pages: number; characters: number }> {
  let pdf;
  try {
    pdf = await getDocumentProxy(new Uint8Array(buffer));
  } catch {
    throw new ActionError("The PDF could not be opened. It may be damaged or password-protected.");
  }
  if (pdf.numPages > 60) throw new ActionError("PDFs longer than 60 pages are not supported. Split the file or use CSV/Excel.");
  const { items, totalPages } = await extractTextItems(pdf);
  const lines: string[] = [];
  let characters = 0;
  for (const pageItems of items) {
    const rows: { y: number; parts: { x: number; w: number; s: string }[] }[] = [];
    for (const it of pageItems) {
      const s = it.str.trim();
      if (!s) continue;
      characters += s.length;
      let row = rows.find((r) => Math.abs(r.y - it.y) < Math.max(2.5, it.height * 0.4));
      if (!row) rows.push((row = { y: it.y, parts: [] }));
      row.parts.push({ x: it.x, w: it.width, s });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) {
      r.parts.sort((a, b) => a.x - b.x);
      let text = "";
      let lastEnd = -Infinity;
      for (const p of r.parts) {
        // Large horizontal gaps are table columns.
        text += text ? (p.x - lastEnd > 12 ? " | " : " ") : "";
        text += p.s;
        lastEnd = p.x + p.w;
      }
      lines.push(text);
    }
  }
  return { lines, pages: totalPages, characters };
}

export function subjectRefs(ec: LoadedExamClass): ExamSubjectRef[] {
  return ec.subjects.map((s) => ({ id: s.id, code: s.code, nameBn: s.nameBn, nameEn: s.nameEn, fullMarks: s.fullMarks.toNumber() }));
}

export type StagedRow = { rowNumber: number; rawText: string; data: Candidate; confidence: number | null };

/** Parse an uploaded file into staged candidate rows. Nothing is saved as a result. */
export async function parseImportFile(ec: LoadedExamClass, buffer: Buffer, kind: "CSV" | "SPREADSHEET" | "PDF") {
  const subjects = subjectRefs(ec);
  if (!subjects.length) throw new ActionError("Add the examination subjects before importing marks.");
  if (kind === "PDF") {
    const { lines, pages, characters } = await extractPdfLines(buffer);
    if (characters < 40) {
      return { source: "PDF_OCR" as const, rows: [] as StagedRow[], note: `No selectable text found in ${pages} page(s). This looks like a scanned PDF — run OCR in the browser, then review every row.`, needsOcr: true };
    }
    const rows = candidatesFromLines(lines, subjects).map((r, i) => ({ rowNumber: i + 1, rawText: r.rawText, data: r.data, confidence: r.confidence }));
    const note = rows.length
      ? `Extracted ${rows.length} candidate row(s) from ${pages} page(s) of PDF text. PDF extraction is not always accurate — verify every row against the original.`
      : `Text was found in ${pages} page(s) but no rows with roll, registration and marks were recognised. Use the CSV/Excel import instead.`;
    return { source: "PDF_TEXT" as const, rows, note, needsOcr: false };
  }
  const matrix = await parseTabular(buffer, kind);
  const { map, rows } = candidatesFromTable(matrix, subjects);
  const missingSubjects = subjects.filter((s) => map.subjects[s.id] === undefined).map((s) => s.code || s.nameEn || s.nameBn);
  if (map.fields.roll === undefined || map.fields.registrationNo === undefined) {
    throw new ActionError("The file needs “roll” and “registration” columns. Download the template for this examination.");
  }
  const notes = [`Read ${rows.length} row(s).`];
  if (missingSubjects.length) notes.push(`No column found for: ${missingSubjects.join(", ")} — those marks will be reported as missing.`);
  if (map.unmatchedHeaders.length) notes.push(`Ignored columns: ${map.unmatchedHeaders.slice(0, 8).join(", ")}${map.unmatchedHeaders.length > 8 ? "…" : ""}.`);
  return { source: kind === "CSV" ? ("CSV" as const) : ("EXCEL" as const), rows: rows.map((r, i) => ({ rowNumber: i + 2, rawText: r.rawText, data: r.data, confidence: null })), note: notes.join(" "), needsOcr: false };
}

/** Validate all rows of an import against the file itself and the database, and persist statuses. */
export async function revalidateImport(tx: Prisma.TransactionClient, importId: string, ec: LoadedExamClass) {
  const imp = await tx.resultImport.findUniqueOrThrow({ where: { id: importId }, include: { rows: { orderBy: { rowNumber: "asc" } } } });
  const subjects = subjectRefs(ec);
  const [existing, enrollments] = await Promise.all([
    tx.studentResult.findMany({ where: { examinationClassId: ec.id }, select: { registrationNo: true, roll: true, sectionName: true } }),
    tx.enrollment.findMany({ where: { academicYearId: ec.examination.academicYearId, classId: ec.classId }, select: { registrationNo: true, roll: true, studentId: true, section: { select: { name: true } } } }),
  ]);
  const active = imp.rows.filter((r) => r.status !== "SKIPPED");
  const source = imp.source === "PDF_OCR" ? "OCR" : imp.source === "PDF_TEXT" ? "PDF" : "TABLE";
  const results = validateCandidates(
    active.map((r) => ({ data: r.data as unknown as Candidate, source, confidence: r.confidence })),
    subjects,
    existing,
    enrollments.map((e) => ({ registrationNo: e.registrationNo, roll: e.roll, sectionName: e.section.name, studentId: e.studentId })),
  );
  for (const [i, row] of active.entries()) {
    const v = results[i];
    await tx.resultImportRow.update({ where: { id: row.id }, data: { status: v.status, issues: v.issues as unknown as Prisma.InputJsonValue } });
  }
  const counts = { validRows: 0, warningRows: 0, errorRows: 0, duplicateRows: 0 };
  for (const v of results) {
    if (v.status === "VALID") counts.validRows++;
    else if (v.status === "WARNING") counts.warningRows++;
    else if (v.status === "ERROR") counts.errorRows++;
    else counts.duplicateRows++;
  }
  await tx.resultImport.update({ where: { id: importId }, data: { ...counts, totalRows: imp.rows.length } });
  return { results, rows: active };
}

export async function getImportForReview(importId: string) {
  return db.resultImport.findUnique({
    where: { id: importId },
    include: {
      file: true,
      rows: { orderBy: { rowNumber: "asc" } },
      examinationClass: { include: { examination: { include: { academicYear: true } }, class: true, subjects: { orderBy: { sortOrder: "asc" } } } },
    },
  });
}
