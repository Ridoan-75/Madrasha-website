import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, PageHero, PageSkeleton } from "@/components/public/page-parts";
import { PhotoGrid } from "@/components/public/photo-grid";
import { getDictionary, pickField } from "@/lib/i18n";
import { formatDateOnly } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { truncate } from "@/lib/utils";
import { getAlbum } from "@/server/queries/content";

export async function generateMetadata(props: PageProps<"/[lang]/gallery/[slug]">): Promise<Metadata> {
  const locale = await getLocale();
  const { slug } = await props.params;
  const a = await getAlbum(decodeURIComponent(slug));
  if (!a) return { title: getDictionary(locale).errors.notFoundTitle, robots: { index: false } };
  return pageMetadata({ locale, path: `/gallery/${a.slug}`, title: pickField(locale, a, "title"), description: pickField(locale, a, "description"), image: a.images[0]?.image?.url });
}

export default function AlbumPage(props: PageProps<"/[lang]/gallery/[slug]">) {
  return (
    <Suspense fallback={<PageSkeleton rows={3} />}>
      <Album params={props.params} />
    </Suspense>
  );
}

async function Album({ params }: { params: PageProps<"/[lang]/gallery/[slug]">["params"] }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const { slug } = await params;
  const album = await getAlbum(decodeURIComponent(slug));
  if (!album) notFound();
  const title = pickField(locale, album, "title");
  return (
    <>
      <PageHero
        locale={locale}
        title={title}
        subtitle={[pickField(locale, album, "description"), album.eventDate ? formatDateOnly(album.eventDate, locale) : ""].filter(Boolean).join(" · ")}
        crumbs={[{ label: t.nav.gallery, href: "/gallery" }, { label: truncate(title, 60) }]}
      />
      <div className="container-page py-10 lg:py-14">
        {album.images.length ? (
          <PhotoGrid
            photos={album.images.map((i) => ({ id: i.id, url: i.image!.url, width: i.image!.width, height: i.image!.height, alt: pickField(locale, i, "alt"), caption: pickField(locale, i, "caption") }))}
            labels={{ lightbox: t.gallery.lightbox, close: t.common.close, prev: t.common.previous, next: t.common.next, counterTemplate: t.gallery.imageOf }}
            bengaliDigits={locale === "bn"}
          />
        ) : (
          <EmptyState title={t.gallery.emptyAlbum} />
        )}
      </div>
    </>
  );
}
