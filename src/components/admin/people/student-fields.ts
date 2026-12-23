import type { FieldDef } from "@/components/admin/crud-dialog";
import type { UploadedMedia } from "@/lib/upload-purposes";

export function studentProfileFields(prefix: string, photo: UploadedMedia | null): FieldDef[] {
  const n = (k: string) => (prefix ? `${prefix}.${k}` : k);
  return [
    { type: "bilingual", name: n("name"), label: "Student name", required: true },
    { type: "text", name: n("studentCode"), label: "Student ID", hint: "Leave empty to generate automatically (e.g. S20260001)." },
    { type: "select", name: n("status"), label: "Status", options: [{ value: "ACTIVE", label: "Active" }, { value: "INACTIVE", label: "Inactive" }, { value: "GRADUATED", label: "Graduated" }, { value: "TRANSFERRED", label: "Transferred" }, { value: "DROPPED", label: "Dropped" }] },
    { type: "select", name: n("gender"), label: "Gender", options: [{ value: "MALE", label: "Male" }, { value: "FEMALE", label: "Female" }], placeholder: "—" },
    { type: "date", name: n("dateOfBirth"), label: "Date of birth" },
    { type: "text", name: n("birthRegNo"), label: "Birth registration no." },
    { type: "select", name: n("bloodGroup"), label: "Blood group", options: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((v) => ({ value: v, label: v })), placeholder: "—" },
    { type: "bilingual", name: n("fatherName"), label: "Father's name" },
    { type: "bilingual", name: n("motherName"), label: "Mother's name" },
    { type: "text", name: n("phone"), label: "Contact phone", inputType: "tel" },
    { type: "text", name: n("email"), label: "Email", inputType: "email" },
    { type: "textarea", name: n("presentAddress"), label: "Present address", rows: 2 },
    { type: "textarea", name: n("permanentAddress"), label: "Permanent address", rows: 2 },
    { type: "date", name: n("admissionDate"), label: "Admission date" },
    { type: "media", name: n("photoId"), label: "Photo (private)", purpose: "student-photo", initial: photo, aspect: "portrait" },
    { type: "textarea", name: n("notes"), label: "Internal notes", rows: 2, span: 2 },
  ];
}

export const emptyStudent = {
  studentCode: "", nameBn: "", nameEn: "", gender: "", dateOfBirth: "", birthRegNo: "", fatherNameBn: "", fatherNameEn: "", motherNameBn: "", motherNameEn: "",
  bloodGroup: "", phone: "", email: "", presentAddress: "", permanentAddress: "", photoId: null, admissionDate: "", status: "ACTIVE", notes: "",
} as const;
