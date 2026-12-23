import type { FormSectionDef } from "@/components/admin/declarative-form";

export function admissionSections(years: { value: string; label: string }[]): FormSectionDef[] {
  return [
    {
      title: "Session",
      fields: [
        { type: "bilingual", name: "title", label: "Title", required: true, hint: "e.g. ভর্তি বিজ্ঞপ্তি ২০২৭ / Admission 2027" },
        { type: "bilingual", name: "summary", label: "Summary", multiline: true, rows: 2 },
        { type: "select", name: "academicYearId", label: "Academic year", options: years, placeholder: "—" },
        { type: "select", name: "status", label: "Status", options: [{ value: "DRAFT", label: "Draft" }, { value: "PUBLISHED", label: "Published on the admission page" }, { value: "ARCHIVED", label: "Archived" }] },
      ],
    },
    {
      title: "Online applications",
      description: "Also requires “Online admission applications” to be enabled in Institution settings.",
      fields: [
        { type: "switch", name: "acceptOnlineApplications", label: "Accept online applications", span: 2 },
        { type: "date", name: "applicationOpensAt", label: "Opens", dateType: "datetime-local" },
        { type: "date", name: "applicationClosesAt", label: "Closes", dateType: "datetime-local" },
      ],
    },
    {
      title: "Information for applicants",
      fields: [
        { type: "richtext", name: "eligibility", label: "Eligibility" },
        { type: "richtext", name: "requiredDocuments", label: "Required documents" },
        { type: "richtext", name: "procedure", label: "Admission procedure" },
        { type: "richtext", name: "fees", label: "Fees" },
      ],
    },
  ];
}

export const emptySession = {
  titleBn: "", titleEn: "", summaryBn: "", summaryEn: "", academicYearId: "", status: "DRAFT" as const, acceptOnlineApplications: false,
  applicationOpensAt: "", applicationClosesAt: "", eligibilityBn: "", eligibilityEn: "", requiredDocumentsBn: "", requiredDocumentsEn: "",
  procedureBn: "", procedureEn: "", feesBn: "", feesEn: "",
};
