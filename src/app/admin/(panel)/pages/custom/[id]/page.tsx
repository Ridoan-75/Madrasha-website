import { notFound } from "next/navigation";
import { SITE_PAGE_SECTIONS } from "@/components/admin/content/page-fields";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage } from "@/components/admin/page";
import { saveSitePage } from "@/server/actions/admin/content-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, publishAtValue } from "@/server/queries/admin";

export const metadata = { title: "Edit page" };

export default async function EditSitePage(props: PageProps<"/admin/pages/custom/[id]">) {
  await requirePagePermission("pages.manage");
  const { id } = await props.params;
  const p = await db.sitePage.findFirst({ where: { id, deletedAt: null } });
  if (!p) notFound();
  return (
    <AdminPage title={bilingual(p.titleBn, p.titleEn)} crumbs={[{ label: "Pages", href: "/admin/pages?tab=custom" }, { label: "Edit" }]}>
      <DeclarativeForm
        action={saveSitePage}
        sections={SITE_PAGE_SECTIONS}
        defaults={{ id: p.id, titleBn: p.titleBn, titleEn: p.titleEn, summaryBn: p.summaryBn, summaryEn: p.summaryEn, bodyBn: p.bodyBn, bodyEn: p.bodyEn, slug: p.slug, status: p.status, publishAt: publishAtValue(p.status, p.publishedAt), showInFooter: p.showInFooter, sortOrder: p.sortOrder, seoTitleBn: p.seoTitleBn, seoTitleEn: p.seoTitleEn, seoDescriptionBn: p.seoDescriptionBn, seoDescriptionEn: p.seoDescriptionEn }}
      />
    </AdminPage>
  );
}
