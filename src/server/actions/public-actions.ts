"use server";

import { randomInt } from "node:crypto";
import type { MarksheetData } from "@/lib/marksheet";
import { admissionApplicationSchema, contactSchema, resultSearchSchema } from "@/validation/public";
import { db } from "@/server/db";
import { lookupPublishedResult } from "@/server/results/lookup";
import { rateLimitAll } from "@/server/security/rate-limit";
import { requestContext } from "@/server/security/request";
import { sanitizePlainText } from "@/server/security/sanitize";
import { verifyHumanToken } from "@/server/security/turnstile";
import { storeFile } from "@/server/storage/media";
import { ActionError } from "@/server/action";

// ───────────────────────── Result search ─────────────────────────

export type ResultSearchState =
  | { status: "idle" }
  | { status: "found"; data: MarksheetData }
  | { status: "error"; code: "not_found" | "rate_limited" | "invalid" | "disabled" | "captcha" | "server" };

/**
 * Public result lookup. Requires the exact examination, year, class, roll and
 * registration combination. Every failure returns the same generic message so
 * the response never reveals whether a roll or registration number exists.
 */
export async function searchResultAction(_prev: ResultSearchState, formData: FormData): Promise<ResultSearchState> {
  try {
    const parsed = resultSearchSchema.safeParse({
      yearId: formData.get("yearId"),
      examId: formData.get("examId"),
      classId: formData.get("classId"),
      roll: formData.get("roll"),
      registration: formData.get("registration"),
      turnstile: formData.get("cf-turnstile-response") ?? undefined,
    });
    if (!parsed.success) return { status: "error", code: "invalid" };
    const input = parsed.data;

    const settings = await db.institutionSettings.findUnique({ where: { id: "default" }, select: { resultSearchEnabled: true } });
    if (settings && !settings.resultSearchEnabled) return { status: "error", code: "disabled" };

    const ctx = await requestContext();
    const allowed = await rateLimitAll([
      ["result-ip-10m", ctx.ip, 30, 600],
      ["result-ip-day", ctx.ip, 300, 86_400],
      // Caps guessing registration numbers for one roll, even from many IPs.
      ["result-target-1h", `${input.examId}:${input.classId}:${input.roll}`, 12, 3_600],
    ]);
    if (!allowed) return { status: "error", code: "rate_limited" };

    if (!(await verifyHumanToken(input.turnstile, ctx.ip))) return { status: "error", code: "captcha" };

    const data = await lookupPublishedResult(input);
    if (!data) return { status: "error", code: "not_found" };
    return { status: "found", data };
  } catch (error) {
    console.error("[result-search] failed", error instanceof Error ? error.message : error);
    return { status: "error", code: "server" };
  }
}

// ───────────────────────── Contact form ─────────────────────────

export type FormState = { status: "idle" | "success" | "error"; code?: string; fieldErrors?: Record<string, string>; reference?: string };

function fieldErrorsOf(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? "form");
    if (!out[key]) out[key] = i.message;
  }
  return out;
}

export async function submitContactAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const parsed = contactSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email") ?? "",
      phone: formData.get("phone") ?? "",
      subject: formData.get("subject"),
      message: formData.get("message"),
      website: formData.get("website") ?? "",
      turnstile: formData.get("cf-turnstile-response") ?? undefined,
    });
    if (!parsed.success) {
      // A filled honeypot means a bot: pretend success, store nothing.
      if (String(formData.get("website") ?? "").length > 0) return { status: "success" };
      return { status: "error", code: "invalid", fieldErrors: fieldErrorsOf(parsed.error.issues) };
    }
    const settings = await db.institutionSettings.findUnique({ where: { id: "default" }, select: { contactFormEnabled: true } });
    if (settings && !settings.contactFormEnabled) return { status: "error", code: "disabled" };

    const ctx = await requestContext();
    if (!(await rateLimitAll([["contact-ip-1h", ctx.ip, 5, 3_600], ["contact-ip-day", ctx.ip, 15, 86_400]]))) {
      return { status: "error", code: "rate_limited" };
    }
    if (!(await verifyHumanToken(parsed.data.turnstile, ctx.ip))) return { status: "error", code: "captcha" };

    await db.contactMessage.create({
      data: {
        name: sanitizePlainText(parsed.data.name),
        email: parsed.data.email,
        phone: parsed.data.phone,
        subject: sanitizePlainText(parsed.data.subject),
        message: sanitizePlainText(parsed.data.message),
        ipHash: ctx.ipHash,
      },
    });
    return { status: "success" };
  } catch (error) {
    console.error("[contact] failed", error instanceof Error ? error.message : error);
    return { status: "error", code: "server" };
  }
}

// ───────────────────────── Admission application ─────────────────────────

const MAX_PUBLIC_FILE_MB = 1;
const MAX_DOCUMENTS = 3;

function applicationNumber(year: string) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join("");
  return `ADM-${year}-${code}`;
}

export async function submitAdmissionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const raw = Object.fromEntries(
      [
        "sessionId", "classId", "applicantNameBn", "applicantNameEn", "dateOfBirth", "gender", "birthRegNo",
        "fatherName", "motherName", "guardianName", "guardianRelation", "guardianPhone", "guardianEmail",
        "presentAddress", "previousInstitution", "previousClass", "previousResult", "additionalInfo", "consent", "website",
      ].map((k) => [k, formData.get(k) ?? undefined]),
    );
    const parsed = admissionApplicationSchema.safeParse({ ...raw, turnstile: formData.get("cf-turnstile-response") ?? undefined });
    if (!parsed.success) {
      if (String(formData.get("website") ?? "").length > 0) return { status: "success", reference: "" };
      return { status: "error", code: "invalid", fieldErrors: fieldErrorsOf(parsed.error.issues) };
    }
    const input = parsed.data;

    const ctx = await requestContext();
    if (!(await rateLimitAll([["admission-ip-1h", ctx.ip, 4, 3_600], ["admission-ip-day", ctx.ip, 12, 86_400]]))) {
      return { status: "error", code: "rate_limited" };
    }
    if (!(await verifyHumanToken(input.turnstile, ctx.ip))) return { status: "error", code: "captcha" };

    const [settings, session] = await Promise.all([
      db.institutionSettings.findUnique({ where: { id: "default" }, select: { admissionFormEnabled: true } }),
      db.admissionSession.findFirst({
        where: { id: input.sessionId, status: "PUBLISHED", acceptOnlineApplications: true },
        include: { classes: true, academicYear: true },
      }),
    ]);
    const now = new Date();
    const windowOpen = session && (!session.applicationOpensAt || session.applicationOpensAt <= now) && (!session.applicationClosesAt || session.applicationClosesAt > now);
    if (!settings?.admissionFormEnabled || !session || !windowOpen) return { status: "error", code: "closed" };
    if (!session.classes.some((c) => c.classId === input.classId)) {
      return { status: "error", code: "invalid", fieldErrors: { classId: "invalid-class" } };
    }

    const photo = formData.get("photo");
    const documents = formData.getAll("documents").filter((f): f is File => f instanceof File && f.size > 0);
    if (documents.length > MAX_DOCUMENTS) return { status: "error", code: "invalid", fieldErrors: { documents: "too-many" } };

    let photoId: string | null = null;
    const docIds: { id: string; label: string }[] = [];
    try {
      if (photo instanceof File && photo.size > 0) {
        const asset = await storeFile({ buffer: Buffer.from(await photo.arrayBuffer()), originalName: photo.name, purpose: "admission-photo", maxMb: MAX_PUBLIC_FILE_MB });
        photoId = asset.id;
      }
      for (const doc of documents) {
        const asset = await storeFile({ buffer: Buffer.from(await doc.arrayBuffer()), originalName: doc.name, purpose: "admission-document", maxMb: MAX_PUBLIC_FILE_MB });
        docIds.push({ id: asset.id, label: asset.originalName });
      }
    } catch (error) {
      if (error instanceof ActionError) return { status: "error", code: "file", fieldErrors: { documents: error.message } };
      throw error;
    }

    const year = session.academicYear?.name.replace(/\D/g, "").slice(0, 4) || String(now.getFullYear());
    let applicationNo = applicationNumber(year);
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!(await db.admissionApplication.findUnique({ where: { applicationNo }, select: { id: true } }))) break;
      applicationNo = applicationNumber(year);
    }

    await db.admissionApplication.create({
      data: {
        applicationNo,
        sessionId: session.id,
        classId: input.classId,
        applicantNameBn: sanitizePlainText(input.applicantNameBn),
        applicantNameEn: sanitizePlainText(input.applicantNameEn),
        dateOfBirth: new Date(`${input.dateOfBirth}T00:00:00.000Z`),
        gender: input.gender,
        birthRegNo: input.birthRegNo,
        fatherName: sanitizePlainText(input.fatherName),
        motherName: sanitizePlainText(input.motherName),
        guardianName: sanitizePlainText(input.guardianName),
        guardianRelation: sanitizePlainText(input.guardianRelation),
        guardianPhone: input.guardianPhone,
        guardianEmail: input.guardianEmail,
        presentAddress: sanitizePlainText(input.presentAddress),
        previousInstitution: sanitizePlainText(input.previousInstitution),
        previousClass: sanitizePlainText(input.previousClass),
        previousResult: sanitizePlainText(input.previousResult),
        additionalInfo: sanitizePlainText(input.additionalInfo),
        photoId,
        ipHash: ctx.ipHash,
        documents: { create: docIds.map((d) => ({ mediaId: d.id, label: d.label })) },
      },
    });
    return { status: "success", reference: applicationNo };
  } catch (error) {
    console.error("[admission] failed", error instanceof Error ? error.message : error);
    return { status: "error", code: "server" };
  }
}
