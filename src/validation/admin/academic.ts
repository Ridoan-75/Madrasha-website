import { z } from "zod";
import { dateInput, html, optionalId, optionalInt, publishStatus, reqText, requiredDate, requiredId, slugField, text, timeInput } from "./common";

const order = z.union([z.number(), z.string()]).transform((v) => Number(v) || 0);
const oneOf = (field: string) => (v: Record<string, unknown>) => String(v[`${field}Bn`] ?? "").trim() !== "" || String(v[`${field}En`] ?? "").trim() !== "";

export const yearSchema = z
  .object({ id: z.string().optional(), name: reqText(20), startsOn: requiredDate, endsOn: requiredDate, isCurrent: z.boolean() })
  .refine((v) => v.endsOn > v.startsOn, { path: ["endsOn"], message: "End date must be after the start date" });

export const departmentSchema = z
  .object({ id: z.string().optional(), slug: slugField, nameBn: text(150), nameEn: text(150), descriptionBn: text(600), descriptionEn: text(600), sortOrder: order, isActive: z.boolean() })
  .refine(oneOf("name"), { path: ["nameBn"], message: "Enter a name" });

export const programSchema = z
  .object({
    id: z.string().optional(),
    slug: slugField,
    nameBn: text(150),
    nameEn: text(150),
    levelBn: text(100),
    levelEn: text(100),
    durationBn: text(100),
    durationEn: text(100),
    descriptionBn: html,
    descriptionEn: html,
    sortOrder: order,
    status: publishStatus,
  })
  .refine(oneOf("name"), { path: ["nameBn"], message: "Enter a name" });

export const classSchema = z
  .object({
    id: z.string().optional(),
    code: z.string().trim().min(1, "Required").max(30).regex(/^[A-Za-z0-9_-]+$/, "Letters, numbers, - and _ only"),
    nameBn: text(100),
    nameEn: text(100),
    level: z.union([z.number(), z.string()]).transform((v) => Number(v) || 0),
    departmentId: optionalId,
    programId: optionalId,
    descriptionBn: text(400),
    descriptionEn: text(400),
    isActive: z.boolean(),
    showOnWebsite: z.boolean(),
    defaultSection: text(30).default(""),
  })
  .refine(oneOf("name"), { path: ["nameBn"], message: "Enter a name" });

export const sectionSchema = z.object({ id: z.string().optional(), classId: requiredId, name: reqText(30), capacity: optionalInt(1, 1000), isActive: z.boolean() });

export const subjectSchema = z
  .object({ id: z.string().optional(), code: z.string().trim().min(1, "Required").max(30), nameBn: text(150), nameEn: text(150), departmentId: optionalId, isActive: z.boolean() })
  .refine(oneOf("name"), { path: ["nameBn"], message: "Enter a name" });

export const classSubjectSchema = z.object({
  id: z.string().optional(),
  classId: requiredId,
  subjectId: requiredId,
  academicYearId: requiredId,
  teacherId: optionalId,
  isOptional: z.boolean(),
  sortOrder: order,
});

export const routineSlotSchema = z.object({
  day: z.enum(["SAT", "SUN", "MON", "TUE", "WED", "THU", "FRI"]),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "HH:MM"),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "HH:MM"),
  subjectId: optionalId,
  teacherId: optionalId,
  labelBn: text(100),
  labelEn: text(100),
  room: text(30),
});

export const routineSchema = z.object({
  academicYearId: requiredId,
  sectionId: requiredId,
  status: publishStatus,
  noteBn: text(400),
  noteEn: text(400),
  slots: z
    .array(routineSlotSchema)
    .max(200)
    .superRefine((slots, ctx) => {
      slots.forEach((s, i) => {
        if (s.endTime <= s.startTime) ctx.addIssue({ code: "custom", path: [i, "endTime"], message: "End must be after start" });
        if (!s.subjectId && !s.labelBn.trim() && !s.labelEn.trim()) ctx.addIssue({ code: "custom", path: [i, "subjectId"], message: "Choose a subject or enter a label" });
      });
      for (let i = 0; i < slots.length; i++)
        for (let j = i + 1; j < slots.length; j++) {
          const a = slots[i];
          const b = slots[j];
          if (a.day === b.day && a.startTime < b.endTime && b.startTime < a.endTime) ctx.addIssue({ code: "custom", path: [j, "startTime"], message: "Overlaps another period on the same day" });
        }
    }),
});

export const calendarEventSchema = z
  .object({
    id: z.string().optional(),
    academicYearId: optionalId,
    titleBn: text(200),
    titleEn: text(200),
    descriptionBn: text(600),
    descriptionEn: text(600),
    type: z.enum(["HOLIDAY", "EXAM", "ACADEMIC", "EVENT", "OTHER"]),
    startsOn: requiredDate,
    endsOn: dateInput,
    isPublished: z.boolean(),
  })
  .refine(oneOf("title"), { path: ["titleBn"], message: "Enter a title" })
  .refine((v) => !v.endsOn || v.endsOn >= v.startsOn, { path: ["endsOn"], message: "End date must not be before the start" });

export const documentSchema = z
  .object({
    id: z.string().optional(),
    type: z.enum(["SYLLABUS", "CLASS_ROUTINE", "EXAM_ROUTINE", "CURRICULUM", "ACADEMIC_CALENDAR", "ADMISSION_FORM", "PROSPECTUS", "OTHER"]),
    titleBn: text(200),
    titleEn: text(200),
    descriptionBn: text(500),
    descriptionEn: text(500),
    fileId: z.string().min(1, "Upload the document"),
    classId: optionalId,
    academicYearId: optionalId,
    admissionSessionId: optionalId,
    status: publishStatus,
    sortOrder: order,
  })
  .refine(oneOf("title"), { path: ["titleBn"], message: "Enter a title" });

export { timeInput };
