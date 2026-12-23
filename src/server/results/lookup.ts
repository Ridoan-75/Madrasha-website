import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/server/db";
import { mediaUrl } from "@/server/storage/media";
import { normalizeIdentifier } from "@/lib/utils";
import type { MarksheetData } from "@/lib/marksheet";

export type LookupInput = { yearId: string; examId: string; classId: string; roll: string; registration: string };

/**
 * Find one published result. All five values must match; the roll and
 * registration are compared after normalisation (Bengali digits → ASCII,
 * whitespace removed, upper-case). Returns null for any mismatch without
 * revealing which part was wrong.
 */
export async function lookupPublishedResult(input: LookupInput): Promise<MarksheetData | null> {
  const roll = normalizeIdentifier(input.roll);
  const registrationNo = normalizeIdentifier(input.registration);
  if (!roll || !registrationNo) return null;

  const result = await db.studentResult.findFirst({
    where: {
      roll,
      registrationNo,
      examinationClass: {
        examinationId: input.examId,
        classId: input.classId,
        publicationStatus: "PUBLISHED",
        examination: { academicYearId: input.yearId, deletedAt: null },
      },
    },
    include: {
      marks: { include: { examSubject: true } },
      examinationClass: { include: { examination: { include: { academicYear: true } }, class: true } },
    },
  });
  if (!result) return null;

  const settings = await db.institutionSettings.findUnique({ where: { id: "default" }, include: { logo: true } });
  const ec = result.examinationClass;
  const num = (v: { toNumber(): number } | null) => (v === null ? null : v.toNumber());
  const subjects = [...result.marks]
    .sort((a, b) => a.examSubject.sortOrder - b.examSubject.sortOrder)
    .map((m) => ({
      nameBn: m.examSubject.nameBn,
      nameEn: m.examSubject.nameEn,
      code: m.examSubject.code,
      fullMarks: m.examSubject.fullMarks.toNumber(),
      passMarks: m.examSubject.passMarks.toNumber(),
      obtained: num(m.obtained),
      isAbsent: m.isAbsent,
      letterGrade: m.letterGrade,
      gradePoint: num(m.gradePoint),
      isOptional: m.examSubject.isOptional,
    }));

  const reference = createHash("sha256").update(`${result.id}:${result.version}`).digest("hex").slice(0, 10).toUpperCase();

  return {
    institution: {
      nameBn: settings?.nameBn ?? "",
      nameEn: settings?.nameEn ?? "",
      addressBn: settings?.addressBn ?? "",
      addressEn: settings?.addressEn ?? "",
      eiin: settings?.eiin ?? "",
      logoUrl: settings?.logo && !settings.logo.deletedAt ? mediaUrl(settings.logo) : null,
    },
    exam: {
      nameBn: ec.examination.nameBn,
      nameEn: ec.examination.nameEn,
      yearName: ec.examination.academicYear.name,
      classNameBn: ec.class.nameBn,
      classNameEn: ec.class.nameEn,
      noteBn: ec.resultNoteBn,
      noteEn: ec.resultNoteEn,
      publishedAt: ec.publishedAt?.toISOString() ?? null,
    },
    student: {
      nameBn: result.studentNameBn,
      nameEn: result.studentNameEn,
      fatherName: ec.showParentNames ? result.fatherName : "",
      motherName: ec.showParentNames ? result.motherName : "",
      roll: result.roll,
      registrationNo: result.registrationNo,
      sectionName: result.sectionName,
    },
    subjects,
    summary: {
      totalObtained: num(result.totalObtained),
      totalFullMarks: num(result.totalFullMarks),
      percentage: num(result.percentage),
      gpa: num(result.gpa),
      letterGrade: result.letterGrade,
      outcome: result.outcome,
      meritPosition: ec.showMeritPosition ? result.meritPosition : null,
      remarks: result.remarks,
    },
    reference,
  };
}
