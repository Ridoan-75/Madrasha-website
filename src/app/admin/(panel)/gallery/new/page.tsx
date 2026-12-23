import { albumFields } from "@/components/admin/content/field-sets";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage } from "@/components/admin/page";
import { saveAlbum } from "@/server/actions/admin/content-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { categoryOptions } from "@/server/queries/admin";

export const metadata = { title: "New album" };

export default async function NewAlbum() {
  await requirePagePermission("gallery.manage");
  return (
    <AdminPage title="New album" crumbs={[{ label: "Gallery", href: "/admin/gallery" }, { label: "New" }]} width="narrow">
      <DeclarativeForm
        action={saveAlbum}
        redirectTo="/admin/gallery/:id"
        successMessage="Album created — now add photos"
        submitLabel="Create album"
        sections={[{ title: "Album", fields: albumFields(await categoryOptions("GALLERY"), null) }]}
        defaults={{ titleBn: "", titleEn: "", descriptionBn: "", descriptionEn: "", slug: "", categoryId: "", coverImageId: null, eventDate: "", status: "DRAFT", publishAt: "" }}
      />
    </AdminPage>
  );
}
