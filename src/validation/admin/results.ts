import { z } from "zod";
import { dateInput, decimalField, optionalId, requiredId, text, timeInput } from "./common";

const order = z.union([z.number(), z.string()]).transform((v) => Number(v) || 0);
const nullableDecimal = (min: number, max: number) =>
  z.union([z.number(), z.string(), z.null()]).transform((v) => (v === "" || v === null ? null : Number(v))).pipe(z.number().min(min).max(max).nullable());

export const examSchema = z
  .object({
    id: z.string().optional(),
    nameBn: text(150),
    nameEn: text(150),
    type: z.enum(["MONTHLY", "QUARTERLY", "HALF_YEARLY", "PRE_TEST", "TEST", "MODEL_TEST", "ANNUAL", "ADMISSION", "OTHER"]),
    academicYearId: requiredId,
    startsOn: dateInput,
    endsOn: dateInput,
    status: z.enum(["DRAFT", "SCHEDULED", "ONGOING", "COMPLETED"]),
    descriptionBn: text(600),
    descriptionEn: text(600),
  })
  .refine((v) => v.nameBn.trim() || v.nameEn.trim(), { path: ["nameBn"], message: "Enter the examination name" })
  .refine((v) => !v.startsOn || !v.endsOn || v.endsOn >= v.startsOn, { path: ["endsOn"], message: "End date is before the start date" });

export const examClassSchema = z.object({
  id: z.string().optional(),
  examinationId: requiredId,
  classId: requiredId,
  gradingSchemeId: optionalId,
  showMeritPosition: z.boolean(),
  showParentNames: z.boolean(),
  resultNoteBn: text(400),
  resultNoteEn: text(400),
  copySubjects: z.boolean().default(false),
});

export const examSubjectSchema = z
  .object({
    id: z.string().optional(),
    examinationClassId: requiredId,
    subjectId: optionalId,
    nameBn: text(150),
    nameEn: text(150),
    code: text(30),
    fullMarks: decimalField(1, 1000),
    passMarks: decimalField(0, 1000),
    isOptional: z.boolean(),
    includeInGpa: z.boolean(),
    sortOrder: order,
    examDate: dateInput,
    startTime: timeInput,
    endTime: timeInput,
  })
  .refine((v) => v.nameBn.trim() || v.nameEn.trim() || v.subjectId, { path: ["nameBn"], message: "Choose a subject or enter its name" })
  .refine((v) => v.passMarks <= v.fullMarks, { path: ["passMarks"], message: "Pass marks cannot exceed full marks" });

const markValue = z.object({
  obtained: z.union([z.number(), z.string(), z.null()]).transform((v) => (v === "" || v === null ? null : Number(v))).pipe(z.number({ error: "Enter a number" }).min(0).max(1000).nullable()),
  isAbsent: z.boolean(),
});

export const resultEntrySchema = z.object({
  examinationClassId: requiredId,
  resultId: z.string().optional(),
  studentId: optionalId,
  roll: z.string().trim().min(1, "Required").max(20),
  registrationNo: z.string().trim().min(1, "Required").max(40),
  studentNameBn: text(150),
  studentNameEn: text(150),
  fatherName: text(150),
  motherName: text(150),
  sectionName: text(30),
  remarks: text(300),
  marks: z.record(z.string(), markValue),
  reason: text(300).default(""),
});

export const marksBatchSchema = z.object({
  examinationClassId: requiredId,
  reason: text(300).default(""),
  entries: z
    .array(
      z.object({
        studentId: optionalId,
        roll: z.string().trim().min(1).max(20),
        registrationNo: z.string().trim().max(40),
        studentNameBn: text(150),
        studentNameEn: text(150),
        fatherName: text(150),
        motherName: text(150),
        sectionName: text(30),
        marks: z.record(z.string(), markValue),
      }),
    )
    .max(600),
});

export const publicationSchema = z.object({
  examinationClassId: requiredId,
  action: z.enum(["review", "publish", "unpublish", "withhold", "draft"]),
  reason: text(400).default(""),
});

export const gradingSchemeSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().trim().min(2).max(120),
    description: text(1000),
    calculatesGpa: z.boolean(),
    maxGpa: nullableDecimal(0, 10),
    optionalSubjectThreshold: nullableDecimal(0, 10),
    failIfAnySubjectFails: z.boolean(),
    overallGradeBasis: z.enum(["GPA", "PERCENTAGE"]),
    bands: z
      .array(
        z.object({
          label: z.string().trim().min(1).max(20),
          labelBn: text(20),
          minPercent: decimalField(0, 100),
          point: nullableDecimal(0, 10),
          isFail: z.boolean(),
        }),
      )
      .min(2, "Add at least two grade bands")
      .max(20),
  })
  .superRefine((v, ctx) => {
    const labels = new Set<string>();
    v.bands.forEach((b, i) => {
      if (labels.has(b.label.toUpperCase())) ctx.addIssue({ code: "custom", path: ["bands", i, "label"], message: "Duplicate label" });
      labels.add(b.label.toUpperCase());
      if (v.calculatesGpa && b.point === null) ctx.addIssue({ code: "custom", path: ["bands", i, "point"], message: "Grade point required when GPA is calculated" });
    });
    if (!v.bands.some((b) => b.isFail)) ctx.addIssue({ code: "custom", path: ["bands"], message: "Mark one band as the failing grade" });
    if (!v.bands.some((b) => b.minPercent === 0)) ctx.addIssue({ code: "custom", path: ["bands"], message: "One band must start at 0%" });
  });

export const importCreateSchema = z.object({ examinationClassId: requiredId, fileId: requiredId });
export const importOcrSchema = z.object({ importId: requiredId, pages: z.array(z.string().max(200_000)).min(1).max(60) });
export const importRowSchema = z.object({
  rowId: requiredId,
  data: z.object({
    roll: z.string().max(40),
    registrationNo: z.string().max(60),
    studentNameBn: text(150),
    studentNameEn: text(150),
    fatherName: text(150),
    motherName: text(150),
    sectionName: text(30),
    remarks: text(300),
    marks: z.record(z.string(), z.object({ obtained: z.number().nullable(), isAbsent: z.boolean(), raw: z.string().max(40) })),
  }),
});
export const importRowFlagSchema = z.object({ rowId: requiredId, skip: z.boolean().optional(), overwrite: z.boolean().optional() });
export const importCommitSchema = z.object({ importId: requiredId, confirm: z.literal(true, { error: "Confirm that you have reviewed the rows" }) });
