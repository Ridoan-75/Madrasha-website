import { describe, expect, it } from "vitest";
import { computeResult, gradeSubject, isAbsentMarker, truncate2, type GradingRules, type SubjectScore } from "@/lib/grading";

const BD: GradingRules = {
  calculatesGpa: true,
  maxGpa: 5,
  optionalSubjectThreshold: 2,
  failIfAnySubjectFails: true,
  overallGradeBasis: "GPA",
  bands: [
    { label: "A+", minPercent: 80, point: 5, isFail: false },
    { label: "A", minPercent: 70, point: 4, isFail: false },
    { label: "A-", minPercent: 60, point: 3.5, isFail: false },
    { label: "B", minPercent: 50, point: 3, isFail: false },
    { label: "C", minPercent: 40, point: 2, isFail: false },
    { label: "D", minPercent: 33, point: 1, isFail: false },
    { label: "F", minPercent: 0, point: 0, isFail: true },
  ],
};
const s = (obtained: number | null, extra: Partial<SubjectScore> = {}): SubjectScore => ({ fullMarks: 100, passMarks: 33, obtained, isAbsent: false, isOptional: false, includeInGpa: true, ...extra });

describe("subject grading", () => {
  it.each([
    [100, "A+", 5], [80, "A+", 5], [79, "A", 4], [70, "A", 4], [65, "A-", 3.5], [50, "B", 3], [45, "C", 2], [33, "D", 1], [32, "F", 0], [0, "F", 0],
  ])("%d marks → %s (%d)", (marks, letter, point) => {
    expect(gradeSubject(BD, s(marks))).toEqual({ letterGrade: letter, gradePoint: point, isPass: marks >= 33 });
  });

  it("uses the subject's pass marks, not only the percentage bands", () => {
    // 40/100 would be a C, but this subject requires 45 to pass.
    expect(gradeSubject(BD, s(40, { passMarks: 45 }))).toMatchObject({ letterGrade: "F", isPass: false });
  });

  it("never fails marks at or above the pass marks", () => {
    // 30/50 = 60% would normally be A-; pass marks 25 → still passes.
    expect(gradeSubject(BD, s(30, { fullMarks: 50, passMarks: 25 }))).toMatchObject({ letterGrade: "A-", isPass: true });
    // Pass marks lower than the D band: 30/100 passes with the lowest passing grade.
    expect(gradeSubject(BD, s(30, { passMarks: 25 }))).toMatchObject({ letterGrade: "D", gradePoint: 1, isPass: true });
  });

  it("grades absence as a fail", () => {
    expect(gradeSubject(BD, s(null, { isAbsent: true }))).toMatchObject({ letterGrade: "F", isPass: false });
  });

  it("leaves missing marks ungraded", () => {
    expect(gradeSubject(BD, s(null))).toEqual({ letterGrade: "", gradePoint: null, isPass: null });
  });
});

describe("result computation", () => {
  it("averages compulsory grade points", () => {
    const r = computeResult(BD, [s(85), s(72), s(55)]);
    expect(r.outcome).toBe("PASS");
    expect(r.gpa).toBe(truncate2((5 + 4 + 3) / 3));
    expect(r.letterGrade).toBe("A");
    expect(r.totalObtained).toBe(212);
    expect(r.totalFullMarks).toBe(300);
  });

  it("adds optional-subject points above the threshold and caps at the maximum", () => {
    const withOptional = computeResult(BD, [s(75), s(75), s(90, { isOptional: true })]);
    // (4 + 4 + (5 − 2)) / 2 = 5.5 → capped at 5.00
    expect(withOptional.gpa).toBe(5);
    const small = computeResult(BD, [s(65), s(55), s(45, { isOptional: true })]);
    expect(small.gpa).toBe(truncate2((3.5 + 3) / 2)); // optional C (2.00) adds nothing
  });

  it("does not fail the result when only the optional subject fails", () => {
    const r = computeResult(BD, [s(80), s(80), s(10, { isOptional: true })]);
    expect(r.outcome).toBe("PASS");
    expect(r.gpa).toBe(5);
  });

  it("fails the result and sets GPA 0 when a compulsory subject fails", () => {
    const r = computeResult(BD, [s(95), s(20)]);
    expect(r).toMatchObject({ outcome: "FAIL", gpa: 0, letterGrade: "F" });
  });

  it("truncates GPA instead of rounding up", () => {
    // (5 + 5 + 4.0 ... ) → 4.666… shown as 4.66, never 4.67
    const r = computeResult(BD, [s(90), s(90), s(75)]);
    expect(r.gpa).toBe(4.66);
  });

  it("reports absence in every subject as ABSENT", () => {
    expect(computeResult(BD, [s(null, { isAbsent: true }), s(null, { isAbsent: true })]).outcome).toBe("ABSENT");
  });

  it("reports missing marks as INCOMPLETE without a GPA", () => {
    expect(computeResult(BD, [s(80), s(null)])).toMatchObject({ outcome: "INCOMPLETE", gpa: null });
  });

  it("supports percentage-based schemes without GPA", () => {
    const division: GradingRules = { calculatesGpa: false, maxGpa: null, optionalSubjectThreshold: null, failIfAnySubjectFails: true, overallGradeBasis: "PERCENTAGE", bands: [{ label: "Mumtaz", minPercent: 80, point: null, isFail: false }, { label: "Jayyid", minPercent: 50, point: null, isFail: false }, { label: "Maqbul", minPercent: 33, point: null, isFail: false }, { label: "Rasib", minPercent: 0, point: null, isFail: true }] };
    expect(computeResult(division, [s(85), s(77)])).toMatchObject({ gpa: null, letterGrade: "Mumtaz", percentage: 81, outcome: "PASS" });
  });
});

describe("absent markers", () => {
  it.each(["AB", "ab", "Abs", "absent", "অনুপস্থিত"])("recognises %s", (v) => expect(isAbsentMarker(v)).toBe(true));
  it.each(["A", "85", "", "B+"])("does not treat %s as absent", (v) => expect(isAbsentMarker(v)).toBe(false));
});
