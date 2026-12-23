import type { FieldDef } from "@/components/admin/crud-dialog";

export const EXAM_TYPES = [
  ["MONTHLY", "Monthly test"], ["QUARTERLY", "Quarterly"], ["HALF_YEARLY", "Half-yearly"], ["PRE_TEST", "Pre-test"], ["TEST", "Test"],
  ["MODEL_TEST", "Model test"], ["ANNUAL", "Annual / final"], ["ADMISSION", "Admission test"], ["OTHER", "Other"],
].map(([value, label]) => ({ value, label }));

export function examFields(years: { value: string; label: string }[]): FieldDef[] {
  return [
    { type: "bilingual", name: "name", label: "Examination name", required: true, hint: "e.g. বার্ষিক পরীক্ষা / Annual Examination" },
    { type: "select", name: "type", label: "Type", options: EXAM_TYPES },
    { type: "select", name: "academicYearId", label: "Academic year", options: years, required: true },
    { type: "date", name: "startsOn", label: "Starts" },
    { type: "date", name: "endsOn", label: "Ends" },
    { type: "select", name: "status", label: "Status", options: [{ value: "DRAFT", label: "Draft" }, { value: "SCHEDULED", label: "Scheduled (shows exam routine)" }, { value: "ONGOING", label: "Ongoing" }, { value: "COMPLETED", label: "Completed" }] },
    { type: "bilingual", name: "description", label: "Notes", multiline: true, rows: 2 },
  ];
}

export function examClassFields(classes: { value: string; label: string }[], schemes: { value: string; label: string }[], isNew: boolean): FieldDef[] {
  return [
    ...(isNew ? [{ type: "select", name: "classId", label: "Class", options: classes, required: true } as FieldDef] : []),
    { type: "select", name: "gradingSchemeId", label: "Grading scheme", options: schemes, placeholder: "Choose…", hint: "Results can only be published with a verified scheme." },
    ...(isNew ? [{ type: "switch", name: "copySubjects", label: "Copy subjects from this year’s class subject assignments", hint: "Default 100 full marks and 33 pass marks — adjust afterwards.", span: 2 } as FieldDef] : []),
    { type: "switch", name: "showParentNames", label: "Show parents’ names on the marksheet" },
    { type: "switch", name: "showMeritPosition", label: "Show merit position on the marksheet" },
    { type: "bilingual", name: "resultNote", label: "Note printed on every marksheet", multiline: true, rows: 2 },
  ];
}
