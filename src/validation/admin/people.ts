import { z } from "zod";
import { normalizeIdentifier } from "@/lib/utils";
import { dateInput, optionalId, requiredId, text } from "./common";

const order = z.union([z.number(), z.string()]).transform((v) => Number(v) || 0);
const phone = z
  .string()
  .trim()
  .max(30)
  .refine((v) => v === "" || /^[+0-9০-৯\s()-]{5,30}$/.test(v), "Invalid phone number");
const email = z.union([z.literal(""), z.email().max(150)]);
const gender = z.union([z.literal(""), z.enum(["MALE", "FEMALE"])]).transform((v) => (v === "" ? null : v));

export const employeeSchema = z
  .object({
    id: z.string().optional(),
    type: z.enum(["TEACHER", "STAFF"]),
    employeeCode: text(40),
    nameBn: text(150),
    nameEn: text(150),
    designationBn: text(150),
    designationEn: text(150),
    departmentId: optionalId,
    qualificationBn: text(300),
    qualificationEn: text(300),
    bioBn: text(1500),
    bioEn: text(1500),
    photoId: optionalId,
    phone,
    email,
    joiningDate: dateInput,
    status: z.enum(["ACTIVE", "ON_LEAVE", "RESIGNED", "RETIRED"]),
    isPublic: z.boolean(),
    showPhone: z.boolean(),
    showEmail: z.boolean(),
    sortOrder: order,
    gender,
    address: text(400),
  })
  .refine((v) => v.nameBn.trim() || v.nameEn.trim(), { path: ["nameBn"], message: "Enter a name" });

const roll = z.union([z.number(), z.string()]).transform((v) => Number(String(v).trim() === "" ? NaN : normalizeIdentifier(String(v)))).pipe(z.number({ error: "Enter a roll number" }).int().min(1).max(999_999));
const registration = z.string().trim().max(40).transform((v) => normalizeIdentifier(v));

export const studentSchema = z
  .object({
    id: z.string().optional(),
    studentCode: z.string().trim().max(30).transform((v) => v.toUpperCase()),
    nameBn: text(150),
    nameEn: text(150),
    gender,
    dateOfBirth: dateInput,
    birthRegNo: text(20),
    fatherNameBn: text(150),
    fatherNameEn: text(150),
    motherNameBn: text(150),
    motherNameEn: text(150),
    bloodGroup: z.union([z.literal(""), z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"])]),
    phone,
    email,
    presentAddress: text(400),
    permanentAddress: text(400),
    photoId: optionalId,
    admissionDate: dateInput,
    status: z.enum(["ACTIVE", "INACTIVE", "GRADUATED", "TRANSFERRED", "DROPPED"]),
    notes: text(1000),
  })
  .refine((v) => v.nameBn.trim() || v.nameEn.trim(), { path: ["nameBn"], message: "Enter the student's name" });

export const enrollmentSchema = z.object({
  id: z.string().optional(),
  studentId: requiredId,
  academicYearId: requiredId,
  sectionId: requiredId,
  roll,
  registrationNo: registration,
  status: z.enum(["ACTIVE", "PROMOTED", "COMPLETED", "LEFT"]),
});

export const newStudentSchema = z.object({
  student: studentSchema,
  enrollment: z.object({ academicYearId: requiredId, sectionId: requiredId, roll, registrationNo: registration }),
  guardian: z.object({ name: text(150), relation: text(60), phone, email }),
});

export const guardianSchema = z.object({
  id: z.string().optional(),
  studentId: requiredId,
  name: z.string().trim().min(2, "Enter a name").max(150),
  relation: z.string().trim().min(2).max(60),
  phone,
  email,
  occupation: text(150),
  address: text(400),
  isPrimary: z.boolean(),
});
