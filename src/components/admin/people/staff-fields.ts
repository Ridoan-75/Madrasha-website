import type { FormSectionDef } from "@/components/admin/declarative-form";
import type { UploadedMedia } from "@/lib/upload-purposes";

export function staffSections(departments: { value: string; label: string }[], photo: UploadedMedia | null): FormSectionDef[] {
  return [
    {
      title: "Profile",
      fields: [
        { type: "select", name: "type", label: "Type", options: [{ value: "TEACHER", label: "Teacher" }, { value: "STAFF", label: "Staff" }] },
        { type: "text", name: "employeeCode", label: "Employee ID", hint: "Optional, must be unique." },
        { type: "bilingual", name: "name", label: "Name", required: true },
        { type: "bilingual", name: "designation", label: "Designation", hint: "e.g. সহকারী শিক্ষক / Assistant Teacher" },
        { type: "select", name: "departmentId", label: "Department", options: departments, placeholder: "None" },
        { type: "select", name: "gender", label: "Gender", options: [{ value: "MALE", label: "Male" }, { value: "FEMALE", label: "Female" }], placeholder: "—" },
        { type: "bilingual", name: "qualification", label: "Qualification" },
        { type: "bilingual", name: "bio", label: "Short biography", multiline: true, rows: 3 },
        { type: "media", name: "photoId", label: "Photo", purpose: "staff-photo", initial: photo, aspect: "portrait" },
      ],
    },
    {
      title: "Employment & contact",
      fields: [
        { type: "select", name: "status", label: "Status", options: [{ value: "ACTIVE", label: "Active" }, { value: "ON_LEAVE", label: "On leave" }, { value: "RESIGNED", label: "Resigned" }, { value: "RETIRED", label: "Retired" }] },
        { type: "date", name: "joiningDate", label: "Joining date" },
        { type: "text", name: "phone", label: "Phone", inputType: "tel" },
        { type: "text", name: "email", label: "Email", inputType: "email" },
        { type: "textarea", name: "address", label: "Address (private)", rows: 2, span: 2 },
      ],
    },
    {
      title: "Public website",
      description: "Only active profiles marked public appear on the Teachers & Staff page. Contact details stay private unless enabled.",
      fields: [
        { type: "switch", name: "isPublic", label: "Show profile on website" },
        { type: "number", name: "sortOrder", label: "Display order", step: "1" },
        { type: "switch", name: "showPhone", label: "Show phone publicly" },
        { type: "switch", name: "showEmail", label: "Show email publicly" },
      ],
    },
  ];
}
