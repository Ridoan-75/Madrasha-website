import Link from "next/link";
import { Pencil, Plus, Star, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { AdminPagination, DataTable, FilterBar, PublishBadge, RowLink } from "@/components/admin/data-table";
import { AdminPage } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import type { Prisma } from "@/generated/prisma/client";
import { formatDate } from "@/lib/i18n/format";
import { deleteNews } from "@/server/actions/admin/content-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, pageParams } from "@/server/queries/admin";

export const metadata = { title: "News" };

export default async function NewsAdmin(props: PageProps<"/admin/news">) {
  await requirePagePermission("news.manage");
  const { get, page, skip, take } = pageParams(await props.searchParams);
  const q = get("q");
  const status = get("status");
  const where: Prisma.NewsPostWhereInput = {
    deletedAt: null,
    ...(q ? { OR: [{ titleBn: { contains: q, mode: "insensitive" } }, { titleEn: { contains: q, mode: "insensitive" } }] } : {}),
    ...(status ? { status: status as "DRAFT" | "PUBLISHED" | "ARCHIVED" } : {}),
  };
  const [total, rows] = await Promise.all([db.newsPost.count({ where }), db.newsPost.findMany({ where, orderBy: { updatedAt: "desc" }, skip, take, include: { category: true } })]);
  const now = new Date();
  return (
    <AdminPage
      title="News"
      crumbs={[{ label: "News" }]}
      actions={
        <>
          <Button asChild variant="outline"><Link href="/admin/categories?scope=NEWS">Categories</Link></Button>
          <Button asChild><Link href="/admin/news/new"><Plus aria-hidden /> New article</Link></Button>
        </>
      }
    >
      <FilterBar action="/admin/news" q={q} filters={[{ name: "status", label: "Status", value: status, options: [{ value: "DRAFT", label: "Draft" }, { value: "PUBLISHED", label: "Published" }, { value: "ARCHIVED", label: "Unpublished" }] }]} />
      <DataTable
        caption="News articles"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No news articles yet."
        columns={[
          { key: "title", header: "Title", mobile: "primary", cell: (r) => <RowLink href={`/admin/news/${r.id}`} sub={r.category?.nameEn || r.category?.nameBn}>{bilingual(r.titleBn, r.titleEn)}</RowLink> },
          { key: "status", header: "Status", cell: (r) => <PublishBadge status={r.status} publishedAt={r.publishedAt} now={now} /> },
          { key: "date", header: "Published", cell: (r) => (r.publishedAt ? formatDate(r.publishedAt, "en", "short") : "—") },
          { key: "featured", header: "Featured", cell: (r) => (r.isFeatured ? <Star className="size-4 text-gold-600" aria-label="Featured" /> : "—") },
        ]}
        actions={(r) => (
          <>
            <Button asChild size="sm" variant="ghost"><Link href={`/admin/news/${r.id}`}><Pencil aria-hidden /> Edit</Link></Button>
            <ConfirmAction action={deleteNews.bind(null, { id: r.id })} title="Delete this article?" description="It will be removed from the website immediately." confirmLabel="Delete" successMessage="Article deleted" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Delete</Button>} />
          </>
        )}
      />
      <AdminPagination basePath="/admin/news" page={page} pageCount={Math.ceil(total / take)} total={total} params={{ q, status }} />
    </AdminPage>
  );
}
