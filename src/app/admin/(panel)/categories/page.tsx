import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { CrudDialog, type FieldDef } from "@/components/admin/crud-dialog";
import { DataTable } from "@/components/admin/data-table";
import { AdminPage } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { deleteCategory, saveCategory } from "@/server/actions/admin/content-actions";
import { can, requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";

export const metadata = { title: "Categories" };

const SCOPES = [
  { value: "NOTICE", label: "Notices", permission: "notices.manage" },
  { value: "NEWS", label: "News", permission: "news.manage" },
  { value: "EVENT", label: "Events", permission: "news.manage" },
  { value: "GALLERY", label: "Gallery", permission: "gallery.manage" },
] as const;

const fields: FieldDef[] = [
  { type: "bilingual", name: "name", label: "Name", required: true },
  { type: "text", name: "slug", label: "URL slug", hint: "Used in filter links. Generated when empty." },
  { type: "number", name: "sortOrder", label: "Order", step: "1" },
];

export default async function CategoriesAdmin(props: PageProps<"/admin/categories">) {
  const user = await requirePagePermission(["notices.manage", "news.manage", "gallery.manage"]);
  const sp = await props.searchParams;
  const allowed = SCOPES.filter((s) => can(user, s.permission));
  const scope = allowed.find((s) => s.value === sp.scope)?.value ?? allowed[0].value;
  const rows = await db.category.findMany({ where: { scope }, orderBy: { sortOrder: "asc" }, include: { _count: { select: { notices: true, news: true, events: true, albums: true } } } });
  return (
    <AdminPage
      title="Categories"
      crumbs={[{ label: "Categories" }]}
      actions={<CrudDialog title="New category" fields={fields} action={saveCategory} defaults={{ scope, nameBn: "", nameEn: "", slug: "", sortOrder: rows.length }} trigger={<Button><Plus aria-hidden /> New category</Button>} />}
    >
      <nav aria-label="Category type" className="mb-4 flex flex-wrap gap-2">
        {allowed.map((s) => (
          <a key={s.value} href={`/admin/categories?scope=${s.value}`} aria-current={s.value === scope ? "page" : undefined} className={`inline-flex h-9 items-center rounded-sm border px-3 text-sm ${s.value === scope ? "border-brand-700 bg-brand-50 font-semibold text-brand-800" : "border-sand-300 bg-white text-sand-700"}`}>
            {s.label}
          </a>
        ))}
      </nav>
      <DataTable
        caption="Categories"
        rows={rows}
        rowKey={(r) => r.id}
        columns={[
          { key: "name", header: "Name", mobile: "primary", cell: (r) => <span className="font-medium">{r.nameEn || r.nameBn}<span className="ms-2 text-sand-500">{r.nameEn && r.nameBn ? r.nameBn : ""}</span></span> },
          { key: "slug", header: "Slug", cell: (r) => <code className="text-xs">{r.slug}</code> },
          { key: "used", header: "Items", cell: (r) => r._count.notices + r._count.news + r._count.events + r._count.albums },
        ]}
        actions={(r) => (
          <>
            <CrudDialog title="Edit category" fields={fields} action={saveCategory} defaults={{ id: r.id, scope: r.scope, nameBn: r.nameBn, nameEn: r.nameEn, slug: r.slug, sortOrder: r.sortOrder }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />
            <ConfirmAction action={deleteCategory.bind(null, { id: r.id })} title="Delete category?" description="Items in this category keep their content and become uncategorised." confirmLabel="Delete" successMessage="Category deleted" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Delete</Button>} />
          </>
        )}
      />
    </AdminPage>
  );
}
