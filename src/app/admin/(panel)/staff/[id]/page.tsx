import { notFound } from "next/navigation";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage } from "@/components/admin/page";
import { staffSections } from "@/components/admin/people/staff-fields";
import { toDateInputValue } from "@/lib/i18n/format";
import { saveEmployee } from "@/server/actions/admin/people-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, media } from "@/server/queries/admin";
import { departmentOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Edit teacher or staff" };

export default async function EditEmployee(props: PageProps<"/admin/staff/[id]">) {
  await requirePagePermission("staff.manage");
  const { id } = await props.params;
  const e = await db.employee.findFirst({ where: { id, deletedAt: null }, include: { photo: true } });
  if (!e) notFound();
  return (
    <AdminPage title={bilingual(e.nameBn, e.nameEn)} crumbs={[{ label: "Teachers & staff", href: "/admin/staff" }, { label: "Edit" }]} width="narrow">
      <DeclarativeForm
        action={saveEmployee}
        sections={staffSections(await departmentOptions(), media(e.photo))}
        defaults={{ id: e.id, type: e.type, employeeCode: e.employeeCode ?? "", nameBn: e.nameBn, nameEn: e.nameEn, designationBn: e.designationBn, designationEn: e.designationEn, departmentId: e.departmentId ?? "", qualificationBn: e.qualificationBn, qualificationEn: e.qualificationEn, bioBn: e.bioBn, bioEn: e.bioEn, photoId: e.photoId, phone: e.phone, email: e.email, joiningDate: e.joiningDate ? toDateInputValue(e.joiningDate) : "", status: e.status, isPublic: e.isPublic, showPhone: e.showPhone, showEmail: e.showEmail, sortOrder: e.sortOrder, gender: e.gender ?? "", address: e.address }}
      />
    </AdminPage>
  );
}
