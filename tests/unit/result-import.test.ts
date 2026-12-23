import { describe, expect, it } from "vitest";
import { candidatesFromLines, candidatesFromTable, mapResultColumns, parseMarkCell, validateCandidates, type ExamSubjectRef } from "@/lib/result-import";

const subjects: ExamSubjectRef[] = [
  { id: "s-qur", code: "QUR", nameBn: "কুরআন", nameEn: "Quran", fullMarks: 100 },
  { id: "s-ban", code: "BAN", nameBn: "বাংলা", nameEn: "Bangla", fullMarks: 100 },
  { id: "s-math", code: "MATH", nameBn: "গণিত", nameEn: "Mathematics", fullMarks: 100 },
];

describe("column mapping", () => {
  it("matches English, Bangla and subject-code headings", () => {
    const map = mapResultColumns(["রোল", "Registration No", "নাম", "QUR", "বাংলা", "Mathematics", "Unknown"], subjects);
    expect(map.fields).toMatchObject({ roll: 0, registrationNo: 1, studentNameBn: 2 });
    expect(map.subjects).toEqual({ "s-qur": 3, "s-ban": 4, "s-math": 5 });
    expect(map.unmatchedHeaders).toEqual(["Unknown"]);
  });
});

describe("mark cells", () => {
  it("parses Bengali digits, absent markers and blanks", () => {
    expect(parseMarkCell("৮৫")).toMatchObject({ obtained: 85, isAbsent: false });
    expect(parseMarkCell("AB")).toMatchObject({ obtained: null, isAbsent: true });
    expect(parseMarkCell("")).toMatchObject({ obtained: null, isAbsent: false });
    expect(parseMarkCell("abc")).toMatchObject({ obtained: null, isAbsent: false, raw: "abc" });
  });
});

describe("table import", () => {
  const matrix = [
    ["roll", "registration", "name", "QUR", "BAN", "MATH"],
    ["1", "2026 9001", "Abdullah", "80", "75", "60"],
    ["2", "20269002", "আহমদ", "AB", "70", "55"],
    ["2", "20269003", "Umar", "70", "150", "x"],
    ["4", "20269002", "Duplicate reg", "50", "50", "50"],
  ];
  const { rows } = candidatesFromTable(matrix, subjects);

  it("normalises identifiers and puts Bangla names in the Bangla field", () => {
    expect(rows[0].data.registrationNo).toBe("20269001");
    expect(rows[1].data.studentNameBn).toBe("আহমদ");
    expect(rows[1].data.marks["s-qur"].isAbsent).toBe(true);
  });

  it("flags out-of-range marks, non-numbers and duplicates inside the file", () => {
    const v = validateCandidates(rows.map((r) => ({ data: r.data, source: "TABLE" as const })), subjects, [], []);
    expect(v[0].status).toBe("VALID");
    expect(v[1].status).toBe("ERROR"); // registration 20269002 appears twice
    expect(v[2].issues.map((i) => i.message).join(" ")).toMatch(/outside 0–100/);
    expect(v[2].issues.map((i) => i.message).join(" ")).toMatch(/not a number/);
    expect(v[2].status).toBe("ERROR"); // roll 2 also repeated in the same section
    expect(v[3].status).toBe("ERROR");
  });

  it("detects results that already exist in the database", () => {
    const v = validateCandidates([{ data: rows[0].data, source: "TABLE" }], subjects, [{ registrationNo: "20269001", roll: "1", sectionName: "" }], []);
    expect(v[0].status).toBe("DUPLICATE");
    expect(v[0].duplicateOfExisting).toBe(true);
  });

  it("links enrolled students and warns about roll mismatches", () => {
    const v = validateCandidates([{ data: rows[0].data, source: "TABLE" }], subjects, [], [{ registrationNo: "20269001", roll: 9, sectionName: "A", studentId: "stu-1" }]);
    expect(v[0].studentId).toBe("stu-1");
    expect(v[0].status).toBe("WARNING");
  });
});

describe("PDF / OCR line import", () => {
  const lines = [
    "Roll Registration Name Quran Bangla Math Total GPA", // header, ignored
    "1 | 20269001 | Abdullah Haque | 80 | 75 | 60 | 215 | 4.00",
    "২ ২০২৬৯০০২ আহমদ হক ৭০ AB ৫৫",
    "Page 1 of 2",
    "3 20269003 Umar 70 65", // one mark missing
  ];
  const rows = candidatesFromLines(lines, subjects);

  it("recognises rows with roll, registration and marks", () => {
    expect(rows).toHaveLength(3);
    expect(rows[0].data).toMatchObject({ roll: "1", registrationNo: "20269001", studentNameEn: "Abdullah Haque" });
    expect(rows[0].data.marks["s-math"].obtained).toBe(60);
    expect(rows[1].data.studentNameBn).toBe("আহমদ হক");
    expect(rows[1].data.marks["s-ban"].isAbsent).toBe(true);
  });

  it("never marks PDF-derived rows as plain VALID", () => {
    const v = validateCandidates(rows.map((r) => ({ data: r.data, source: "PDF" as const, confidence: r.confidence })), subjects, [], []);
    expect(v.map((x) => x.status)).not.toContain("VALID");
    expect(v[0].issues.some((i) => /PDF/.test(i.message))).toBe(true);
    expect(v[2].status).toBe("ERROR"); // missing mark
  });

  it("lowers confidence when the mark count does not match the subjects", () => {
    expect(rows[2].confidence).toBeLessThan(0.6);
  });
});
