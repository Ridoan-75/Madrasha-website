import { z } from "zod";
import { normalizeIdentifier } from "@/lib/utils";

const id = z.string().trim().min(1).max(64);
const identifier = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .transform((v) => normalizeIdentifier(v))
    .refine((v) => /^[A-Z0-9/-]{1,40}$/.test(v), "Invalid characters");

export const resultSearchSchema = z.object({
  yearId: id,
  examId: id,
  classId: id,
  roll: identifier(20),
  registration: identifier(40),
  turnstile: z.string().max(4096).optional(),
});

export const contactSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.union([z.literal(""), z.email().max(150)]).default(""),
    phone: z
      .string()
      .trim()
      .max(20)
      .default("")
      .refine((v) => v === "" || /^[+0-9০-৯\s-]{6,20}$/.test(v), "Invalid phone number"),
    subject: z.string().trim().min(2).max(150),
    message: z.string().trim().min(10).max(3000),
    website: z.string().max(0).optional(), // honeypot — must stay empty
    turnstile: z.string().max(4096).optional(),
  })
  .refine((v) => v.email !== "" || v.phone !== "", { path: ["email"], message: "contact-required" });

export const bdMobile = z
  .string()
  .trim()
  .transform((v) => normalizeIdentifier(v).replace(/^\+?88/, ""))
  .refine((v) => /^01[3-9]\d{8}$/.test(v), "Enter a valid Bangladeshi mobile number (01XXXXXXXXX)");

export const admissionApplicationSchema = z.object({
  sessionId: id,
  classId: id,
  applicantNameBn: z.string().trim().max(120).default(""),
  applicantNameEn: z.string().trim().min(2).max(120),
  dateOfBirth: z.iso.date().refine((v) => v <= new Date().toISOString().slice(0, 10) && v >= "1990-01-01", "Enter a valid date of birth"),
  gender: z.enum(["MALE", "FEMALE"]),
  birthRegNo: z
    .string()
    .trim()
    .max(20)
    .default("")
    .transform((v) => normalizeIdentifier(v))
    .refine((v) => v === "" || /^\d{17}$/.test(v), "Birth registration numbers have 17 digits"),
  fatherName: z.string().trim().min(2).max(120),
  motherName: z.string().trim().min(2).max(120),
  guardianName: z.string().trim().min(2).max(120),
  guardianRelation: z.string().trim().min(2).max(60),
  guardianPhone: bdMobile,
  guardianEmail: z.union([z.literal(""), z.email().max(150)]).default(""),
  presentAddress: z.string().trim().min(5).max(400),
  previousInstitution: z.string().trim().max(200).default(""),
  previousClass: z.string().trim().max(60).default(""),
  previousResult: z.string().trim().max(60).default(""),
  additionalInfo: z.string().trim().max(1000).default(""),
  consent: z.literal("on"),
  website: z.string().max(0).optional(),
  turnstile: z.string().max(4096).optional(),
});
