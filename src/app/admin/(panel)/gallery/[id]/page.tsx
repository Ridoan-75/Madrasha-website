import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { AlbumImages } from "@/components/admin/content/album-images";
import { albumFields } from "@/components/admin/content/field-sets";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage, Panel } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { toDateInputValue } from "@/lib/i18n/format";
import { deleteAlbum, saveAlbum } from "@/server/actions/admin/content-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, categoryOptions, media, publishAtValue } from "@/server/queries/admin";

export const metadata = { title: "Album" };

export default async function AlbumAdmin(props: PageProps<"/admin/gallery/[id]">) {
  await requirePagePermission("gallery.manage");
  const { id } = await props.params;
  const a = await db.galleryAlbum.findFirst({ where: { id, deletedAt: null }, include: { coverImage: true, images: { include: { media: true }, orderBy: { sortOrder: "asc" } } } });
  if (!a) notFound();
  return (
    <AdminPage
      title={bilingual(a.titleBn, a.titleEn)}
      crumbs={[{ label: "Gallery", href: "/admin/gallery" }, { label: "Album" }]}
      actions={<ConfirmAction action={deleteAlbum.bind(null, { id: a.id })} title="Delete this album?" description="The album and its page will be removed from the website. Uploaded files remain in the media library." confirmLabel="Delete album" redirectTo="/admin/gallery" successMessage="Album deleted" trigger={<Button variant="danger-outline"><Trash2 aria-hidden /> Delete album</Button>} />}
    >
      <div className="space-y-6">
        <Panel title="Photos" description="Upload many photos at once. Use the arrows to change the order visitors see.">
          <AlbumImages
            albumId={a.id}
            images={a.images.map((i) => ({ id: i.id, url: media(i.media)?.url ?? "", captionBn: i.captionBn, captionEn: i.captionEn, altBn: i.altBn, altEn: i.altEn })).filter((i) => i.url)}
          />
        </Panel>
        <DeclarativeForm
          action={saveAlbum}
          successMessage="Album saved"
          sections={[{ title: "Album details", fields: albumFields(await categoryOptions("GALLERY"), media(a.coverImage)) }]}
          defaults={{ id: a.id, titleBn: a.titleBn, titleEn: a.titleEn, descriptionBn: a.descriptionBn, descriptionEn: a.descriptionEn, slug: a.slug, categoryId: a.categoryId ?? "", coverImageId: a.coverImageId, eventDate: a.eventDate ? toDateInputValue(a.eventDate) : "", status: a.status, publishAt: publishAtValue(a.status, a.publishedAt) }}
        />
      </div>
    </AdminPage>
  );
}
