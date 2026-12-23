import { notFound } from "next/navigation";
import { ContentPreview } from "@/components/admin/content/content-preview";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { media } from "@/server/queries/admin";
import { sanitizeRichText } from "@/server/security/sanitize";

export const metadata = { title: "Preview notice" };

export default async function PreviewNotice(props: PageProps<"/admin/notices/[id]/preview">) {
  await requirePagePermission("notices.manage");
  const { id } = await props.params;
  const n = await db.notice.findFirst({ where: { id, deletedAt: null }, include: { attachment: true } });
  if (!n) notFound();
  return (
    <ContentPreview
      backHref={`/admin/notices/${n.id}`}
      status={n.status}
      publishedAt={n.publishedAt}
      variants={[
        { lang: "bn", title: n.titleBn, summary: n.summaryBn, html: sanitizeRichText(n.bodyBn) },
        { lang: "en", title: n.titleEn, summary: n.summaryEn, html: sanitizeRichText(n.bodyEn) },
      ]}
      attachment={media(n.attachment)}
    />
  );
}
