import { NoticeForm } from "@/components/admin/content/notice-form";
import { AdminPage } from "@/components/admin/page";
import { requirePagePermission } from "@/server/auth/guard";
import { categoryOptions } from "@/server/queries/admin";

export const metadata = { title: "New notice" };

export default async function NewNotice() {
  await requirePagePermission("notices.manage");
  const categories = await categoryOptions("NOTICE");
  return (
    <AdminPage title="New notice" crumbs={[{ label: "Notices", href: "/admin/notices" }, { label: "New" }]}>
      <NoticeForm
        categories={categories}
        attachment={null}
        images={[]}
        defaults={{ titleBn: "", titleEn: "", summaryBn: "", summaryEn: "", bodyBn: "", bodyEn: "", slug: "", categoryId: null, status: "DRAFT", publishAt: "", expiresAt: "", isFeatured: false, isPinned: false, attachmentId: null, imageIds: [] }}
      />
    </AdminPage>
  );
}
