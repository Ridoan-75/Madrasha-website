import { newsFields } from "@/components/admin/content/field-sets";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage } from "@/components/admin/page";
import { saveNews } from "@/server/actions/admin/content-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { categoryOptions } from "@/server/queries/admin";

export const metadata = { title: "New article" };

export default async function NewNews() {
  await requirePagePermission("news.manage");
  const f = newsFields(await categoryOptions("NEWS"), null);
  return (
    <AdminPage title="New article" crumbs={[{ label: "News", href: "/admin/news" }, { label: "New" }]}>
      <DeclarativeForm
        action={saveNews}
        redirectTo="/admin/news/:id"
        successMessage="Article saved"
        sections={[{ title: "Article", fields: f.content }, { title: "Publication & display", fields: f.settings }]}
        defaults={{ titleBn: "", titleEn: "", excerptBn: "", excerptEn: "", bodyBn: "", bodyEn: "", slug: "", categoryId: "", coverImageId: null, status: "DRAFT", publishAt: "", isFeatured: false }}
      />
    </AdminPage>
  );
}
