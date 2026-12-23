import { Download } from "lucide-react";
import { AdminPage, Panel } from "@/components/admin/page";
import { StudentImport } from "@/components/admin/people/student-import";
import { Button } from "@/components/ui/button";
import { requirePagePermission } from "@/server/auth/guard";
import { yearOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Import students" };

function TemplateLink() {
  return (
    <Button asChild variant="outline">
      {/* A file download from a route handler, not a page navigation. */}
      <a href="/api/admin/templates/students" download>
        <Download aria-hidden /> Download template
      </a>
    </Button>
  );
}

export default async function ImportStudents() {
  await requirePagePermission("students.manage");
  return (
    <AdminPage title="Import students" description="Bulk-register students from a CSV or Excel file. Every row is validated before anything is saved." crumbs={[{ label: "Students", href: "/admin/students" }, { label: "Import" }]} actions={<TemplateLink />}>
      <div className="space-y-6">
        <Panel title="File format">
          <p className="text-sm text-sand-700">Headings (first row): <code className="text-xs">student_id, name_bn, name_en, gender, date_of_birth, father_name, mother_name, guardian_phone, class_code, section, roll, registration_no</code>. Required: a name, <code>class_code</code> (as set in Academic setup) and <code>roll</code>. Dates use YYYY-MM-DD. Bangla digits are accepted.</p>
        </Panel>
        <StudentImport years={await yearOptions()} />
      </div>
    </AdminPage>
  );
}
