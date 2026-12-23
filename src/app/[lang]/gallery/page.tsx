import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Images } from "lucide-react";
import { EmptyState, PageHero, PageSkeleton, Pagination } from "@/components/public/page-parts";
import { getDictionary, localePath, pickField, type Locale } from "@/lib/i18n";
import { formatDateOnly, formatNumber } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { listAlbums } from "@/server/queries/content";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, path: "/gallery", routeKey: "gallery", title: getDictionary(locale).gallery.title });
}

export default async function GalleryPage(props: PageProps<"/[lang]/gallery">) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return (
    <>
      <PageHero locale={locale} title={t.gallery.title} crumbs={[{ label: t.nav.gallery }]} />
      <Suspense fallback={<PageSkeleton />}>
        <Albums locale={locale} searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Albums({ locale, searchParams }: { locale: Locale; searchParams: PageProps<"/[lang]/gallery">["searchParams"] }) {
  const t = getDictionary(locale);
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const result = await listAlbums({ page });
  return (
    <div className="container-page py-10 lg:py-14">
      {result.items.length ? (
        <ul className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {result.items.map((a) => (
            <li key={a.slug}>
              <Link href={localePath(locale, `/gallery/${a.slug}`)} className="group block">
                <div className="relative aspect-[4/3] overflow-hidden bg-sand-100">
                  {a.cover ? (
                    <Image src={a.cover.url} alt="" fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                  ) : (
                    <Images className="absolute inset-0 m-auto size-10 text-sand-300" aria-hidden />
                  )}
                  <span className="absolute bottom-2 end-2 rounded-xs bg-brand-950/75 px-2 py-0.5 text-xs font-medium text-white">
                    {formatNumber(a.imageCount, locale)} {t.gallery.photos}
                  </span>
                </div>
                <h2 className="mt-3 font-display text-lg font-semibold leading-snug text-brand-950 group-hover:text-brand-700">{pickField(locale, a, "title")}</h2>
                {a.eventDate ? <p className="text-sm text-sand-500">{formatDateOnly(a.eventDate, locale)}</p> : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={t.gallery.none} />
      )}
      <Pagination locale={locale} page={result.page} pageCount={result.pageCount} basePath="/gallery" />
    </div>
  );
}
