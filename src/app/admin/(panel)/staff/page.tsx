import Image from "next/image";
import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { AdminPagination, DataTable, FilterBar, RowLink, StatusBadge } from "@/components/admin/data-table";
import { AdminPage } from "@/components/admin/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Prisma } from "@/generated/prisma/client";
import { deleteEmployee } from "@/server/actions/admin/people-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, media, pageParams } from "@/server/queries/admin";

export const metadata = { title: "Teachers & staff" };

export default async function StaffAdmin(props: PageProps<"/admin/staff">) {
  await requirePagePermission("staff.manage");
  const { get, page, skip, take } = pageParams(await props.searchParams);
  const q = get("q");
  const type = get("type");
  const status = get("status");
  const where: Prisma.EmployeeWhereInput = {
    deletedAt: null,
    ...(q ? { OR: [{ nameBn: { contains: q, mode: "insensitive" } }, { nameEn: { contains: q, mode: "insensitive" } }, { employeeCode: { contains: q, mode: "insensitive" } }] } : {}),
    ...(type ? { type: type as "TEACHER" | "STAFF" } : {}),
    ...(status ? { status: status as "ACTIVE" | "ON_LEAVE" | "RESIGNED" | "RETIRED" } : {}),
  };
  const [total, rows] = await Promise.all([db.employee.count({ where }), db.employee.findMany({ where, orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }], skip, take, include: { photo: true, department: true } })]);
  return (
    <AdminPage title="Teachers & staff" crumbs={[{ label: "Teachers & staff" }]} actions={<Button asChild><Link href="/admin/staff/new"><Plus aria-hidden /> Add person</Link></Button>}>
      <FilterBar
        action="/admin/staff"
        q={q}
        placeholder="Search by name or ID…"
        filters={[
          { name: "type", label: "Type", value: type, options: [{ value: "TEACHER", label: "Teachers" }, { value: "STAFF", label: "Staff" }] },
          { name: "status", label: "Status", value: status, options: [{ value: "ACTIVE", label: "Active" }, { value: "ON_LEAVE", label: "On leave" }, { value: "RESIGNED", label: "Resigned" }, { value: "RETIRED", label: "Retired" }] },
        ]}
      />
      <DataTable
        caption="Teachers and staff"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No people found."
        columns={[
          {
            key: "name",
            header: "Name",
            mobile: "primary",
            cell: (r) => {
              const photo = media(r.photo);
              return (
                <span className="flex items-center gap-3">
                  {photo ? <Image src={photo.url} alt="" width={36} height={45} className="h-11 w-9 shrink-0 rounded-xs object-cover" /> : <span className="h-11 w-9 shrink-0 rounded-xs bg-sand-100" aria-hidden />}
                  <RowLink href={`/admin/staff/${r.id}`} sub={r.designationEn || r.designationBn}>{bilingual(r.nameBn, r.nameEn)}</RowLink>
                </span>
              );
            },
          },
          { key: "type", header: "Type", cell: (r) => <Badge tone={r.type === "TEACHER" ? "brand" : "neutral"}>{r.type.toLowerCase()}</Badge> },
          { key: "dept", header: "Department", cell: (r) => r.department?.nameEn || r.department?.nameBn || "—" },
          { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
          { key: "public", header: "Website", cell: (r) => (r.isPublic ? "Shown" : "Hidden") },
        ]}
        actions={(r) => (
          <>
            <Button asChild size="sm" variant="ghost"><Link href={`/admin/staff/${r.id}`}><Pencil aria-hidden /> Edit</Link></Button>
            <ConfirmAction action={deleteEmployee.bind(null, { id: r.id })} title="Remove this person?" description="The record is archived and hidden from the website. Consider setting the status to Resigned or Retired instead." confirmLabel="Remove" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Remove</Button>} />
          </>
        )}
      />
      <AdminPagination basePath="/admin/staff" page={page} pageCount={Math.ceil(total / take)} total={total} params={{ q, type, status }} />
    </AdminPage>
  );
}
