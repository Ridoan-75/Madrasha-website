/** Serializable marksheet shape shared by the server lookup and the client renderer. */
export type MarksheetData = {
  institution: { nameBn: string; nameEn: string; addressBn: string; addressEn: string; eiin: string; logoUrl: string | null };
  exam: { nameBn: string; nameEn: string; yearName: string; classNameBn: string; classNameEn: string; noteBn: string; noteEn: string; publishedAt: string | null };
  student: { nameBn: string; nameEn: string; fatherName: string; motherName: string; roll: string; registrationNo: string; sectionName: string };
  subjects: {
    nameBn: string;
    nameEn: string;
    code: string;
    fullMarks: number;
    passMarks: number;
    obtained: number | null;
    isAbsent: boolean;
    letterGrade: string;
    gradePoint: number | null;
    isOptional: boolean;
  }[];
  summary: {
    totalObtained: number | null;
    totalFullMarks: number | null;
    percentage: number | null;
    gpa: number | null;
    letterGrade: string;
    outcome: "PASS" | "FAIL" | "ABSENT" | "WITHHELD" | "INCOMPLETE";
    meritPosition: number | null;
    remarks: string;
  };
  reference: string;
};
