"use server";

import { fromDateInputValue } from "@/lib/i18n/format";
import { slugify } from "@/lib/utils";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { audit } from "@/server/audit";
import { invalidate, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { sanitizeRichText } from "@/server/security/sanitize";
import {
  calendarEventSchema,
  classSchema,
  classSubjectSchema,
  departmentSchema,
  documentSchema,
  programSchema,
  routineSchema,
  sectionSchema,
  subjectSchema,
  yearSchema,
} from "@/validation/admin/academic";

const P = "academics.manage" as const;

// ───────────────────────── Academic years ─────────────────────────

export const saveYear = adminAction({
  permission: P,
  schema: yearSchema,
  handler: async ({ id, name, startsOn, endsOn, isCurrent }, { user }) => {
    const data = { name, startsOn: fromDateInputValue(startsOn)!, endsOn: fromDateInputValue(endsOn)!, isCurrent };
    const year = await db.$transaction(async (tx) => {
      if (isCurrent) await tx.academicYear.updateMany({ where: { isCurrent: true, NOT: { id: id ?? "" } }, data: { isCurrent: false } });
      return id ? tx.academicYear.update({ where: { id }, data }) : tx.academicYear.create({ data });
    });
    await audit({ actor: user, action: id ? "year.update" : "year.create", entityType: "AcademicYear", entityId: year.id, summary: `Saved academic year ${year.name}${isCurrent ? " (current)" : ""}` });
    invalidate(TAGS.academics, TAGS.results);
  },
});

export const deleteYear = adminAction({
  permission: P,
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const usage = await db.academicYear.findUnique({ where: { id }, include: { _count: { select: { enrollments: true, examinations: true, feeRecords: true } } } });
    if (!usage) throw new ActionError("Year not found.");
    if (usage._count.enrollments || usage._count.examinations || usage._count.feeRecords) {
      throw new ActionError("This year has enrollments, examinations or fee records and cannot be deleted.");
    }
    await db.academicYear.delete({ where: { id } });
    await audit({ actor: user, action: "year.delete", entityType: "AcademicYear", entityId: id, summary: `Deleted academic year ${usage.name}` });
    invalidate(TAGS.academics);
  },
});

// ───────────────────────── Departments & programs ─────────────────────────

export const saveDepartment = adminAction({
  permission: P,
  schema: departmentSchema,
  handler: async ({ id, slug, ...rest }, { user }) => {
    const data = { ...rest, slug: slug || slugify(rest.nameEn || rest.nameBn) };
    const row = id ? await db.department.update({ where: { id }, data }) : await db.department.create({ data });
    await audit({ actor: user, action: id ? "department.update" : "department.create", entityType: "Department", entityId: row.id, summary: `Saved department ${row.nameEn || row.nameBn}` });
    invalidate(TAGS.academics, TAGS.staff);
  },
});

export const deleteDepartment = adminAction({
  permission: P,
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    await db.department.delete({ where: { id } });
    await audit({ actor: user, action: "department.delete", entityType: "Department", entityId: id, summary: "Deleted a department" });
    invalidate(TAGS.academics, TAGS.staff);
  },
});

export const saveProgram = adminAction({
  permission: P,
  schema: programSchema,
  handler: async ({ id, slug, ...rest }, { user }) => {
    const data = { ...rest, slug: slug || slugify(rest.nameEn || rest.nameBn), descriptionBn: sanitizeRichText(rest.descriptionBn), descriptionEn: sanitizeRichText(rest.descriptionEn) };
    const row = id ? await db.program.update({ where: { id }, data }) : await db.program.create({ data });
    await audit({ actor: user, action: id ? "program.update" : "program.create", entityType: "Program", entityId: row.id, summary: `Saved program ${row.nameEn || row.nameBn}` });
    invalidate(TAGS.academics);
  },
});

export const deleteProgram = adminAction({
  permission: P,
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    await db.program.delete({ where: { id } });
    await audit({ actor: user, action: "program.delete", entityType: "Program", entityId: id, summary: "Deleted a program" });
    invalidate(TAGS.academics);
  },
});

// ───────────────────────── Classes & sections ─────────────────────────

export const saveClass = adminAction({
  permission: P,
  schema: classSchema,
  handler: async ({ id, defaultSection, code, ...rest }, { user }) => {
    const data = { ...rest, code: code.toUpperCase() };
    const row = await db.$transaction(async (tx) => {
      if (id) return tx.class.update({ where: { id }, data });
      // Every class needs at least one section so rolls are unique within it.
      return tx.class.create({ data: { ...data, sections: { create: { name: defaultSection.trim() || "A" } } } });
    });
    await audit({ actor: user, action: id ? "class.update" : "class.create", entityType: "Class", entityId: row.id, summary: `Saved class ${row.nameEn || row.nameBn} (${row.code})` });
    invalidate(TAGS.academics, TAGS.results, TAGS.admission);
  },
});

export const deleteClass = adminAction({
  permission: P,
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const c = await db.class.findUnique({ where: { id }, include: { _count: { select: { enrollments: true, examClasses: true, applications: true } } } });
    if (!c) throw new ActionError("Class not found.");
    if (c._count.enrollments || c._count.examClasses || c._count.applications) {
      throw new ActionError("This class has students, examinations or applications. Deactivate it instead of deleting.");
    }
    await db.class.delete({ where: { id } });
    await audit({ actor: user, action: "class.delete", entityType: "Class", entityId: id, summary: `Deleted class ${c.nameEn || c.nameBn}` });
    invalidate(TAGS.academics);
  },
});

export const saveSection = adminAction({
  permission: P,
  schema: sectionSchema,
  handler: async ({ id, ...data }, { user }) => {
    const row = id ? await db.section.update({ where: { id }, data }) : await db.section.create({ data });
    await audit({ actor: user, action: id ? "section.update" : "section.create", entityType: "Section", entityId: row.id, summary: `Saved section ${row.name}` });
    invalidate(TAGS.academics);
  },
});

export const deleteSection = adminAction({
  permission: P,
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const s = await db.section.findUnique({ where: { id }, include: { _count: { select: { enrollments: true } }, class: { include: { _count: { select: { sections: true } } } } } });
    if (!s) throw new ActionError("Section not found.");
    if (s._count.enrollments) throw new ActionError("Students are enrolled in this section.");
    if (s.class._count.sections <= 1) throw new ActionError("A class must keep at least one section.");
    await db.section.delete({ where: { id } });
    await audit({ actor: user, action: "section.delete", entityType: "Section", entityId: id, summary: `Deleted section ${s.name}` });
    invalidate(TAGS.academics);
  },
});

// ───────────────────────── Subjects & assignments ─────────────────────────

export const saveSubject = adminAction({
  permission: P,
  schema: subjectSchema,
  handler: async ({ id, code, ...rest }, { user }) => {
    const data = { ...rest, code: code.toUpperCase() };
    const row = id ? await db.subject.update({ where: { id }, data }) : await db.subject.create({ data });
    await audit({ actor: user, action: id ? "subject.update" : "subject.create", entityType: "Subject", entityId: row.id, summary: `Saved subject ${row.nameEn || row.nameBn} (${row.code})` });
    invalidate(TAGS.academics);
  },
});

export const deleteSubject = adminAction({
  permission: P,
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const s = await db.subject.findUnique({ where: { id }, include: { _count: { select: { examSubjects: true } } } });
    if (!s) throw new ActionError("Subject not found.");
    if (s._count.examSubjects) throw new ActionError("This subject is used in examinations. Deactivate it instead.");
    await db.subject.delete({ where: { id } });
    await audit({ actor: user, action: "subject.delete", entityType: "Subject", entityId: id, summary: `Deleted subject ${s.code}` });
    invalidate(TAGS.academics);
  },
});

export const saveClassSubject = adminAction({
  permission: P,
  schema: classSubjectSchema,
  handler: async ({ id, ...data }, { user }) => {
    const row = id ? await db.classSubject.update({ where: { id }, data }) : await db.classSubject.create({ data });
    await audit({ actor: user, action: "class-subject.save", entityType: "ClassSubject", entityId: row.id, summary: "Saved a subject assignment" });
    invalidate(TAGS.academics);
  },
});

export const deleteClassSubject = adminAction({
  permission: P,
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    await db.classSubject.delete({ where: { id } });
    await audit({ actor: user, action: "class-subject.delete", entityType: "ClassSubject", entityId: id, summary: "Removed a subject assignment" });
    invalidate(TAGS.academics);
  },
});

// ───────────────────────── Routines ─────────────────────────

export const saveRoutine = adminAction({
  permission: P,
  schema: routineSchema,
  handler: async ({ academicYearId, sectionId, status, noteBn, noteEn, slots }, { user }) => {
    const routine = await db.$transaction(async (tx) => {
      const existing = await tx.classRoutine.findUnique({ where: { academicYearId_sectionId: { academicYearId, sectionId } } });
      const r = existing
        ? await tx.classRoutine.update({ where: { id: existing.id }, data: { status, noteBn, noteEn, updatedById: user.id, publishedAt: status === "PUBLISHED" ? (existing.publishedAt ?? new Date()) : existing.publishedAt } })
        : await tx.classRoutine.create({ data: { academicYearId, sectionId, status, noteBn, noteEn, updatedById: user.id, publishedAt: status === "PUBLISHED" ? new Date() : null } });
      await tx.routineSlot.deleteMany({ where: { routineId: r.id } });
      if (slots.length) await tx.routineSlot.createMany({ data: slots.map((s) => ({ ...s, routineId: r.id })) });
      return r;
    });
    await audit({ actor: user, action: "routine.save", entityType: "ClassRoutine", entityId: routine.id, summary: `Saved class routine (${slots.length} periods, ${status})` });
    invalidate(TAGS.academics);
  },
});

// ───────────────────────── Calendar & documents ─────────────────────────

export const saveCalendarEvent = adminAction({
  permission: P,
  schema: calendarEventSchema,
  handler: async ({ id, startsOn, endsOn, ...rest }, { user }) => {
    const data = { ...rest, startsOn: fromDateInputValue(startsOn)!, endsOn: endsOn ? fromDateInputValue(endsOn) : null };
    const row = id ? await db.calendarEvent.update({ where: { id }, data }) : await db.calendarEvent.create({ data });
    await audit({ actor: user, action: id ? "calendar.update" : "calendar.create", entityType: "CalendarEvent", entityId: row.id, summary: `Saved calendar entry ${row.titleEn || row.titleBn}` });
    invalidate(TAGS.academics);
  },
});

export const deleteCalendarEvent = adminAction({
  permission: P,
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    await db.calendarEvent.delete({ where: { id } });
    await audit({ actor: user, action: "calendar.delete", entityType: "CalendarEvent", entityId: id, summary: "Deleted a calendar entry" });
    invalidate(TAGS.academics);
  },
});

export const saveDocument = adminAction({
  permission: ["academics.manage", "admissions.manage"],
  schema: documentSchema,
  handler: async ({ id, ...rest }, { user }) => {
    const existing = id ? await db.academicDocument.findUnique({ where: { id } }) : null;
    const data = { ...rest, publishedAt: rest.status === "PUBLISHED" ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null) };
    const row = id ? await db.academicDocument.update({ where: { id }, data }) : await db.academicDocument.create({ data: { ...data, createdById: user.id } });
    await audit({ actor: user, action: id ? "document.update" : "document.create", entityType: "AcademicDocument", entityId: row.id, summary: `Saved document ${row.titleEn || row.titleBn} (${row.status})` });
    invalidate(TAGS.academics, TAGS.admission);
  },
});

export const deleteDocument = adminAction({
  permission: ["academics.manage", "admissions.manage"],
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    await db.academicDocument.update({ where: { id }, data: { deletedAt: new Date(), status: "ARCHIVED" } });
    await audit({ actor: user, action: "document.delete", entityType: "AcademicDocument", entityId: id, summary: "Deleted an academic document" });
    invalidate(TAGS.academics, TAGS.admission);
  },
});
