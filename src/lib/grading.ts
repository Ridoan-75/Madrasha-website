/**
 * Result calculation engine — pure functions, no I/O.
 *
 * Grading rules are data (GradingScheme + GradeBand rows), not code, because
 * madrasa examinations do not all use identical rules. The engine applies:
 *   • subject grade from the percentage band, forced to the fail band when the
 *     obtained marks are below the subject's pass marks or the student was absent
 *   • GPA = average grade point of compulsory GPA subjects, plus the points of an
 *     optional subject above the scheme's threshold, capped at the maximum
 *   • GPA is truncated (never rounded up) to two decimals
 *   • when failIfAnySubjectFails is set, failing any compulsory subject fails the
 *     result and the GPA becomes 0.00
 */

export type GradeBandRule = { label: string; minPercent: number; point: number | null; isFail: boolean };

export type GradingRules = {
  calculatesGpa: boolean;
  maxGpa: number | null;
  optionalSubjectThreshold: number | null;
  failIfAnySubjectFails: boolean;
  overallGradeBasis: "GPA" | "PERCENTAGE";
  bands: GradeBandRule[];
};

export type SubjectScore = {
  fullMarks: number;
  passMarks: number;
  obtained: number | null;
  isAbsent: boolean;
  isOptional: boolean;
  includeInGpa: boolean;
};

export type SubjectOutcome = { letterGrade: string; gradePoint: number | null; isPass: boolean | null };

export type ResultOutcomeCode = "PASS" | "FAIL" | "ABSENT" | "INCOMPLETE";

export type ComputedResult = {
  subjects: SubjectOutcome[];
  totalObtained: number | null;
  totalFullMarks: number;
  percentage: number | null;
  gpa: number | null;
  letterGrade: string;
  outcome: ResultOutcomeCode;
};

export function truncate2(value: number): number {
  return Math.floor(value * 100 + 1e-9) / 100;
}

function sortedBands(rules: GradingRules) {
  return [...rules.bands].sort((a, b) => b.minPercent - a.minPercent);
}

export function failBand(rules: GradingRules): GradeBandRule | undefined {
  return rules.bands.find((b) => b.isFail) ?? [...rules.bands].sort((a, b) => a.minPercent - b.minPercent)[0];
}

export function bandForPercent(rules: GradingRules, percent: number): GradeBandRule | undefined {
  return sortedBands(rules).find((b) => percent + 1e-9 >= b.minPercent);
}

/** Letter grade for a GPA: the band with the highest point not above the GPA. */
export function bandForGpa(rules: GradingRules, gpa: number): GradeBandRule | undefined {
  return rules.bands
    .filter((b) => b.point !== null)
    .sort((a, b) => (b.point ?? 0) - (a.point ?? 0))
    .find((b) => gpa + 1e-9 >= (b.point ?? 0));
}

export function gradeSubject(rules: GradingRules, s: SubjectScore): SubjectOutcome {
  if (s.isAbsent) {
    const f = failBand(rules);
    return { letterGrade: f?.label ?? "F", gradePoint: f?.point ?? 0, isPass: false };
  }
  if (s.obtained === null || Number.isNaN(s.obtained)) return { letterGrade: "", gradePoint: null, isPass: null };
  if (s.fullMarks <= 0) return { letterGrade: "", gradePoint: null, isPass: null };
  const percent = (s.obtained / s.fullMarks) * 100;
  const passed = s.obtained + 1e-9 >= s.passMarks;
  const band = passed ? bandForPercent(rules, percent) : failBand(rules);
  // A band can never award a pass grade below the subject's pass marks, and a
  // failing band never applies to marks at or above the pass marks.
  if (!band) return { letterGrade: "", gradePoint: null, isPass: passed };
  if (passed && band.isFail) {
    const lowestPass = [...rules.bands].filter((b) => !b.isFail).sort((a, b) => a.minPercent - b.minPercent)[0];
    return { letterGrade: lowestPass?.label ?? band.label, gradePoint: lowestPass?.point ?? band.point, isPass: true };
  }
  return { letterGrade: band.label, gradePoint: band.point, isPass: passed };
}

export function computeResult(rules: GradingRules, subjects: SubjectScore[]): ComputedResult {
  const graded = subjects.map((s) => gradeSubject(rules, s));
  const totalFullMarks = subjects.reduce((a, s) => a + s.fullMarks, 0);
  const allAbsent = subjects.length > 0 && subjects.every((s) => s.isAbsent);
  const incomplete = subjects.some((s, i) => !s.isAbsent && graded[i].isPass === null);
  const totalObtained = incomplete ? null : subjects.reduce((a, s) => a + (s.isAbsent ? 0 : (s.obtained ?? 0)), 0);
  const percentage = totalObtained === null || totalFullMarks === 0 ? null : Math.round((totalObtained / totalFullMarks) * 10000) / 100;
  const fail = failBand(rules);

  if (subjects.length === 0) return { subjects: graded, totalObtained: null, totalFullMarks: 0, percentage: null, gpa: null, letterGrade: "", outcome: "INCOMPLETE" };
  if (allAbsent) return { subjects: graded, totalObtained: 0, totalFullMarks, percentage: 0, gpa: rules.calculatesGpa ? 0 : null, letterGrade: fail?.label ?? "F", outcome: "ABSENT" };
  if (incomplete) return { subjects: graded, totalObtained: null, totalFullMarks, percentage: null, gpa: null, letterGrade: "", outcome: "INCOMPLETE" };

  const compulsoryFailed = subjects.some((s, i) => !s.isOptional && graded[i].isPass === false);
  const failed = rules.failIfAnySubjectFails ? compulsoryFailed : false;

  let gpa: number | null = null;
  if (rules.calculatesGpa) {
    const compulsory = subjects.map((s, i) => ({ s, g: graded[i] })).filter(({ s }) => !s.isOptional && s.includeInGpa);
    const optional = subjects.map((s, i) => ({ s, g: graded[i] })).filter(({ s }) => s.isOptional && s.includeInGpa);
    if (compulsory.length) {
      const sum = compulsory.reduce((a, { g }) => a + (g.gradePoint ?? 0), 0);
      const threshold = rules.optionalSubjectThreshold ?? 0;
      const bonus = optional.reduce((a, { g }) => a + Math.max(0, (g.gradePoint ?? 0) - threshold), 0);
      const raw = (sum + bonus) / compulsory.length;
      gpa = truncate2(Math.min(rules.maxGpa ?? raw, raw));
    }
    if (failed) gpa = 0;
  }

  let letterGrade = "";
  if (failed) letterGrade = fail?.label ?? "F";
  else if (rules.overallGradeBasis === "GPA" && gpa !== null) letterGrade = bandForGpa(rules, gpa)?.label ?? "";
  else if (percentage !== null) letterGrade = bandForPercent(rules, percentage)?.label ?? "";

  return { subjects: graded, totalObtained, totalFullMarks, percentage, gpa, letterGrade, outcome: failed ? "FAIL" : "PASS" };
}

/** Recognise "absent" markers in imported cells (English and Bangla). */
export function isAbsentMarker(value: string): boolean {
  return /^(ab|abs|absent|অনুপস্থিত|অনু\.?)$/i.test(value.trim());
}
