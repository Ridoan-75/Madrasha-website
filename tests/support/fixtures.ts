import { db } from "@/server/db";
import type { AuthUser } from "@/server/auth/guard";
import { ALL_PERMISSIONS, type PermissionKey } from "@/lib/permissions";

let counter = 0;
export const uid = (p = "t") => `${p}${Date.now().toString(36)}${(counter++).toString(36)}`;

export const TEST_USER_ID = "00000000-0000-7000-8000-00000000test";

/** Audit records reference a real user row. */
export async function ensureTestUser() {
  await db.user.upsert({ where: { id: TEST_USER_ID }, update: {}, create: { id: TEST_USER_ID, email: "tester@example.com", name: "Tester", passwordHash: "x" } });
}

export function fakeUser(permissions: PermissionKey[] = ALL_PERMISSIONS, overrides: Partial<AuthUser> = {}): AuthUser {
  return { id: overrides.id ?? TEST_USER_ID, email: "tester@example.com", name: "Tester", roleKeys: [], roleNames: ["Test"], permissions, isSuperAdmin: false, mustChangePassword: false, ...overrides };
}

/** An examination class with subjects and a verified BD-style grading scheme. */
export async function examClassFixture(opts: { published?: boolean; verified?: boolean } = {}) {
  const tag = uid();
  const year = await db.academicYear.create({ data: { name: `Y-${tag}`, startsOn: new Date("2026-01-01"), endsOn: new Date("2026-12-31") } });
  const klass = await db.class.create({ data: { code: `C-${tag}`.toUpperCase(), nameEn: `Class ${tag}`, sections: { create: { name: "A" } } }, include: { sections: true } });
  const other = await db.class.create({ data: { code: `O-${tag}`.toUpperCase(), nameEn: `Other ${tag}`, sections: { create: { name: "A" } } } });
  const scheme = await db.gradingScheme.create({
    data: {
      name: `Scheme ${tag}`, calculatesGpa: true, maxGpa: 5, optionalSubjectThreshold: 2, failIfAnySubjectFails: true, overallGradeBasis: "GPA", isVerified: opts.verified ?? true,
      bands: { create: [{ label: "A+", minPercent: 80, point: 5, sortOrder: 0 }, { label: "A", minPercent: 70, point: 4, sortOrder: 1 }, { label: "B", minPercent: 50, point: 3, sortOrder: 2 }, { label: "D", minPercent: 33, point: 1, sortOrder: 3 }, { label: "F", minPercent: 0, point: 0, isFail: true, sortOrder: 4 }] },
    },
  });
  const exam = await db.examination.create({ data: { nameEn: `Exam ${tag}`, academicYearId: year.id } });
  const ec = await db.examinationClass.create({ data: { examinationId: exam.id, classId: klass.id, gradingSchemeId: scheme.id, publicationStatus: opts.published ? "PUBLISHED" : "DRAFT", publishedAt: opts.published ? new Date() : null } });
  const otherEc = await db.examinationClass.create({ data: { examinationId: exam.id, classId: other.id, gradingSchemeId: scheme.id, publicationStatus: "PUBLISHED", publishedAt: new Date() } });
  const subjects = [];
  for (const [i, code] of ["QUR", "BAN", "MATH"].entries()) {
    subjects.push(await db.examinationSubject.create({ data: { examinationClassId: ec.id, nameEn: code, code, fullMarks: 100, passMarks: 33, sortOrder: i } }));
    await db.examinationSubject.create({ data: { examinationClassId: otherEc.id, nameEn: code, code, fullMarks: 100, passMarks: 33, sortOrder: i } });
  }
  return { tag, year, klass, other, scheme, exam, ec, otherEc, subjects, section: klass.sections[0] };
}

export async function addResult(ecId: string, subjects: { id: string }[], roll: string, reg: string, marks = [80, 75, 60]) {
  return db.studentResult.create({
    data: { examinationClassId: ecId, roll, registrationNo: reg, studentNameEn: `Student ${roll}`, outcome: "PASS", gpa: 4, letterGrade: "A", totalObtained: marks.reduce((a, b) => a + b, 0), totalFullMarks: 300, marks: { create: subjects.map((s, i) => ({ examSubjectId: s.id, obtained: marks[i], letterGrade: "A", gradePoint: 4, isPass: true })) } },
  });
}
