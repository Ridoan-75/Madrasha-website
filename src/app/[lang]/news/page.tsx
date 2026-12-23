import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { EmptyState, PageHero, PageSkeleton, Pagination } from "@/components/public/page-parts";
import { getDictionary, localePath, pickField, type Locale } from "@/lib/i18n";
import { formatDate } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { listNews } from "@/server/queries/content";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, path: "/news", routeKey: "news", title: getDictionary(locale).news.title });
}

export default async function NewsPage(props: PageProps<"/[lang]/news">) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return (
    <>
      <PageHero locale={locale} title={t.news.title} crumbs={[{ label: t.nav.news }]} />
      <Suspense fallback={<PageSkeleton />}>
        <NewsGrid locale={locale} searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function NewsGrid({ locale, searchParams }: { locale: Locale; searchParams: PageProps<"/[lang]/news">["searchParams"] }) {
  const t = getDictionary(locale);
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const result = await listNews({ page, featuredFirst: page === 1 });
  return (
    <div className="container-page py-10 lg:py-14">
      {result.items.length ? (
        <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {result.items.map((n) => (
            <li key={n.slug}>
              <Link href={localePath(locale, `/news/${n.slug}`)} className="group block">
                <div className="relative aspect-[16/10] overflow-hidden bg-sand-100">
                  {n.cover ? <Image src={n.cover.url} alt="" fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.02]" /> : null}
                </div>
                <p className="mt-4 flex items-center gap-2 text-sm text-sand-500">
                  <time dateTime={new Date(n.publishedAt).toISOString()}>{formatDate(n.publishedAt, locale)}</time>
                  {n.category ? <span className="text-brand-700">· {pickField(locale, n.category, "name")}</span> : null}
                </p>
                <h2 className="mt-1.5 font-display text-xl font-semibold leading-snug text-brand-950 group-hover:text-brand-700">{pickField(locale, n, "title")}</h2>
                {pickField(locale, n, "excerpt") ? <p className="mt-2 line-clamp-3 text-sand-700">{pickField(locale, n, "excerpt")}</p> : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={t.news.none} />
      )}
      <Pagination locale={locale} page={result.page} pageCount={result.pageCount} basePath="/news" />
    </div>
  );
}
