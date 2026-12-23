"use server";

import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { fromDateInputValue } from "@/lib/i18n/format";
import { candidatesFromLines, type Candidate } from "@/lib/result-import";
import { normalizeIdentifier } from "@/lib/utils";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { audit } from "@/server/audit";
import { invalidate, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { parseImportFile, revalidateImport, subjectRefs } from "@/server/results/import-service";
import { publicationReadiness } from "@/server/results/readiness";
import { loadExamClass, recalculateMerit, saveResult } from "@/server/results/service";
import { readMedia } from "@/server/storage/media";
import {
  examClassSchema,
  examSchema,
  examSubjectSchema,
  gradingSchemeSchema,
  importCommitSchema,
  importCreateSchema,
  importOcrSchema,
  importRowFlagSchema,
  importRowSchema,
  marksBatchSchema,
  publicationSchema,
  resultEntrySchema,
} from "@/validation/admin/results";

const M = "results.manage" as const;

function assertEditable(ec: { publicationStatus: string }, reason: string) {
  if (ec.publicationStatus === "PUBLISHED" && !reason.trim()) {
    throw new ActionError("These results are published. Enter a reason for the change — it is kept in the revision history.", { reason: "Required" });
  }
}

// ───────────────────────── Examinations ─────────────────────────

export const saveExam = adminAction({
  permission: M,
  schema: examSchema,
  handler: async ({ id, startsOn, endsOn, ...rest }, { user }) => {
    const data = { ...rest, startsOn: startsOn ? fromDateInputValue(startsOn) : null, endsOn: endsOn ? fromDateInputValue(endsOn) : null };
    const exam = id ? await db.examination.update({ where: { id }, data }) : await db.examination.create({ data: { ...data, createdById: user.id } });
    await audit({ actor: user, action: id ? "exam.update" : "exam.create", entityType: "Examination", entityId: exam.id, summary: `Saved examination ${exam.nameEn || exam.nameBn}` });
    invalidate(TAGS.results, TAGS.academics);
    return { id: exam.id };
  },
});

export const deleteExam = adminAction({
  permission: M,
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const exam = await db.examination.findUnique({ where: { id }, include: { classes: { select: { publicationStatus: true } } } });
    if (!exam) throw new ActionError("Examination not found.");
    if (exam.classes.some((c) => c.publicationStatus === "PUBLISHED")) throw new ActionError("Unpublish all results of this examination before deleting it.");
    await db.examination.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit({ actor: user, action: "exam.delete", entityType: "Examination", entityId: id, summary: `Deleted examination ${exam.nameEn || exam.nameBn}` });
    invalidate(TAGS.results, TAGS.academics);
  },
});

export const saveExamClass = adminAction({
  permission: M,
  schema: examClassSchema,
  handler: async ({ id, copySubjects, ...data }, { user }) => {
    const exam = await db.examination.findFirst({ where: { id: data.examinationId, deletedAt: null } });
    if (!exam) throw new ActionError("Examination not found.");
    const ec = await db.$transaction(async (tx) => {
      const saved = id
        ? await tx.examinationClass.update({ where: { id }, data: { gradingSchemeId: data.gradingSchemeId, showMeritPosition: data.showMeritPosition, showParentNames: data.showParentNames, resultNoteBn: data.resultNoteBn, resultNoteEn: data.resultNoteEn } })
        : await tx.examinationClass.create({ data });
      if (!id && copySubjects) {
        const assigned = await tx.classSubject.findMany({ where: { classId: data.classId, academicYearId: exam.academicYearId }, include: { subject: true }, orderBy: { sortOrder: "asc" } });
        if (assigned.length) {
          await tx.examinationSubject.createMany({
            data: assigned.map((a, i) => ({ examinationClassId: saved.id, subjectId: a.subjectId, nameBn: a.subject.nameBn, nameEn: a.subject.nameEn, code: a.subject.code, fullMarks: 100, passMarks: 33, isOptional: a.isOptional, sortOrder: i })),
          });
        }
      }
      return saved;
    });
    await audit({ actor: user, action: id ? "exam-class.update" : "exam-class.create", entityType: "ExaminationClass", entityId: ec.id, summary: id ? "Updated examination class settings" : "Added a class to the examination" });
    invalidate(TAGS.results);
    return { id: ec.id };
  },
});

export const deleteExamClass = adminAction({
  permission: M,
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const ec = await db.examinationClass.findUnique({ where: { id }, include: { _count: { select: { results: true } } } });
    if (!ec) throw new ActionError("Not found.");
    if (ec._count.results) throw new ActionError("Delete the results of this class first.");
    await db.examinationClass.delete({ where: { id } });
    await audit({ actor: user, action: "exam-class.delete", entityType: "ExaminationClass", entityId: id, summary: "Removed a class from an examination" });
    invalidate(TAGS.results);
  },
});

// ───────────────────────── Exam subjects ─────────────────────────

export const saveExamSubject = adminAction({
  permission: M,
  schema: examSubjectSchema,
  handler: async ({ id, examDate, ...rest }, { user }) => {
    const ec = await loadExamClass(rest.examinationClassId);
    if (ec.publicationStatus === "PUBLISHED") throw new ActionError("Unpublish the results before changing subjects.");
    let data = { ...rest, examDate: examDate ? fromDateInputValue(examDate) : null };
    if (rest.subjectId && (!rest.nameBn || !rest.nameEn || !rest.code)) {
      const s = await db.subject.findUnique({ where: { id: rest.subjectId } });
      if (s) data = { ...data, nameBn: data.nameBn || s.nameBn, nameEn: data.nameEn || s.nameEn, code: data.code || s.code };
    }
    const row = id ? await db.examinationSubject.update({ where: { id }, data }) : await db.examinationSubject.create({ data });
    await audit({ actor: user, action: "exam-subject.save", entityType: "ExaminationClass", entityId: ec.id, summary: `Saved exam subject ${row.nameEn || row.nameBn} (${row.fullMarks}/${row.passMarks})` });
    invalidate(TAGS.results, TAGS.academics);
  },
});

export const deleteExamSubject = adminAction({
  permission: M,
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const s = await db.examinationSubject.findUnique({ where: { id }, include: { _count: { select: { marks: true } }, examinationClass: true } });
    if (!s) throw new ActionError("Subject not found.");
    if (s.examinationClass.publicationStatus === "PUBLISHED") throw new ActionError("Unpublish the results before changing subjects.");
    if (s._count.marks) throw new ActionError("Marks have been entered for this subject. Delete those results first.");
    await db.examinationSubject.delete({ where: { id } });
    await audit({ actor: user, action: "exam-subject.delete", entityType: "ExaminationClass", entityId: s.examinationClassId, summary: `Removed exam subject ${s.nameEn || s.nameBn}` });
    invalidate(TAGS.results, TAGS.academics);
  },
});

// ───────────────────────── Marks entry ─────────────────────────

export const saveResultEntry = adminAction({
  permission: M,
  schema: resultEntrySchema,
  handler: async (input, { user }) => {
    const ec = await loadExamClass(input.examinationClassId);
    assertEditable(ec, input.reason);
    const { result, created } = await db.$transaction((tx) =>
      saveResult(tx, ec, { ...input, marks: input.marks }, { actor: user, source: "MANUAL", reason: input.reason, existingId: input.resultId }),
    );
    await audit({
      actor: user,
      action: created ? "result.create" : "result.update",
      entityType: "StudentResult",
      entityId: result.id,
      summary: `${created ? "Entered" : "Corrected"} result for roll ${result.roll}${ec.publicationStatus === "PUBLISHED" ? " (published)" : ""}`,
      metadata: input.reason ? { reason: input.reason } : undefined,
    });
    if (ec.publicationStatus === "PUBLISHED") invalidate(TAGS.results);
    return { id: result.id };
  },
});

/** Save a grid of marks. Rows with no marks at all are ignored. */
export const saveMarksBatch = adminAction({
  permission: M,
  schema: marksBatchSchema,
  handler: async ({ examinationClassId, entries, reason }, { user }) => {
    const ec = await loadExamClass(examinationClassId);
    assertEditable(ec, reason);
    const touched = entries.filter((e) => Object.values(e.marks).some((m) => m.isAbsent || m.obtained !== null));
    const missingReg = touched.filter((e) => !normalizeIdentifier(e.registrationNo));
    if (missingReg.length) throw new ActionError(`${missingReg.length} student(s) have no registration number. Add it to their enrollment first.`);
    let created = 0;
    let updated = 0;
    await db.$transaction(
      async (tx) => {
        for (const e of touched) {
          const r = await saveResult(tx, ec, { ...e, remarks: "" }, { actor: user, source: "MANUAL", reason });
          if (r.created) created++;
          else updated++;
        }
      },
      { timeout: 120_000 },
    );
    await audit({ actor: user, action: "result.batch", entityType: "ExaminationClass", entityId: ec.id, summary: `Marks entry: ${created} new, ${updated} updated result(s)`, metadata: reason ? { reason } : undefined });
    if (ec.publicationStatus === "PUBLISHED") invalidate(TAGS.results);
    return { created, updated };
  },
});

export const deleteResult = adminAction({
  permission: M,
  schema: z.object({ id: z.string().min(1), reason: z.string().max(300).default("") }),
  handler: async ({ id, reason }, { user }) => {
    const r = await db.studentResult.findUnique({ where: { id }, include: { examinationClass: true } });
    if (!r) throw new ActionError("Result not found.");
    assertEditable(r.examinationClass, reason);
    await db.studentResult.delete({ where: { id } });
    await audit({ actor: user, action: "result.delete", entityType: "ExaminationClass", entityId: r.examinationClassId, summary: `Deleted result for roll ${r.roll} / reg ${r.registrationNo}`, metadata: { reason } });
    if (r.examinationClass.publicationStatus === "PUBLISHED") invalidate(TAGS.results);
  },
});

/** Recompute every result (e.g. after changing the grading scheme or full marks). */
export const recalculateResults = adminAction({
  permission: M,
  schema: z.object({ examinationClassId: z.string().min(1), reason: z.string().max(300).default("") }),
  handler: async ({ examinationClassId, reason }, { user }) => {
    const ec = await loadExamClass(examinationClassId);
    assertEditable(ec, reason);
    const results = await db.studentResult.findMany({ where: { examinationClassId }, include: { marks: true } });
    await db.$transaction(
      async (tx) => {
        for (const r of results) {
          const marks = Object.fromEntries(r.marks.map((m) => [m.examSubjectId, { obtained: m.obtained?.toNumber() ?? null, isAbsent: m.isAbsent }]));
          await saveResult(tx, ec, { ...r, marks }, { actor: user, source: r.source, reason: reason || "Recalculated", existingId: r.id });
        }
        if (ec.showMeritPosition) await recalculateMerit(tx, examinationClassId);
      },
      { timeout: 180_000 },
    );
    await audit({ actor: user, action: "result.recalculate", entityType: "ExaminationClass", entityId: ec.id, summary: `Recalculated ${results.length} result(s)` });
    if (ec.publicationStatus === "PUBLISHED") invalidate(TAGS.results);
    return { count: results.length };
  },
});

export const calculateMerit = adminAction({
  permission: M,
  schema: z.object({ examinationClassId: z.string().min(1) }),
  handler: async ({ examinationClassId }, { user }) => {
    await db.$transaction((tx) => recalculateMerit(tx, examinationClassId));
    await audit({ actor: user, action: "result.merit", entityType: "ExaminationClass", entityId: examinationClassId, summary: "Calculated merit positions" });
    invalidate(TAGS.results);
  },
});

// ───────────────────────── Publication ─────────────────────────

export const changePublication = adminAction({
  permission: ["results.manage", "results.publish"],
  schema: publicationSchema,
  handler: async ({ examinationClassId, action, reason }, { user }) => {
    const { ec, blockers } = await publicationReadiness(examinationClassId);
    const needsPublish = action === "publish" || action === "unpublish" || action === "withhold";
    if (needsPublish && !user.permissions.includes("results.publish")) throw new ActionError("Only staff with publication rights can publish, withhold or unpublish results.");
    if (action === "publish" && blockers.length) throw new ActionError(`Cannot publish yet: ${blockers.join(" ")}`);
    if ((action === "unpublish" || action === "withhold") && !reason.trim()) throw new ActionError("Enter a reason.", { reason: "Required" });
    const status = { review: "IN_REVIEW", publish: "PUBLISHED", unpublish: "DRAFT", withhold: "WITHHELD", draft: "DRAFT" }[action] as "IN_REVIEW" | "PUBLISHED" | "DRAFT" | "WITHHELD";
    await db.examinationClass.update({
      where: { id: examinationClassId },
      data: {
        publicationStatus: status,
        ...(action === "publish" ? { publishedAt: new Date(), publishedById: user.id, withheldReason: "" } : {}),
        ...(action === "withhold" ? { withheldReason: reason } : {}),
      },
    });
    await audit({
      actor: user,
      action: `result.publication.${action}`,
      entityType: "ExaminationClass",
      entityId: examinationClassId,
      summary: `Results for ${ec.class.nameEn || ec.class.nameBn} — ${ec.examination.nameEn || ec.examination.nameBn}: ${status.toLowerCase().replace("_", " ")}`,
      metadata: reason ? { reason } : undefined,
    });
    invalidate(TAGS.results);
  },
});

// ───────────────────────── Grading schemes ─────────────────────────

export const saveGradingScheme = adminAction({
  permission: "grading.manage",
  schema: gradingSchemeSchema,
  handler: async ({ id, bands, ...rest }, { user }) => {
    if (id) {
      const inUse = await db.examinationClass.count({ where: { gradingSchemeId: id, publicationStatus: "PUBLISHED" } });
      if (inUse) throw new ActionError("This scheme is used by published results. Create a new scheme instead of changing it.");
    }
    const scheme = await db.$transaction(async (tx) => {
      // Any change to the rules requires the scheme to be verified again.
      const data = { ...rest, isVerified: false, verifiedAt: null, verifiedById: null };
      const s = id ? await tx.gradingScheme.update({ where: { id }, data }) : await tx.gradingScheme.create({ data });
      await tx.gradeBand.deleteMany({ where: { schemeId: s.id } });
      await tx.gradeBand.createMany({ data: bands.map((b, i) => ({ ...b, schemeId: s.id, sortOrder: i })) });
      return s;
    });
    await audit({ actor: user, action: id ? "grading.update" : "grading.create", entityType: "GradingScheme", entityId: scheme.id, summary: `Saved grading scheme “${scheme.name}” (requires verification)` });
    return { id: scheme.id };
  },
});

export const verifyGradingScheme = adminAction({
  permission: "grading.manage",
  schema: z.object({ id: z.string().min(1), verified: z.boolean() }),
  handler: async ({ id, verified }, { user }) => {
    const s = await db.gradingScheme.update({ where: { id }, data: { isVerified: verified, verifiedAt: verified ? new Date() : null, verifiedById: verified ? user.id : null } });
    await audit({ actor: user, action: verified ? "grading.verify" : "grading.unverify", entityType: "GradingScheme", entityId: id, summary: `${verified ? "Verified" : "Withdrew verification of"} grading scheme “${s.name}”` });
  },
});

export const deleteGradingScheme = adminAction({
  permission: "grading.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const used = await db.examinationClass.count({ where: { gradingSchemeId: id } });
    if (used) throw new ActionError("This scheme is used by examinations and cannot be deleted.");
    const s = await db.gradingScheme.delete({ where: { id } });
    await audit({ actor: user, action: "grading.delete", entityType: "GradingScheme", entityId: id, summary: `Deleted grading scheme “${s.name}”` });
  },
});

// ───────────────────────── Imports ─────────────────────────

export const createResultImport = adminAction({
  permission: M,
  schema: importCreateSchema,
  handler: async ({ examinationClassId, fileId }, { user }) => {
    const ec = await loadExamClass(examinationClassId);
    const file = await db.mediaAsset.findUnique({ where: { id: fileId } });
    if (!file || !["CSV", "SPREADSHEET", "PDF"].includes(file.kind)) throw new ActionError("Upload a CSV, Excel or PDF file.");
    const previous = await db.resultImport.findFirst({ where: { examinationClassId, file: { checksum: file.checksum }, status: "COMMITTED" } });
    const parsed = await parseImportFile(ec, await readMedia(file), file.kind as "CSV" | "SPREADSHEET" | "PDF");
    const note = [previous ? `This exact file was already imported on ${previous.committedAt?.toISOString().slice(0, 10)} — rows already saved will show as duplicates.` : "", parsed.note].filter(Boolean).join(" ");
    const imp = await db.$transaction(async (tx) => {
      const created = await tx.resultImport.create({
        data: {
          examinationClassId,
          source: parsed.source,
          fileId,
          originalFileName: file.originalName,
          extractionNote: note,
          createdById: user.id,
          rows: { create: parsed.rows.map((r) => ({ rowNumber: r.rowNumber, rawText: r.rawText.slice(0, 2000), data: r.data as unknown as Prisma.InputJsonValue, issues: [], status: "VALID", confidence: r.confidence })) },
        },
      });
      if (parsed.rows.length) await revalidateImport(tx, created.id, ec);
      return created;
    }, { timeout: 120_000 });
    await audit({ actor: user, action: "result.import.create", entityType: "ResultImport", entityId: imp.id, summary: `Staged ${parsed.rows.length} row(s) from ${file.originalName} (${parsed.source})` });
    return { id: imp.id, needsOcr: parsed.needsOcr };
  },
});

/** Text produced by in-browser OCR of a scanned PDF. Parsed with the same heuristics, flagged as OCR. */
export const submitOcrText = adminAction({
  permission: M,
  schema: importOcrSchema,
  handler: async ({ importId, pages }, { user }) => {
    const imp = await db.resultImport.findUnique({ where: { id: importId } });
    if (!imp || imp.status !== "NEEDS_REVIEW") throw new ActionError("This import can no longer be changed.");
    const ec = await loadExamClass(imp.examinationClassId);
    const lines = pages.flatMap((p) => p.split(/\r?\n/));
    const rows = candidatesFromLines(lines, subjectRefs(ec));
    await db.$transaction(async (tx) => {
      await tx.resultImportRow.deleteMany({ where: { importId } });
      await tx.resultImport.update({ where: { id: importId }, data: { source: "PDF_OCR", extractionNote: `OCR recognised ${rows.length} candidate row(s) from ${pages.length} page(s). OCR makes mistakes — verify every roll, registration number and mark.` } });
      if (rows.length) {
        await tx.resultImportRow.createMany({ data: rows.map((r, i) => ({ importId, rowNumber: i + 1, rawText: r.rawText.slice(0, 2000), data: r.data as unknown as Prisma.InputJsonValue, issues: [], status: "VALID", confidence: r.confidence })) });
        await revalidateImport(tx, importId, ec);
      }
    }, { timeout: 120_000 });
    await audit({ actor: user, action: "result.import.ocr", entityType: "ResultImport", entityId: importId, summary: `OCR produced ${rows.length} row(s)` });
    return { rows: rows.length };
  },
});

export const updateImportRow = adminAction({
  permission: M,
  schema: importRowSchema,
  handler: async ({ rowId, data }) => {
    const row = await db.resultImportRow.findUnique({ where: { id: rowId }, include: { import: true } });
    if (!row || row.import.status !== "NEEDS_REVIEW") throw new ActionError("This import can no longer be changed.");
    const ec = await loadExamClass(row.import.examinationClassId);
    const clean: Candidate = { ...data, roll: normalizeIdentifier(data.roll), registrationNo: normalizeIdentifier(data.registrationNo) };
    await db.$transaction(async (tx) => {
      await tx.resultImportRow.update({ where: { id: rowId }, data: { data: clean as unknown as Prisma.InputJsonValue, isEdited: true, ...(row.status === "SKIPPED" ? { status: "VALID" } : {}) } });
      await revalidateImport(tx, row.importId, ec);
    });
  },
});

export const flagImportRow = adminAction({
  permission: M,
  schema: importRowFlagSchema,
  handler: async ({ rowId, skip, overwrite }) => {
    const row = await db.resultImportRow.findUnique({ where: { id: rowId }, include: { import: true } });
    if (!row || row.import.status !== "NEEDS_REVIEW") throw new ActionError("This import can no longer be changed.");
    const ec = await loadExamClass(row.import.examinationClassId);
    await db.$transaction(async (tx) => {
      await tx.resultImportRow.update({ where: { id: rowId }, data: { ...(skip !== undefined ? { status: skip ? "SKIPPED" : "VALID" } : {}), ...(overwrite !== undefined ? { overwrite } : {}) } });
      await revalidateImport(tx, row.importId, ec);
    });
  },
});

/**
 * Commit reviewed rows after explicit confirmation. Rows are re-validated on
 * the server; errors and skipped rows are never saved; duplicates are only
 * updated when the reviewer chose "overwrite". Results are NOT published.
 */
export const commitResultImport = adminAction({
  permission: M,
  schema: importCommitSchema,
  handler: async ({ importId }, { user }) => {
    const imp = await db.resultImport.findUnique({ where: { id: importId } });
    if (!imp || imp.status !== "NEEDS_REVIEW") throw new ActionError("This import has already been processed.");
    const ec = await loadExamClass(imp.examinationClassId);
    if (ec.publicationStatus === "PUBLISHED") throw new ActionError("Unpublish these results before importing changes, or correct individual results with a reason.");
    let saved = 0;
    let skipped = 0;
    await db.$transaction(
      async (tx) => {
        const { results, rows } = await revalidateImport(tx, importId, ec);
        for (const [i, row] of rows.entries()) {
          const v = results[i];
          const commit = v.status === "VALID" || v.status === "WARNING" || (v.status === "DUPLICATE" && row.overwrite);
          if (!commit) {
            skipped++;
            continue;
          }
          const data = row.data as unknown as Candidate;
          await saveResult(tx, ec, { ...data, studentId: v.studentId, marks: data.marks }, { actor: user, source: imp.source, importId, reason: v.status === "DUPLICATE" ? `Overwritten by import ${imp.originalFileName}` : undefined });
          saved++;
        }
        skipped += await tx.resultImportRow.count({ where: { importId, status: "SKIPPED" } });
        await tx.resultImport.update({ where: { id: importId }, data: { status: "COMMITTED", committedById: user.id, committedAt: new Date(), committedRows: saved } });
      },
      { timeout: 180_000 },
    );
    await audit({ actor: user, action: "result.import.commit", entityType: "ResultImport", entityId: importId, summary: `Imported ${saved} result(s), skipped ${skipped} from ${imp.originalFileName} (${imp.source}); not published` });
    return { saved, skipped, examinationClassId: ec.id };
  },
});

export const cancelResultImport = adminAction({
  permission: M,
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const imp = await db.resultImport.update({ where: { id }, data: { status: "CANCELLED" } });
    await audit({ actor: user, action: "result.import.cancel", entityType: "ResultImport", entityId: id, summary: `Cancelled import of ${imp.originalFileName}` });
    return { examinationClassId: imp.examinationClassId };
  },
});

// ───────────────────────── Result documents ─────────────────────────

export const saveResultDocument = adminAction({
  permission: M,
  schema: z.object({ examinationClassId: z.string().min(1), fileId: z.string().min(1, "Upload a PDF"), titleBn: z.string().max(200), titleEn: z.string().max(200) }),
  handler: async (data, { user }) => {
    const doc = await db.resultDocument.create({ data: { ...data, uploadedById: user.id } });
    await audit({ actor: user, action: "result.document.upload", entityType: "ExaminationClass", entityId: data.examinationClassId, summary: "Uploaded a private result document" });
    return { id: doc.id };
  },
});

export const deleteResultDocument = adminAction({
  permission: M,
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const d = await db.resultDocument.delete({ where: { id } });
    await audit({ actor: user, action: "result.document.delete", entityType: "ExaminationClass", entityId: d.examinationClassId, summary: "Removed a result document" });
  },
});
