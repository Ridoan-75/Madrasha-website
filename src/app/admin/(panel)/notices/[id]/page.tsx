import Link from "next/link";
import { notFound } from "next/navigation";
import { Eye } from "lucide-react";
import { NoticeForm } from "@/components/admin/content/notice-form";
import { AdminPage } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { toDateTimeLocalValue } from "@/lib/i18n/format";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, categoryOptions, media, publishAtValue } from "@/server/queries/admin";

export const metadata = { title: "Edit notice" };

export default async function EditNotice(props: PageProps<"/admin/notices/[id]">) {
  await requirePagePermission("notices.manage");
  const { id } = await props.params;
  const [n, categories] = await Promise.all([
    db.notice.findFirst({ where: { id, deletedAt: null }, include: { attachment: true, images: { include: { media: true }, orderBy: { sortOrder: "asc" } } } }),
    categoryOptions("NOTICE"),
  ]);
  if (!n) notFound();
  return (
    <AdminPage
      title={bilingual(n.titleBn, n.titleEn)}
      description={`Last updated ${n.updatedAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}`}
      crumbs={[{ label: "Notices", href: "/admin/notices" }, { label: "Edit" }]}
      actions={<Button asChild variant="outline"><Link href={`/admin/notices/${n.id}/preview`}><Eye aria-hidden /> Preview</Link></Button>}
    >
      <NoticeForm
        categories={categories}
        attachment={media(n.attachment)}
        images={n.images.map((i) => media(i.media)).filter((m) => m !== null)}
        defaults={{
          id: n.id,
          titleBn: n.titleBn,
          titleEn: n.titleEn,
          summaryBn: n.summaryBn,
          summaryEn: n.summaryEn,
          bodyBn: n.bodyBn,
          bodyEn: n.bodyEn,
          slug: n.slug,
          categoryId: n.categoryId,
          status: n.status,
          publishAt: publishAtValue(n.status, n.publishedAt),
          expiresAt: n.expiresAt ? toDateTimeLocalValue(n.expiresAt) : "",
          isFeatured: n.isFeatured,
          isPinned: n.isPinned,
          attachmentId: n.attachmentId,
          imageIds: n.images.map((i) => i.mediaId),
        }}
      />
    </AdminPage>
  );
}
