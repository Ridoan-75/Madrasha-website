import { describe, expect, it } from "vitest";
import { formatDateTime, formatDigits, fromDateTimeLocalValue, toDateTimeLocalValue } from "@/lib/i18n/format";
import { pick } from "@/lib/i18n/config";
import { ALL_PERMISSIONS, SYSTEM_ROLES } from "@/lib/permissions";
import { normalizeIdentifier, sanitizeHref, slugify, toAsciiDigits } from "@/lib/utils";
import { sanitizeRichText } from "@/server/security/sanitize";
import { contactSchema, resultSearchSchema } from "@/validation/public";
import { passwordSchema } from "@/validation/password";

describe("identifiers & text", () => {
  it("normalises roll / registration input", () => {
    expect(normalizeIdentifier(" ২০২৬ ৯০০১ ")).toBe("20269001");
    expect(normalizeIdentifier("ab-12")).toBe("AB-12");
    expect(toAsciiDigits("٣٤")).toBe("34");
  });
  it("creates readable slugs, keeping Bangla", () => {
    expect(slugify("Annual Exam 2026!")).toBe("annual-exam-2026");
    expect(slugify("ভর্তি বিজ্ঞপ্তি")).toBe("ভর্তি-বিজ্ঞপ্তি");
  });
  it("falls back to the other language", () => {
    expect(pick("en", "বাংলা", "")).toBe("বাংলা");
    expect(pick("bn", "", "English")).toBe("English");
  });
  it("formats Bangla digits and times", () => {
    expect(formatDigits("2026", "bn")).toBe("২০২৬");
    expect(formatDateTime("2026-12-16T14:30:00Z", "bn", { hour: "numeric", minute: "2-digit" })).toMatch(/অপরাহ্ণ/);
  });
  it("round-trips Bangladesh local time", () => {
    const d = fromDateTimeLocalValue("2026-03-26T10:00");
    expect(d?.toISOString()).toBe("2026-03-26T04:00:00.000Z");
    expect(toDateTimeLocalValue(d)).toBe("2026-03-26T10:00");
  });
});

describe("XSS defences", () => {
  it("strips scripts, event handlers and javascript: links from rich text", () => {
    const html = sanitizeRichText('<p onclick="x()">Hi<script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">x</a><a href="https://example.com">ok</a></p>');
    expect(html).not.toMatch(/script|onclick|onerror|javascript:|<img/i);
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
  });
  it("only allows safe link targets", () => {
    expect(sanitizeHref("javascript:alert(1)")).toBe("");
    expect(sanitizeHref("//evil.example")).toBe("");
    expect(sanitizeHref("/notices")).toBe("/notices");
    expect(sanitizeHref("https://example.com/a")).toBe("https://example.com/a");
  });
});

describe("public input validation", () => {
  it("rejects injection-style roll/registration values", () => {
    const base = { yearId: "y", examId: "e", classId: "c" };
    expect(resultSearchSchema.safeParse({ ...base, roll: "1' OR '1'='1", registration: "123" }).success).toBe(false);
    expect(resultSearchSchema.safeParse({ ...base, roll: "<script>", registration: "123" }).success).toBe(false);
    expect(resultSearchSchema.safeParse({ ...base, roll: "১২", registration: "2026-9001" }).success).toBe(true);
  });
  it("requires a way to reply on the contact form and rejects filled honeypots", () => {
    const msg = { name: "Visitor", subject: "Hello", message: "A message long enough." };
    expect(contactSchema.safeParse({ ...msg }).success).toBe(false);
    expect(contactSchema.safeParse({ ...msg, phone: "01700000000" }).success).toBe(true);
    expect(contactSchema.safeParse({ ...msg, phone: "01700000000", website: "spam" }).success).toBe(false);
  });
  it("enforces a strong password policy", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("aaaaaaaaaaaa1").success).toBe(false); // repetitive
    expect(passwordSchema.safeParse("correct-horse-42").success).toBe(true);
  });
});

describe("role definitions", () => {
  const has = (role: keyof typeof SYSTEM_ROLES, p: string) => (SYSTEM_ROLES[role].permissions as readonly string[]).includes(p);
  it("gives the Super Admin every permission", () => expect(SYSTEM_ROLES.SUPER_ADMIN.permissions).toEqual(ALL_PERMISSIONS));
  it("keeps editors away from security, results and student records", () => {
    for (const p of ["users.manage", "roles.manage", "settings.manage", "results.manage", "results.publish", "students.view"]) expect(has("EDITOR", p)).toBe(false);
    expect(has("EDITOR", "notices.manage")).toBe(true);
  });
  it("lets result managers manage results but not staff accounts", () => {
    expect(has("RESULT_MANAGER", "results.publish")).toBe(true);
    expect(has("RESULT_MANAGER", "users.manage")).toBe(false);
  });
  it("lets academic managers manage classes and routines", () => {
    expect(has("ACADEMIC_MANAGER", "academics.manage")).toBe(true);
    expect(has("ACADEMIC_MANAGER", "results.publish")).toBe(false);
  });
  it("does not give ordinary admins account management", () => expect(has("ADMIN", "users.manage")).toBe(false));
});
