import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { computeResult, type GradingRules } from "@/lib/grading";
import { normalizeIdentifier } from "@/lib/utils";
import { ActionError } from "@/server/action";
import { db } from "@/server/db";

type Tx = Prisma.TransactionClient;

export type ResultInput = {
  roll: string;
  registrationNo: string;
  studentNameBn: string;
  studentNameEn: string;
  fatherName: string;
  motherName: string;
  sectionName: string;
  remarks: string;
  studentId?: string | null;
  marks: Record<string, { obtained: number | null; isAbsent: boolean }>;
};

export async function loadExamClass(id: string, client: Tx | typeof db = db) {
  const ec = await client.examinationClass.findUnique({
    where: { id },
    include: {
      examination: { include: { academicYear: true } },
      class: true,
      gradingScheme: { include: { bands: { orderBy: { sortOrder: "asc" } } } },
      subjects: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!ec || ec.examination.deletedAt) throw new ActionError("Examination class not found.");
  return ec;
}

export type LoadedExamClass = Awaited<ReturnType<typeof loadExamClass>>;

export function rulesOf(ec: LoadedExamClass): GradingRules {
  const s = ec.gradingScheme;
  if (!s) throw new ActionError("Choose a grading scheme for this examination class before entering results.");
  return {
    calculatesGpa: s.calculatesGpa,
    maxGpa: s.maxGpa?.toNumber() ?? null,
    optionalSubjectThreshold: s.optionalSubjectThreshold?.toNumber() ?? null,
    failIfAnySubjectFails: s.failIfAnySubjectFails,
    overallGradeBasis: s.overallGradeBasis,
    bands: s.bands.map((b) => ({ label: b.label, minPercent: b.minPercent.toNumber(), point: b.point?.toNumber() ?? null, isFail: b.isFail })),
  };
}

const resultInclude = { marks: true } as const;
type ResultWithMarks = Prisma.StudentResultGetPayload<{ include: typeof resultInclude }>;

/** JSON snapshot used for revision history. */
export function snapshot(r: ResultWithMarks): Prisma.InputJsonValue {
  return {
    roll: r.roll,
    registrationNo: r.registrationNo,
    studentNameBn: r.studentNameBn,
    studentNameEn: r.studentNameEn,
    fatherName: r.fatherName,
    motherName: r.motherName,
    sectionName: r.sectionName,
    totalObtained: r.totalObtained?.toNumber() ?? null,
    gpa: r.gpa?.toNumber() ?? null,
    letterGrade: r.letterGrade,
    outcome: r.outcome,
    remarks: r.remarks,
    marks: r.marks.map((m) => ({ examSubjectId: m.examSubjectId, obtained: m.obtained?.toNumber() ?? null, isAbsent: m.isAbsent, grade: m.letterGrade })),
  };
}

/**
 * Compute grades and save one result (create or update). Updating an existing
 * result writes an immutable revision; updates to published results require a reason.
 */
export async function saveResult(
  tx: Tx,
  ec: LoadedExamClass,
  input: ResultInput,
  opts: { actor: { id: string; name: string }; source: "MANUAL" | "CSV" | "EXCEL" | "PDF_TEXT" | "PDF_OCR"; importId?: string; reason?: string; existingId?: string },
) {
  const rules = rulesOf(ec);
  const roll = normalizeIdentifier(input.roll);
  const registrationNo = normalizeIdentifier(input.registrationNo);
  if (!roll || !registrationNo) throw new ActionError("Roll and registration numbers are required.");
  for (const s of ec.subjects) {
    const m = input.marks[s.id];
    if (m && m.obtained !== null && (m.obtained < 0 || m.obtained > s.fullMarks.toNumber())) {
      throw new ActionError(`${s.nameEn || s.nameBn}: marks must be between 0 and ${s.fullMarks.toNumber()}.`, { [`marks.${s.id}`]: "Out of range" });
    }
  }
  const subjects = ec.subjects.map((s) => ({
    fullMarks: s.fullMarks.toNumber(),
    passMarks: s.passMarks.toNumber(),
    obtained: input.marks[s.id]?.isAbsent ? null : (input.marks[s.id]?.obtained ?? null),
    isAbsent: Boolean(input.marks[s.id]?.isAbsent),
    isOptional: s.isOptional,
    includeInGpa: s.includeInGpa,
  }));
  const computed = computeResult(rules, subjects);

  const existing = opts.existingId
    ? await tx.studentResult.findUnique({ where: { id: opts.existingId }, include: resultInclude })
    : await tx.studentResult.findUnique({ where: { examinationClassId_registrationNo: { examinationClassId: ec.id, registrationNo } }, include: resultInclude });
  if (existing && existing.examinationClassId !== ec.id) throw new ActionError("Result belongs to another examination.");
  const published = ec.publicationStatus === "PUBLISHED";
  if (existing && published && !opts.reason?.trim()) throw new ActionError("These results are published. Give a reason for the correction.", { reason: "Required for published results" });

  // Roll must be unique within the section for this exam-class.
  const rollClash = await tx.studentResult.findFirst({ where: { examinationClassId: ec.id, roll, sectionName: input.sectionName.trim(), NOT: { id: existing?.id ?? "" } } });
  if (rollClash) throw new ActionError(`Roll ${roll} is already used by another result in this section.`, { roll: "Already in use" });

  const data = {
    roll,
    registrationNo,
    studentNameBn: input.studentNameBn.trim(),
    studentNameEn: input.studentNameEn.trim(),
    fatherName: input.fatherName.trim(),
    motherName: input.motherName.trim(),
    sectionName: input.sectionName.trim(),
    remarks: input.remarks.trim(),
    studentId: input.studentId ?? existing?.studentId ?? null,
    totalObtained: computed.totalObtained,
    totalFullMarks: computed.totalFullMarks,
    percentage: computed.percentage,
    gpa: computed.gpa,
    letterGrade: computed.letterGrade,
    outcome: computed.outcome,
    source: opts.source,
    importId: opts.importId ?? existing?.importId ?? null,
    updatedById: opts.actor.id,
  };

  const saved = existing
    ? await tx.studentResult.update({ where: { id: existing.id }, data: { ...data, version: { increment: 1 } } })
    : await tx.studentResult.create({ data: { ...data, examinationClassId: ec.id, createdById: opts.actor.id } });

  await tx.resultSubjectMark.deleteMany({ where: { resultId: saved.id } });
  await tx.resultSubjectMark.createMany({
    data: ec.subjects.map((s, i) => ({
      resultId: saved.id,
      examSubjectId: s.id,
      obtained: subjects[i].obtained,
      isAbsent: subjects[i].isAbsent,
      letterGrade: computed.subjects[i].letterGrade,
      gradePoint: computed.subjects[i].gradePoint,
      isPass: computed.subjects[i].isPass,
    })),
  });

  if (existing) {
    const after = await tx.studentResult.findUniqueOrThrow({ where: { id: saved.id }, include: resultInclude });
    await tx.resultRevision.create({
      data: {
        resultId: saved.id,
        version: after.version,
        changedById: opts.actor.id,
        changedBy: opts.actor.name,
        reason: opts.reason?.trim() ?? "",
        wasPublished: published,
        before: snapshot(existing),
        after: snapshot(after),
      },
    });
  }
  return { result: saved, created: !existing };
}

/** Rank passed results by GPA, then total marks. Ties share a position. */
export async function recalculateMerit(tx: Tx, examinationClassId: string) {
  const rows = await tx.studentResult.findMany({ where: { examinationClassId }, select: { id: true, outcome: true, gpa: true, totalObtained: true } });
  const passed = rows
    .filter((r) => r.outcome === "PASS")
    .sort((a, b) => (b.gpa?.toNumber() ?? 0) - (a.gpa?.toNumber() ?? 0) || (b.totalObtained?.toNumber() ?? 0) - (a.totalObtained?.toNumber() ?? 0));
  let position = 0;
  let prevKey = "";
  for (const [index, r] of passed.entries()) {
    const key = `${r.gpa?.toString()}|${r.totalObtained?.toString()}`;
    if (key !== prevKey) position = index + 1;
    prevKey = key;
    await tx.studentResult.update({ where: { id: r.id }, data: { meritPosition: position } });
  }
  await tx.studentResult.updateMany({ where: { examinationClassId, outcome: { not: "PASS" } }, data: { meritPosition: null } });
}
