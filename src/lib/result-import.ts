/**
 * Result import parsing and validation (pure, unit-tested).
 *
 * Nothing in this module writes data. Parsed rows are staged for human review;
 * PDF/OCR extraction is heuristic and every PDF-derived row carries a warning
 * so incorrect extraction can never be published silently.
 */
import { isAbsentMarker } from "./grading";
import { normalizeIdentifier, toAsciiDigits } from "./utils";

export type ExamSubjectRef = { id: string; code: string; nameBn: string; nameEn: string; fullMarks: number };

export type CandidateMark = { obtained: number | null; isAbsent: boolean; raw: string };
export type Candidate = {
  roll: string;
  registrationNo: string;
  studentNameBn: string;
  studentNameEn: string;
  fatherName: string;
  motherName: string;
  sectionName: string;
  remarks: string;
  marks: Record<string, CandidateMark>;
};

export type Issue = { field: string; message: string; severity: "error" | "warning" };
export type RowStatus = "VALID" | "WARNING" | "ERROR" | "DUPLICATE";

export function emptyCandidate(): Candidate {
  return { roll: "", registrationNo: "", studentNameBn: "", studentNameEn: "", fatherName: "", motherName: "", sectionName: "", remarks: "", marks: {} };
}

export function parseMarkCell(raw: string): CandidateMark {
  const value = toAsciiDigits(raw ?? "").trim();
  if (value === "") return { obtained: null, isAbsent: false, raw: raw ?? "" };
  if (isAbsentMarker(value)) return { obtained: null, isAbsent: true, raw };
  const n = Number(value.replace(/,/g, ""));
  return { obtained: Number.isFinite(n) ? n : null, isAbsent: false, raw };
}

const BN_RANGE = /[ঀ-৿]/;

// ───────────────────────── CSV / Excel ─────────────────────────

const ALIASES = {
  roll: ["roll", "roll no", "roll number", "রোল", "রোল নং", "রোল নম্বর"],
  registrationNo: ["registration", "registration no", "reg", "reg no", "registration number", "রেজিস্ট্রেশন", "রেজি নং", "রেজিস্ট্রেশন নম্বর"],
  studentNameBn: ["name bn", "name bangla", "name (bangla)", "নাম", "শিক্ষার্থীর নাম", "নাম (বাংলা)"],
  studentNameEn: ["name", "name en", "name english", "name (english)", "student name"],
  fatherName: ["father", "father name", "father's name", "fathers name", "পিতার নাম"],
  motherName: ["mother", "mother name", "mother's name", "mothers name", "মাতার নাম"],
  sectionName: ["section", "শাখা"],
  remarks: ["remarks", "remark", "মন্তব্য"],
} as const;

const norm = (h: string) => toAsciiDigits(h).toLowerCase().normalize("NFKC").replace(/[\s_./()-]+/g, " ").trim();

export type ColumnMap = { fields: Partial<Record<keyof typeof ALIASES, number>>; subjects: Record<string, number>; unmatchedHeaders: string[] };

/** Match headings to fields and to exam subjects (by code, English or Bangla name). */
export function mapResultColumns(headers: string[], subjects: ExamSubjectRef[]): ColumnMap {
  const normalized = headers.map(norm);
  const fields: ColumnMap["fields"] = {};
  const used = new Set<number>();
  for (const [key, names] of Object.entries(ALIASES) as [keyof typeof ALIASES, readonly string[]][]) {
    const idx = normalized.findIndex((h, i) => !used.has(i) && names.map(norm).includes(h));
    if (idx >= 0) {
      fields[key] = idx;
      used.add(idx);
    }
  }
  const subjectCols: Record<string, number> = {};
  for (const s of subjects) {
    const keys = [s.code, s.nameEn, s.nameBn].filter(Boolean).map(norm);
    const idx = normalized.findIndex((h, i) => !used.has(i) && keys.includes(h));
    if (idx >= 0) {
      subjectCols[s.id] = idx;
      used.add(idx);
    }
  }
  const unmatchedHeaders = headers.filter((_, i) => !used.has(i) && headers[i].trim() !== "");
  return { fields, subjects: subjectCols, unmatchedHeaders };
}

export function candidatesFromTable(matrix: string[][], subjects: ExamSubjectRef[]): { map: ColumnMap; rows: { rawText: string; data: Candidate; confidence: number }[] } {
  const [headers, ...body] = matrix;
  const map = mapResultColumns(headers, subjects);
  const rows = body.map((cells) => {
    const get = (i: number | undefined) => (i === undefined ? "" : (cells[i] ?? "").trim());
    const c = emptyCandidate();
    c.roll = normalizeIdentifier(get(map.fields.roll));
    c.registrationNo = normalizeIdentifier(get(map.fields.registrationNo));
    c.studentNameBn = get(map.fields.studentNameBn);
    c.studentNameEn = get(map.fields.studentNameEn);
    // A single "name" column holding Bangla text belongs in the Bangla field.
    if (!c.studentNameBn && BN_RANGE.test(c.studentNameEn)) {
      c.studentNameBn = c.studentNameEn;
      c.studentNameEn = "";
    }
    c.fatherName = get(map.fields.fatherName);
    c.motherName = get(map.fields.motherName);
    c.sectionName = get(map.fields.sectionName);
    c.remarks = get(map.fields.remarks);
    for (const s of subjects) c.marks[s.id] = map.subjects[s.id] === undefined ? { obtained: null, isAbsent: false, raw: "" } : parseMarkCell(get(map.subjects[s.id]));
    return { rawText: cells.join(" | "), data: c, confidence: 1 };
  });
  return { map, rows };
}

// ───────────────────────── PDF text / OCR lines ─────────────────────────

const HEADER_WORDS = /\b(roll|reg|registration|name|subject|total|gpa|grade|result|page|sl|serial)\b|রোল|নাম|বিষয়|মোট|ফলাফল/i;

/**
 * Heuristic line parser for result sheets: each candidate line must contain a
 * roll, a registration number (6–20 digits) and marks. Marks are taken in
 * subject order. Confidence drops when the number of marks does not match.
 */
export function candidatesFromLines(lines: string[], subjects: ExamSubjectRef[]): { rawText: string; data: Candidate; confidence: number }[] {
  const out: { rawText: string; data: Candidate; confidence: number }[] = [];
  for (const original of lines) {
    const line = toAsciiDigits(original).replace(/\s+/g, " ").trim();
    if (line.length < 5) continue;
    const tokens = line.split(/\s*\|\s*|\s+/).filter(Boolean);
    const digitTokens = tokens.map((t, i) => ({ t: t.replace(/[^\d]/g, ""), i, pure: /^\d+$/.test(t) })).filter((x) => x.pure);
    const reg = digitTokens.filter((x) => x.t.length >= 6 && x.t.length <= 20).sort((a, b) => b.t.length - a.t.length)[0];
    if (!reg) continue;
    const roll = digitTokens.find((x) => x.i !== reg.i && x.t.length <= 7 && x.i < reg.i + 2);
    if (!roll) continue;
    if (HEADER_WORDS.test(line) && !/\d{6,}/.test(line)) continue;
    const after = Math.max(roll.i, reg.i) + 1;
    const nameTokens: string[] = [];
    const markTokens: string[] = [];
    const isMarkToken = (t: string) => /^\d{1,3}(\.\d{1,2})?$/.test(t) || isAbsentMarker(t);
    let i = after;
    while (i < tokens.length && !isMarkToken(tokens[i])) nameTokens.push(tokens[i++]);
    for (; i < tokens.length; i++) if (isMarkToken(tokens[i])) markTokens.push(tokens[i]);
    // Names placed before the roll (e.g. "Name Roll Reg …") are also supported.
    if (!nameTokens.length) for (let i = 0; i < Math.min(roll.i, reg.i); i++) if (!/^\d+$/.test(tokens[i])) nameTokens.push(tokens[i]);
    const c = emptyCandidate();
    c.roll = normalizeIdentifier(roll.t);
    c.registrationNo = normalizeIdentifier(reg.t);
    const name = nameTokens.filter((t) => !/^[\d.]+$/.test(t)).join(" ").trim();
    if (BN_RANGE.test(name)) c.studentNameBn = name;
    else c.studentNameEn = name;
    subjects.forEach((s, i) => {
      c.marks[s.id] = markTokens[i] !== undefined ? parseMarkCell(markTokens[i]) : { obtained: null, isAbsent: false, raw: "" };
    });
    const exact = markTokens.length === subjects.length || markTokens.length === subjects.length + 1 || markTokens.length === subjects.length + 2; // totals/GPA columns
    out.push({ rawText: original, data: c, confidence: exact ? 0.75 : 0.4 });
  }
  return out;
}

// ───────────────────────── Validation ─────────────────────────

export type ExistingResult = { registrationNo: string; roll: string; sectionName: string };
export type EnrollmentRef = { registrationNo: string | null; roll: number; sectionName: string; studentId: string };

export type ValidatedRow = { status: RowStatus; issues: Issue[]; studentId: string | null; duplicateOfExisting: boolean };

/**
 * Validate staged rows against the exam's subjects, each other (duplicates
 * inside the file) and the database (results already saved, enrolled students).
 */
export function validateCandidates(
  rows: { data: Candidate; source: "TABLE" | "PDF" | "OCR"; confidence?: number | null }[],
  subjects: ExamSubjectRef[],
  existing: ExistingResult[],
  enrollments: EnrollmentRef[],
): ValidatedRow[] {
  const regCount = new Map<string, number>();
  const rollSectionCount = new Map<string, number>();
  for (const r of rows) {
    if (r.data.registrationNo) regCount.set(r.data.registrationNo, (regCount.get(r.data.registrationNo) ?? 0) + 1);
    if (r.data.roll) rollSectionCount.set(`${r.data.sectionName.toUpperCase()}|${r.data.roll}`, (rollSectionCount.get(`${r.data.sectionName.toUpperCase()}|${r.data.roll}`) ?? 0) + 1);
  }
  const existingByReg = new Map(existing.map((e) => [e.registrationNo, e]));
  const existingRollSection = new Set(existing.map((e) => `${e.sectionName.toUpperCase()}|${e.roll}`));
  const enrolledByReg = new Map(enrollments.filter((e) => e.registrationNo).map((e) => [e.registrationNo!, e]));

  return rows.map(({ data, source, confidence }) => {
    const issues: Issue[] = [];
    const err = (field: string, message: string) => issues.push({ field, message, severity: "error" });
    const warn = (field: string, message: string) => issues.push({ field, message, severity: "warning" });

    if (!data.roll) err("roll", "Roll number is missing");
    else if (!/^[A-Z0-9/-]{1,20}$/.test(data.roll)) err("roll", "Roll number has invalid characters");
    if (!data.registrationNo) err("registrationNo", "Registration number is missing");
    else if (!/^[A-Z0-9/-]{3,40}$/.test(data.registrationNo)) err("registrationNo", "Registration number has invalid characters");
    if (!data.studentNameBn && !data.studentNameEn) warn("studentName", "Student name is missing");

    for (const s of subjects) {
      const m = data.marks[s.id];
      const label = s.nameEn || s.nameBn || s.code;
      if (!m || (m.obtained === null && !m.isAbsent)) {
        if (m && m.raw.trim() !== "") err(`marks.${s.id}`, `${label}: “${m.raw}” is not a number`);
        else err(`marks.${s.id}`, `${label}: marks missing`);
        continue;
      }
      if (m.obtained !== null && (m.obtained < 0 || m.obtained > s.fullMarks)) err(`marks.${s.id}`, `${label}: ${m.obtained} is outside 0–${s.fullMarks}`);
    }

    if (data.registrationNo && (regCount.get(data.registrationNo) ?? 0) > 1) err("registrationNo", "Registration number appears more than once in this file");
    const rs = `${data.sectionName.toUpperCase()}|${data.roll}`;
    if (data.roll && (rollSectionCount.get(rs) ?? 0) > 1) err("roll", "Roll number appears more than once in this file for the same section");

    let duplicateOfExisting = false;
    const prior = data.registrationNo ? existingByReg.get(data.registrationNo) : undefined;
    if (prior) {
      duplicateOfExisting = true;
      warn("registrationNo", "A result for this registration number already exists — choose to overwrite or skip");
      if (prior.roll !== data.roll) warn("roll", `Existing result has roll ${prior.roll}`);
    } else if (data.roll && existingRollSection.has(rs)) {
      err("roll", "Another saved result already uses this roll in the same section");
    }

    let studentId: string | null = null;
    const enrolled = data.registrationNo ? enrolledByReg.get(data.registrationNo) : undefined;
    if (enrolled) {
      studentId = enrolled.studentId;
      if (String(enrolled.roll) !== data.roll) warn("roll", `Enrollment record has roll ${enrolled.roll}`);
    } else if (enrollments.length) {
      warn("registrationNo", "No enrolled student with this registration number in this class and year");
    }

    if (source !== "TABLE") warn("source", source === "OCR" ? "Read by OCR — compare carefully with the original sheet" : "Extracted from PDF text — compare carefully with the original sheet");
    if (confidence !== undefined && confidence !== null && confidence < 0.6) warn("marks", "Low extraction confidence: the number of marks found does not match the subjects");

    const hasError = issues.some((i) => i.severity === "error");
    const status: RowStatus = hasError ? "ERROR" : duplicateOfExisting ? "DUPLICATE" : issues.length ? "WARNING" : "VALID";
    return { status, issues, studentId, duplicateOfExisting };
  });
}
