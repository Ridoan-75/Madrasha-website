import { notFound } from "next/navigation";
import { newsFields } from "@/components/admin/content/field-sets";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage } from "@/components/admin/page";
import { saveNews } from "@/server/actions/admin/content-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, categoryOptions, media, publishAtValue } from "@/server/queries/admin";

export const metadata = { title: "Edit article" };

export default async function EditNews(props: PageProps<"/admin/news/[id]">) {
  await requirePagePermission("news.manage");
  const { id } = await props.params;
  const p = await db.newsPost.findFirst({ where: { id, deletedAt: null }, include: { coverImage: true } });
  if (!p) notFound();
  const f = newsFields(await categoryOptions("NEWS"), media(p.coverImage));
  return (
    <AdminPage title={bilingual(p.titleBn, p.titleEn)} crumbs={[{ label: "News", href: "/admin/news" }, { label: "Edit" }]}>
      <DeclarativeForm
        action={saveNews}
        successMessage="Article saved"
        sections={[{ title: "Article", fields: f.content }, { title: "Publication & display", fields: f.settings }]}
        defaults={{ id: p.id, titleBn: p.titleBn, titleEn: p.titleEn, excerptBn: p.excerptBn, excerptEn: p.excerptEn, bodyBn: p.bodyBn, bodyEn: p.bodyEn, slug: p.slug, categoryId: p.categoryId ?? "", coverImageId: p.coverImageId, status: p.status, publishAt: publishAtValue(p.status, p.publishedAt), isFeatured: p.isFeatured }}
      />
    </AdminPage>
  );
}
