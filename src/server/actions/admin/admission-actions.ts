"use server";

import { z } from "zod";
import { fromDateInputValue, fromDateTimeLocalValue } from "@/lib/i18n/format";
import { normalizeIdentifier } from "@/lib/utils";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { audit } from "@/server/audit";
import { invalidate, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { sanitizeRichText } from "@/server/security/sanitize";
import { dateTimeLocal, optionalId, optionalInt, requiredDate, text } from "@/validation/admin/common";

const sessionSchema = z
  .object({
    id: z.string().optional(),
    academicYearId: optionalId,
    titleBn: text(200),
    titleEn: text(200),
    summaryBn: text(500),
    summaryEn: text(500),
    eligibilityBn: z.string().max(100_000),
    eligibilityEn: z.string().max(100_000),
    requiredDocumentsBn: z.string().max(100_000),
    requiredDocumentsEn: z.string().max(100_000),
    procedureBn: z.string().max(100_000),
    procedureEn: z.string().max(100_000),
    feesBn: z.string().max(100_000),
    feesEn: z.string().max(100_000),
    applicationOpensAt: dateTimeLocal,
    applicationClosesAt: dateTimeLocal,
    acceptOnlineApplications: z.boolean(),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  })
  .refine((v) => v.titleBn.trim() || v.titleEn.trim(), { path: ["titleBn"], message: "Enter a title" })
  .refine((v) => !v.applicationOpensAt || !v.applicationClosesAt || v.applicationClosesAt > v.applicationOpensAt, { path: ["applicationClosesAt"], message: "Closing must be after opening" });

const RICH = ["eligibility", "requiredDocuments", "procedure", "fees"] as const;

export const saveAdmissionSession = adminAction({
  permission: "admissions.manage",
  schema: sessionSchema,
  handler: async ({ id, applicationOpensAt, applicationClosesAt, ...rest }, { user }) => {
    const existing = id ? await db.admissionSession.findUnique({ where: { id } }) : null;
    const rich = Object.fromEntries(RICH.flatMap((k) => [[`${k}Bn`, sanitizeRichText(rest[`${k}Bn`])], [`${k}En`, sanitizeRichText(rest[`${k}En`])]])) as Pick<typeof rest, `${(typeof RICH)[number]}${"Bn" | "En"}`>;
    const data = {
      ...rest,
      ...rich,
      applicationOpensAt: applicationOpensAt ? fromDateTimeLocalValue(applicationOpensAt) : null,
      applicationClosesAt: applicationClosesAt ? fromDateTimeLocalValue(applicationClosesAt) : null,
      publishedAt: rest.status === "PUBLISHED" ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null),
    };
    const s = existing ? await db.admissionSession.update({ where: { id: existing.id }, data }) : await db.admissionSession.create({ data });
    await audit({ actor: user, action: existing ? "admission.session.update" : "admission.session.create", entityType: "AdmissionSession", entityId: s.id, summary: `Saved admission session ${s.titleEn || s.titleBn} (${s.status})` });
    invalidate(TAGS.admission, TAGS.home);
    return { id: s.id };
  },
});

export const deleteAdmissionSession = adminAction({
  permission: "admissions.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const n = await db.admissionApplication.count({ where: { sessionId: id } });
    if (n) throw new ActionError("This session has applications. Archive it instead.");
    await db.admissionSession.delete({ where: { id } });
    await audit({ actor: user, action: "admission.session.delete", entityType: "AdmissionSession", entityId: id, summary: "Deleted an admission session" });
    invalidate(TAGS.admission, TAGS.home);
  },
});

export const saveAdmissionClass = adminAction({
  permission: "admissions.manage",
  schema: z.object({ id: z.string().optional(), sessionId: z.string().min(1), classId: z.string().min(1), seats: optionalInt(1, 10000), noteBn: text(200), noteEn: text(200) }),
  handler: async ({ id, ...data }, { user }) => {
    if (id) await db.admissionSessionClass.update({ where: { id }, data });
    else await db.admissionSessionClass.create({ data });
    await audit({ actor: user, action: "admission.class.save", entityType: "AdmissionSession", entityId: data.sessionId, summary: "Saved a class open for admission" });
    invalidate(TAGS.admission);
  },
});

export const deleteAdmissionClass = adminAction({
  permission: "admissions.manage",
  schema: idSchema,
  handler: async ({ id }) => {
    await db.admissionSessionClass.delete({ where: { id } });
    invalidate(TAGS.admission);
  },
});

export const saveAdmissionDate = adminAction({
  permission: "admissions.manage",
  schema: z.object({ id: z.string().optional(), sessionId: z.string().min(1), labelBn: text(150), labelEn: text(150), date: requiredDate, sortOrder: z.union([z.number(), z.string()]).transform((v) => Number(v) || 0) }),
  handler: async ({ id, date, ...rest }) => {
    const data = { ...rest, date: fromDateInputValue(date)! };
    if (id) await db.admissionDate.update({ where: { id }, data });
    else await db.admissionDate.create({ data });
    invalidate(TAGS.admission);
  },
});

export const deleteAdmissionDate = adminAction({
  permission: "admissions.manage",
  schema: idSchema,
  handler: async ({ id }) => {
    await db.admissionDate.delete({ where: { id } });
    invalidate(TAGS.admission);
  },
});

// ───────────────────────── Applications ─────────────────────────

export const updateApplicationStatus = adminAction({
  permission: "admissions.review",
  schema: z.object({ id: z.string().min(1), status: z.enum(["SUBMITTED", "UNDER_REVIEW", "DOCUMENTS_REQUIRED", "ACCEPTED", "WAITLISTED", "REJECTED", "WITHDRAWN"]), reviewNote: text(1000) }),
  handler: async ({ id, status, reviewNote }, { user }) => {
    const a = await db.admissionApplication.update({ where: { id }, data: { status, reviewNote, reviewedById: user.id, reviewedAt: new Date() } });
    await audit({ actor: user, action: "admission.application.status", entityType: "AdmissionApplication", entityId: id, summary: `Application ${a.applicationNo} → ${status.toLowerCase().replace("_", " ")}` });
  },
});

export const reviewApplicationDocument = adminAction({
  permission: "admissions.review",
  schema: z.object({ id: z.string().min(1), reviewStatus: z.enum(["PENDING", "VERIFIED", "REJECTED"]), reviewNote: text(300) }),
  handler: async ({ id, ...data }, { user }) => {
    const d = await db.admissionApplicationDocument.update({ where: { id }, data });
    await audit({ actor: user, action: "admission.document.review", entityType: "AdmissionApplication", entityId: d.applicationId, summary: `Document marked ${data.reviewStatus.toLowerCase()}` });
  },
});

/** Create a student record and enrollment from an accepted application. */
export const enrollApplicant = adminAction({
  permission: ["admissions.review", "students.manage"],
  schema: z.object({ id: z.string().min(1), academicYearId: z.string().min(1), sectionId: z.string().min(1), roll: z.union([z.string(), z.number()]).transform((v) => Number(normalizeIdentifier(String(v)))).pipe(z.number().int().min(1)), registrationNo: z.string().max(40).default("") }),
  handler: async ({ id, academicYearId, sectionId, roll, registrationNo }, { user }) => {
    if (!user.permissions.includes("students.manage")) throw new ActionError("Enrolling requires permission to manage students.");
    const a = await db.admissionApplication.findUnique({ where: { id } });
    if (!a) throw new ActionError("Application not found.");
    if (a.studentId) throw new ActionError("This applicant has already been enrolled.");
    if (a.status !== "ACCEPTED") throw new ActionError("Only accepted applications can be enrolled.");
    const section = await db.section.findUnique({ where: { id: sectionId } });
    if (!section) throw new ActionError("Choose a section.");
    const reg = normalizeIdentifier(registrationNo);
    const student = await db.$transaction(async (tx) => {
      const clash = await tx.enrollment.findFirst({ where: { academicYearId, OR: [{ sectionId, roll }, ...(reg ? [{ registrationNo: reg }] : [])] } });
      if (clash) throw new ActionError("That roll or registration number is already used.", { roll: "In use" });
      const prefix = `S${new Date().getFullYear()}`;
      const last = await tx.student.findFirst({ where: { studentCode: { startsWith: prefix } }, orderBy: { studentCode: "desc" } });
      const code = `${prefix}${String((last ? Number(last.studentCode.slice(prefix.length)) : 0) + 1).padStart(4, "0")}`;
      const s = await tx.student.create({
        data: {
          studentCode: code,
          nameBn: a.applicantNameBn,
          nameEn: a.applicantNameEn,
          gender: a.gender,
          dateOfBirth: a.dateOfBirth,
          birthRegNo: a.birthRegNo,
          fatherNameBn: a.fatherName,
          motherNameBn: a.motherName,
          phone: a.guardianPhone,
          email: a.guardianEmail,
          presentAddress: a.presentAddress,
          admissionDate: new Date(),
          photoId: a.photoId,
          guardians: { create: { name: a.guardianName, relation: a.guardianRelation, phone: a.guardianPhone, email: a.guardianEmail, isPrimary: true } },
          enrollments: { create: { academicYearId, classId: section.classId, sectionId, roll, registrationNo: reg || null } },
        },
      });
      await tx.admissionApplication.update({ where: { id }, data: { status: "ENROLLED", studentId: s.id, reviewedById: user.id, reviewedAt: new Date() } });
      return s;
    });
    await audit({ actor: user, action: "admission.enroll", entityType: "Student", entityId: student.id, summary: `Enrolled applicant ${a.applicationNo} as ${student.studentCode}` });
    return { id: student.id };
  },
});
