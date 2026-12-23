import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PublishBadge } from "@/components/admin/data-table";
import { AdminPage, EmptyPanel } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, media } from "@/server/queries/admin";

export const metadata = { title: "Gallery" };

export default async function GalleryAdmin() {
  await requirePagePermission("gallery.manage");
  const albums = await db.galleryAlbum.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    include: { coverImage: true, images: { take: 1, orderBy: { sortOrder: "asc" }, include: { media: true } }, _count: { select: { images: true } } },
  });
  const now = new Date();
  return (
    <AdminPage
      title="Photo gallery"
      crumbs={[{ label: "Gallery" }]}
      actions={
        <>
          <Button asChild variant="outline"><Link href="/admin/categories?scope=GALLERY">Categories</Link></Button>
          <Button asChild><Link href="/admin/gallery/new"><Plus aria-hidden /> New album</Link></Button>
        </>
      }
    >
      {albums.length ? (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {albums.map((a) => {
            const cover = media(a.coverImage) ?? media(a.images[0]?.media);
            return (
              <li key={a.id}>
                <Link href={`/admin/gallery/${a.id}`} className="group block overflow-hidden rounded-md border border-sand-200 bg-white shadow-card hover:border-brand-300">
                  <div className="relative aspect-[4/3] bg-sand-100">{cover ? <Image src={cover.url} alt="" fill sizes="25vw" className="object-cover" /> : null}</div>
                  <div className="space-y-1 p-3">
                    <p className="truncate font-medium text-sand-900 group-hover:text-brand-800">{bilingual(a.titleBn, a.titleEn)}</p>
                    <div className="flex items-center justify-between text-xs text-sand-500">
                      <span>{a._count.images} photos</span>
                      <PublishBadge status={a.status} publishedAt={a.publishedAt} now={now} />
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyPanel title="No albums yet" body="Create an album, then upload photos to it." action={<Button asChild><Link href="/admin/gallery/new">Create album</Link></Button>} />
      )}
    </AdminPage>
  );
}
