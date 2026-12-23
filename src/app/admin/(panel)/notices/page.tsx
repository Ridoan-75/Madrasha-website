import Link from "next/link";
import { ExternalLink, FileText, Pencil, Pin, Plus, Star, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { AdminPagination, DataTable, FilterBar, PublishBadge, RowLink } from "@/components/admin/data-table";
import { AdminPage } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import type { Prisma } from "@/generated/prisma/client";
import { formatDateTime } from "@/lib/i18n/format";
import { requirePagePermission } from "@/server/auth/guard";
import { deleteNotice } from "@/server/actions/admin/content-actions";
import { db } from "@/server/db";
import { bilingual, categoryOptions, pageParams } from "@/server/queries/admin";

export const metadata = { title: "Notices" };

export default async function NoticesAdmin(props: PageProps<"/admin/notices">) {
  await requirePagePermission("notices.manage");
  const { get, page, skip, take } = pageParams(await props.searchParams);
  const q = get("q");
  const status = get("status");
  const category = get("category");
  const where: Prisma.NoticeWhereInput = {
    deletedAt: null,
    ...(q ? { OR: [{ titleBn: { contains: q, mode: "insensitive" } }, { titleEn: { contains: q, mode: "insensitive" } }] } : {}),
    ...(status === "SCHEDULED" ? { status: "PUBLISHED", publishedAt: { gt: new Date() } } : status ? { status: status as "DRAFT" | "PUBLISHED" | "ARCHIVED" } : {}),
    ...(category ? { categoryId: category } : {}),
  };
  const [total, rows, categories] = await Promise.all([
    db.notice.count({ where }),
    db.notice.findMany({ where, orderBy: [{ updatedAt: "desc" }], skip, take, include: { category: true } }),
    categoryOptions("NOTICE"),
  ]);
  const now = new Date();
  return (
    <AdminPage
      title="Notices"
      description="Official notices for the public notice board. Drafts and scheduled notices are never visible publicly until their time."
      crumbs={[{ label: "Notices" }]}
      actions={
        <>
          <Button asChild variant="outline"><Link href="/admin/categories?scope=NOTICE">Categories</Link></Button>
          <Button asChild><Link href="/admin/notices/new"><Plus aria-hidden /> New notice</Link></Button>
        </>
      }
    >
      <FilterBar
        action="/admin/notices"
        q={q}
        placeholder="Search notice titles…"
        filters={[
          { name: "status", label: "Status", value: status, options: [{ value: "DRAFT", label: "Draft" }, { value: "PUBLISHED", label: "Published" }, { value: "SCHEDULED", label: "Scheduled" }, { value: "ARCHIVED", label: "Unpublished" }] },
          { name: "category", label: "Category", value: category, options: categories },
        ]}
      />
      <DataTable
        caption="Notices"
        rows={rows}
        rowKey={(r) => r.id}
        empty={q || status || category ? "No notices match these filters." : "No notices yet. Create the first one."}
        columns={[
          {
            key: "title",
            header: "Title",
            mobile: "primary",
            cell: (r) => (
              <RowLink href={`/admin/notices/${r.id}`} sub={r.category ? r.category.nameEn || r.category.nameBn : undefined}>
                {bilingual(r.titleBn, r.titleEn)}
              </RowLink>
            ),
          },
          { key: "status", header: "Status", cell: (r) => <PublishBadge status={r.status} publishedAt={r.publishedAt} now={now} /> },
          { key: "date", header: "Publish time", cell: (r) => (r.publishedAt ? formatDateTime(r.publishedAt, "en", { hour: "numeric", minute: "2-digit", month: "short" }) : "—") },
          {
            key: "flags",
            header: "Flags",
            cell: (r) => (
              <span className="flex gap-1.5 text-sand-500">
                {r.isPinned ? <Pin className="size-4 text-gold-600" aria-label="Pinned" /> : null}
                {r.isFeatured ? <Star className="size-4 text-gold-600" aria-label="Featured" /> : null}
                {r.attachmentId ? <FileText className="size-4 text-danger-700" aria-label="Has PDF" /> : null}
                {!r.isPinned && !r.isFeatured && !r.attachmentId ? "—" : null}
              </span>
            ),
          },
        ]}
        actions={(r) => (
          <>
            <Button asChild size="sm" variant="ghost"><Link href={`/admin/notices/${r.id}`}><Pencil aria-hidden /> Edit</Link></Button>
            {r.status === "PUBLISHED" && r.publishedAt && r.publishedAt <= now ? (
              <Button asChild size="sm" variant="ghost"><a href={`/bn/notices/${r.slug}`} target="_blank" rel="noopener"><ExternalLink aria-hidden /> View</a></Button>
            ) : (
              <Button asChild size="sm" variant="ghost"><Link href={`/admin/notices/${r.id}/preview`}>Preview</Link></Button>
            )}
            <ConfirmAction
              action={deleteNotice.bind(null, { id: r.id })}
              title="Delete this notice?"
              description="It will be removed from the public notice board immediately. This action is recorded in the audit log."
              confirmLabel="Delete notice"
              successMessage="Notice deleted"
              trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Delete</Button>}
            />
          </>
        )}
      />
      <AdminPagination basePath="/admin/notices" page={page} pageCount={Math.ceil(total / take)} total={total} params={{ q, status, category }} />
    </AdminPage>
  );
}
