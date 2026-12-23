import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage } from "@/components/admin/page";
import { staffSections } from "@/components/admin/people/staff-fields";
import { saveEmployee } from "@/server/actions/admin/people-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { departmentOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Add teacher or staff" };

export default async function NewEmployee() {
  await requirePagePermission("staff.manage");
  return (
    <AdminPage title="Add teacher or staff" crumbs={[{ label: "Teachers & staff", href: "/admin/staff" }, { label: "New" }]} width="narrow">
      <DeclarativeForm
        action={saveEmployee}
        redirectTo="/admin/staff/:id"
        sections={staffSections(await departmentOptions(), null)}
        defaults={{ type: "TEACHER", employeeCode: "", nameBn: "", nameEn: "", designationBn: "", designationEn: "", departmentId: "", qualificationBn: "", qualificationEn: "", bioBn: "", bioEn: "", photoId: null, phone: "", email: "", joiningDate: "", status: "ACTIVE", isPublic: true, showPhone: false, showEmail: false, sortOrder: 0, gender: "", address: "" }}
      />
    </AdminPage>
  );
}
