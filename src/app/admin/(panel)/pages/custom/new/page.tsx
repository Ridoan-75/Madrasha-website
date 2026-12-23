import { SITE_PAGE_SECTIONS } from "@/components/admin/content/page-fields";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage } from "@/components/admin/page";
import { saveSitePage } from "@/server/actions/admin/content-actions";
import { requirePagePermission } from "@/server/auth/guard";

export const metadata = { title: "New page" };

export default async function NewSitePage() {
  await requirePagePermission("pages.manage");
  return (
    <AdminPage title="New page" crumbs={[{ label: "Pages", href: "/admin/pages?tab=custom" }, { label: "New" }]}>
      <DeclarativeForm
        action={saveSitePage}
        redirectTo="/admin/pages/custom/:id"
        sections={SITE_PAGE_SECTIONS}
        defaults={{ titleBn: "", titleEn: "", summaryBn: "", summaryEn: "", bodyBn: "", bodyEn: "", slug: "", status: "DRAFT", publishAt: "", showInFooter: false, sortOrder: 0, seoTitleBn: "", seoTitleEn: "", seoDescriptionBn: "", seoDescriptionEn: "" }}
      />
    </AdminPage>
  );
}
