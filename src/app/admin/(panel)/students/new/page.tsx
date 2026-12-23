import Link from "next/link";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage, EmptyPanel } from "@/components/admin/page";
import { emptyStudent, studentProfileFields } from "@/components/admin/people/student-fields";
import { Button } from "@/components/ui/button";
import { createStudent } from "@/server/actions/admin/people-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { sectionOptions, yearOptions } from "@/server/queries/admin-options";

export const metadata = { title: "New student" };

export default async function NewStudent() {
  await requirePagePermission("students.manage");
  const [years, sections, current] = await Promise.all([yearOptions(), sectionOptions(), db.academicYear.findFirst({ where: { isCurrent: true } })]);
  if (!years.length || !sections.length) {
    return (
      <AdminPage title="New student" crumbs={[{ label: "Students", href: "/admin/students" }, { label: "New" }]}>
        <EmptyPanel title="Academic setup required" body="Create an academic year and at least one class before registering students." action={<Button asChild><Link href="/admin/academics">Open academic setup</Link></Button>} />
      </AdminPage>
    );
  }
  return (
    <AdminPage title="Register a student" crumbs={[{ label: "Students", href: "/admin/students" }, { label: "New" }]}>
      <DeclarativeForm
        action={createStudent}
        redirectTo="/admin/students/:id"
        successMessage="Student registered"
        submitLabel="Register student"
        sections={[
          {
            title: "Enrollment",
            description: "Roll numbers are unique within a section and registration numbers within an academic year.",
            fields: [
              { type: "select", name: "enrollment.academicYearId", label: "Academic year", options: years, required: true },
              { type: "select", name: "enrollment.sectionId", label: "Class & section", options: sections, required: true },
              { type: "number", name: "enrollment.roll", label: "Roll", required: true, step: "1" },
              { type: "text", name: "enrollment.registrationNo", label: "Registration no." },
            ],
          },
          { title: "Student", fields: studentProfileFields("student", null) },
          {
            title: "Primary guardian",
            fields: [
              { type: "text", name: "guardian.name", label: "Guardian name" },
              { type: "text", name: "guardian.relation", label: "Relation", hint: "e.g. Father, Mother, Uncle" },
              { type: "text", name: "guardian.phone", label: "Mobile", inputType: "tel" },
              { type: "text", name: "guardian.email", label: "Email", inputType: "email" },
            ],
          },
        ]}
        defaults={{ student: { ...emptyStudent }, enrollment: { academicYearId: current?.id ?? years[0].value, sectionId: sections[0].value, roll: "", registrationNo: "" }, guardian: { name: "", relation: "", phone: "", email: "" } }}
      />
    </AdminPage>
  );
}
