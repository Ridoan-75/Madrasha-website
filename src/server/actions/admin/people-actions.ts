"use server";

import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { fromDateInputValue } from "@/lib/i18n/format";
import { normalizeIdentifier } from "@/lib/utils";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { audit, changedFields } from "@/server/audit";
import { invalidate, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { mapColumns, parseTabular } from "@/server/import/tabular";
import { readMedia } from "@/server/storage/media";
import { employeeSchema, enrollmentSchema, guardianSchema, newStudentSchema, studentSchema } from "@/validation/admin/people";

// ───────────────────────── Employees ─────────────────────────

export const saveEmployee = adminAction({
  permission: "staff.manage",
  schema: employeeSchema,
  handler: async ({ id, joiningDate, employeeCode, ...rest }, { user }) => {
    const data = { ...rest, employeeCode: employeeCode.trim() || null, joiningDate: joiningDate ? fromDateInputValue(joiningDate) : null };
    const before = id ? await db.employee.findFirst({ where: { id, deletedAt: null } }) : null;
    if (id && !before) throw new ActionError("This record no longer exists.");
    const row = id ? await db.employee.update({ where: { id }, data }) : await db.employee.create({ data });
    await audit({ actor: user, action: id ? "employee.update" : "employee.create", entityType: "Employee", entityId: row.id, summary: `${id ? "Updated" : "Added"} ${row.type.toLowerCase()} ${row.nameEn || row.nameBn}`, metadata: before ? { changed: changedFields(before, data) } : undefined });
    invalidate(TAGS.staff);
    return { id: row.id };
  },
});

export const deleteEmployee = adminAction({
  permission: "staff.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const e = await db.employee.update({ where: { id }, data: { deletedAt: new Date(), isPublic: false } });
    await audit({ actor: user, action: "employee.delete", entityType: "Employee", entityId: id, summary: `Removed employee ${e.nameEn || e.nameBn}` });
    invalidate(TAGS.staff);
  },
});

// ───────────────────────── Students ─────────────────────────

function studentData(input: z.output<typeof studentSchema>) {
  const { id: _id, dateOfBirth, admissionDate, studentCode: _code, ...rest } = input;
  void _id;
  void _code;
  return { ...rest, dateOfBirth: dateOfBirth ? fromDateInputValue(dateOfBirth) : null, admissionDate: admissionDate ? fromDateInputValue(admissionDate) : null };
}

async function nextStudentCode(tx: Prisma.TransactionClient, year: number) {
  const prefix = `S${year}`;
  const last = await tx.student.findFirst({ where: { studentCode: { startsWith: prefix } }, orderBy: { studentCode: "desc" }, select: { studentCode: true } });
  const n = last ? Number(last.studentCode.slice(prefix.length)) + 1 : 1;
  return `${prefix}${String(Number.isFinite(n) ? n : 1).padStart(4, "0")}`;
}

async function assertEnrollmentFree(tx: Prisma.TransactionClient, e: { academicYearId: string; sectionId: string; roll: number; registrationNo: string }, exceptId?: string) {
  const clash = await tx.enrollment.findFirst({
    where: {
      academicYearId: e.academicYearId,
      NOT: { id: exceptId ?? "" },
      OR: [{ sectionId: e.sectionId, roll: e.roll }, ...(e.registrationNo ? [{ registrationNo: e.registrationNo }] : [])],
    },
    include: { student: true },
  });
  if (clash) {
    const who = clash.student.nameEn || clash.student.nameBn;
    if (clash.registrationNo && clash.registrationNo === e.registrationNo) throw new ActionError(`Registration number already used by ${who} this year.`, { "enrollment.registrationNo": "Already in use", registrationNo: "Already in use" });
    throw new ActionError(`Roll ${e.roll} is already used by ${who} in this section.`, { "enrollment.roll": "Already in use", roll: "Already in use" });
  }
}

export const createStudent = adminAction({
  permission: "students.manage",
  schema: newStudentSchema,
  handler: async ({ student, enrollment, guardian }, { user }) => {
    const section = await db.section.findUnique({ where: { id: enrollment.sectionId } });
    if (!section) throw new ActionError("Choose a valid section.", { "enrollment.sectionId": "Required" });
    const created = await db.$transaction(async (tx) => {
      await assertEnrollmentFree(tx, enrollment);
      const year = new Date().getFullYear();
      const code = student.studentCode || (await nextStudentCode(tx, year));
      if (await tx.student.findUnique({ where: { studentCode: code } })) throw new ActionError("This student ID is already in use.", { "student.studentCode": "Already in use" });
      return tx.student.create({
        data: {
          ...studentData(student),
          studentCode: code,
          enrollments: { create: { academicYearId: enrollment.academicYearId, classId: section.classId, sectionId: section.id, roll: enrollment.roll, registrationNo: enrollment.registrationNo || null } },
          ...(guardian.name.trim() ? { guardians: { create: { name: guardian.name, relation: guardian.relation || "Guardian", phone: guardian.phone, email: guardian.email, isPrimary: true } } } : {}),
        },
      });
    });
    await audit({ actor: user, action: "student.create", entityType: "Student", entityId: created.id, summary: `Registered student ${created.studentCode}` });
    return { id: created.id };
  },
});

export const updateStudent = adminAction({
  permission: "students.manage",
  schema: studentSchema,
  handler: async (input, { user }) => {
    if (!input.id) throw new ActionError("Missing student.");
    const before = await db.student.findFirst({ where: { id: input.id, deletedAt: null } });
    if (!before) throw new ActionError("Student not found.");
    const data = { ...studentData(input), ...(input.studentCode ? { studentCode: input.studentCode } : {}) };
    await db.student.update({ where: { id: input.id }, data });
    // Log changed field names only — never personal values.
    await audit({ actor: user, action: "student.update", entityType: "Student", entityId: input.id, summary: `Updated student ${before.studentCode}`, metadata: { changed: changedFields(before, data) } });
    return { id: input.id };
  },
});

export const deleteStudent = adminAction({
  permission: "students.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const s = await db.student.update({ where: { id }, data: { deletedAt: new Date(), status: "INACTIVE" } });
    await audit({ actor: user, action: "student.delete", entityType: "Student", entityId: id, summary: `Archived student record ${s.studentCode}` });
  },
});

export const saveEnrollment = adminAction({
  permission: "students.manage",
  schema: enrollmentSchema,
  handler: async ({ id, studentId, academicYearId, sectionId, roll, registrationNo, status }, { user }) => {
    const section = await db.section.findUnique({ where: { id: sectionId } });
    if (!section) throw new ActionError("Choose a valid section.");
    await db.$transaction(async (tx) => {
      await assertEnrollmentFree(tx, { academicYearId, sectionId, roll, registrationNo }, id);
      const dup = await tx.enrollment.findFirst({ where: { studentId, academicYearId, NOT: { id: id ?? "" } } });
      if (dup) throw new ActionError("This student already has an enrollment for that academic year.");
      const data = { studentId, academicYearId, classId: section.classId, sectionId, roll, registrationNo: registrationNo || null, status };
      if (id) await tx.enrollment.update({ where: { id }, data });
      else await tx.enrollment.create({ data });
    });
    await audit({ actor: user, action: id ? "enrollment.update" : "enrollment.create", entityType: "Student", entityId: studentId, summary: `Saved enrollment (roll ${roll})` });
  },
});

export const deleteEnrollment = adminAction({
  permission: "students.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const e = await db.enrollment.findUnique({ where: { id }, include: { _count: { select: { attendance: true, feeRecords: true } } } });
    if (!e) throw new ActionError("Enrollment not found.");
    if (e._count.attendance || e._count.feeRecords) throw new ActionError("This enrollment has attendance or fee records. Mark it as “Left” instead.");
    await db.enrollment.delete({ where: { id } });
    await audit({ actor: user, action: "enrollment.delete", entityType: "Student", entityId: e.studentId, summary: "Removed an enrollment" });
  },
});

export const saveGuardian = adminAction({
  permission: "students.manage",
  schema: guardianSchema,
  handler: async ({ id, ...data }, { user }) => {
    await db.$transaction(async (tx) => {
      if (data.isPrimary) await tx.guardian.updateMany({ where: { studentId: data.studentId, NOT: { id: id ?? "" } }, data: { isPrimary: false } });
      if (id) await tx.guardian.update({ where: { id }, data });
      else await tx.guardian.create({ data });
    });
    await audit({ actor: user, action: "guardian.save", entityType: "Student", entityId: data.studentId, summary: "Saved guardian details" });
  },
});

export const deleteGuardian = adminAction({
  permission: "students.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const g = await db.guardian.delete({ where: { id } });
    await audit({ actor: user, action: "guardian.delete", entityType: "Student", entityId: g.studentId, summary: "Removed a guardian" });
  },
});

// ───────────────────────── Student import ─────────────────────────

const STUDENT_COLUMNS = {
  studentCode: ["student id", "student code", "student_id", "শিক্ষার্থী আইডি"],
  nameBn: ["name bn", "name (bangla)", "name bangla", "নাম", "নাম (বাংলা)", "শিক্ষার্থীর নাম"],
  nameEn: ["name en", "name (english)", "name english", "name", "student name"],
  gender: ["gender", "sex", "লিঙ্গ"],
  dateOfBirth: ["date of birth", "dob", "birth date", "জন্ম তারিখ"],
  fatherName: ["father", "father name", "father's name", "fathers name", "পিতার নাম"],
  motherName: ["mother", "mother name", "mother's name", "mothers name", "মাতার নাম"],
  guardianPhone: ["guardian phone", "phone", "mobile", "guardian mobile", "অভিভাবকের মোবাইল", "মোবাইল"],
  classCode: ["class code", "class", "শ্রেণি"],
  section: ["section", "শাখা"],
  roll: ["roll", "roll no", "roll number", "রোল"],
  registrationNo: ["registration", "registration no", "reg no", "registration number", "রেজিস্ট্রেশন", "রেজিস্ট্রেশন নম্বর"],
} as const;

type ImportRow = { row: number; values: Record<string, string>; issues: string[]; ok: boolean };

async function analyseStudentFile(fileId: string, academicYearId: string) {
  const asset = await db.mediaAsset.findUnique({ where: { id: fileId } });
  if (!asset || (asset.kind !== "CSV" && asset.kind !== "SPREADSHEET")) throw new ActionError("Upload a CSV or Excel file.");
  const year = await db.academicYear.findUnique({ where: { id: academicYearId } });
  if (!year) throw new ActionError("Choose an academic year.");
  const matrix = await parseTabular(await readMedia(asset), asset.kind);
  const [headers, ...data] = matrix;
  const cols = mapColumns(headers, STUDENT_COLUMNS);
  const missing = (["classCode", "roll"] as const).filter((k) => cols[k] === undefined);
  if (missing.length || (cols.nameBn === undefined && cols.nameEn === undefined)) {
    throw new ActionError(`Required columns are missing: ${[...missing, ...(cols.nameBn === undefined && cols.nameEn === undefined ? ["name"] : [])].join(", ")}. Download the template for the expected headings.`);
  }
  const classes = await db.class.findMany({ include: { sections: true } });
  const byCode = new Map(classes.map((c) => [c.code.toUpperCase(), c]));
  const existing = await db.enrollment.findMany({ where: { academicYearId }, select: { sectionId: true, roll: true, registrationNo: true } });
  const takenRoll = new Set(existing.map((e) => `${e.sectionId}:${e.roll}`));
  const takenReg = new Set(existing.filter((e) => e.registrationNo).map((e) => e.registrationNo!));
  const codes = new Set((await db.student.findMany({ select: { studentCode: true } })).map((s) => s.studentCode));

  const rows: (ImportRow & { sectionId?: string; classId?: string })[] = data.map((cells, i) => {
    const get = (k: keyof typeof STUDENT_COLUMNS) => (cols[k] !== undefined ? (cells[cols[k]!] ?? "").trim() : "");
    const values: Record<string, string> = Object.fromEntries((Object.keys(STUDENT_COLUMNS) as (keyof typeof STUDENT_COLUMNS)[]).map((k) => [k, get(k)]));
    const issues: string[] = [];
    if (!values.nameBn && !values.nameEn) issues.push("Name is missing");
    const klass = byCode.get(values.classCode.toUpperCase());
    if (!klass) issues.push(`Unknown class code “${values.classCode}”`);
    const section = klass ? (values.section ? klass.sections.find((s) => s.name.toLowerCase() === values.section.toLowerCase()) : klass.sections[0]) : undefined;
    if (klass && !section) issues.push(`Section “${values.section}” not found in ${klass.code}`);
    const roll = Number(normalizeIdentifier(values.roll));
    if (!Number.isInteger(roll) || roll < 1) issues.push("Roll must be a positive whole number");
    const reg = normalizeIdentifier(values.registrationNo);
    if (section && Number.isInteger(roll) && takenRoll.has(`${section.id}:${roll}`)) issues.push(`Roll ${roll} already used in this section`);
    if (reg && takenReg.has(reg)) issues.push("Registration number already used this year");
    if (values.studentCode && codes.has(values.studentCode.toUpperCase())) issues.push("Student ID already exists");
    if (values.gender && !/^(m|f|male|female|ছেলে|মেয়ে|পুরুষ|মহিলা)$/i.test(values.gender)) issues.push("Gender must be Male or Female");
    if (values.dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(values.dateOfBirth)) issues.push("Date of birth must be YYYY-MM-DD");
    const ok = issues.length === 0;
    if (ok && section) {
      takenRoll.add(`${section.id}:${roll}`);
      if (reg) takenReg.add(reg);
      if (values.studentCode) codes.add(values.studentCode.toUpperCase());
    }
    return { row: i + 2, values, issues, ok, sectionId: section?.id, classId: klass?.id };
  });
  return { rows, year };
}

const importSchema = z.object({ fileId: z.string().min(1), academicYearId: z.string().min(1) });

export const previewStudentImport = adminAction({
  permission: "students.manage",
  schema: importSchema,
  handler: async ({ fileId, academicYearId }) => {
    const { rows } = await analyseStudentFile(fileId, academicYearId);
    return { total: rows.length, valid: rows.filter((r) => r.ok).length, rows: rows.slice(0, 500).map(({ row, values, issues, ok }) => ({ row, values, issues, ok })) };
  },
});

/** Re-validates on the server and creates only valid rows, after explicit confirmation. */
export const commitStudentImport = adminAction({
  permission: "students.manage",
  schema: importSchema,
  handler: async ({ fileId, academicYearId }, { user }) => {
    const { rows } = await analyseStudentFile(fileId, academicYearId);
    const valid = rows.filter((r) => r.ok && r.sectionId && r.classId);
    let created = 0;
    await db.$transaction(
      async (tx) => {
        const year = new Date().getFullYear();
        for (const r of valid) {
          const v = r.values;
          const code = v.studentCode ? v.studentCode.toUpperCase() : await nextStudentCode(tx, year);
          const gender = /^(f|female|মেয়ে|মহিলা)$/i.test(v.gender) ? "FEMALE" : /^(m|male|ছেলে|পুরুষ)$/i.test(v.gender) ? "MALE" : null;
          await tx.student.create({
            data: {
              studentCode: code,
              nameBn: v.nameBn,
              nameEn: v.nameEn,
              gender,
              dateOfBirth: v.dateOfBirth ? fromDateInputValue(v.dateOfBirth) : null,
              fatherNameBn: v.fatherName,
              motherNameBn: v.motherName,
              phone: v.guardianPhone,
              enrollments: { create: { academicYearId, classId: r.classId!, sectionId: r.sectionId!, roll: Number(normalizeIdentifier(v.roll)), registrationNo: normalizeIdentifier(v.registrationNo) || null } },
            },
          });
          created++;
        }
      },
      { timeout: 120_000 },
    );
    await audit({ actor: user, action: "student.import", entityType: "Student", summary: `Imported ${created} student(s); ${rows.length - created} row(s) skipped`, metadata: { fileId, academicYearId } });
    return { created, skipped: rows.length - created };
  },
});
