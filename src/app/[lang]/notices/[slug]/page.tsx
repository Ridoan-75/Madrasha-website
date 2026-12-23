import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { PageHero, PageSkeleton, RichText } from "@/components/public/page-parts";
import { PdfAttachment } from "@/components/public/pdf-attachment";
import { getDictionary, localePath, pickField } from "@/lib/i18n";
import { formatDate, formatDateTime } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { truncate, stripHtml } from "@/lib/utils";
import { getNotice, listNotices } from "@/server/queries/content";

export async function generateMetadata(props: PageProps<"/[lang]/notices/[slug]">): Promise<Metadata> {
  const locale = await getLocale();
  const { slug } = await props.params;
  const n = await getNotice(decodeURIComponent(slug));
  if (!n) return { title: getDictionary(locale).errors.notFoundTitle, robots: { index: false } };
  return pageMetadata({
    locale,
    path: `/notices/${n.slug}`,
    title: pickField(locale, n, "title"),
    description: pickField(locale, n, "summary") || truncate(stripHtml(pickField(locale, n, "body")), 160),
    type: "article",
  });
}

export default function NoticeDetailPage(props: PageProps<"/[lang]/notices/[slug]">) {
  return (
    <Suspense fallback={<PageSkeleton rows={3} />}>
      <NoticeDetail params={props.params} />
    </Suspense>
  );
}

async function NoticeDetail({ params }: { params: PageProps<"/[lang]/notices/[slug]">["params"] }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const { slug } = await params;
  const [notice, recent] = await Promise.all([getNotice(decodeURIComponent(slug)), listNotices({ limit: 6 })]);
  if (!notice) notFound();
  const title = pickField(locale, notice, "title");
  const body = pickField(locale, notice, "body");
  const others = recent.items.filter((n) => n.slug !== notice.slug).slice(0, 5);

  return (
    <>
      <PageHero locale={locale} title={title} crumbs={[{ label: t.nav.notices, href: "/notices" }, { label: truncate(title, 60) }]}>
        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-sand-600">
          <span>
            {t.common.publishedOn}: <time dateTime={new Date(notice.publishedAt).toISOString()}>{formatDateTime(notice.publishedAt, locale)}</time>
          </span>
          {notice.category ? <span className="font-medium text-brand-700">{pickField(locale, notice.category, "name")}</span> : null}
        </p>
      </PageHero>
      <div className="container-page grid gap-12 py-10 lg:grid-cols-12 lg:py-14">
        <article className="min-w-0 lg:col-span-8">
          {pickField(locale, notice, "summary") ? <p className="mb-6 text-lg leading-relaxed text-sand-800">{pickField(locale, notice, "summary")}</p> : null}
          <RichText html={body} />
          {notice.images.length ? (
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {notice.images.map((img, i) => (
                <figure key={i}>
                  <Image src={img.image!.url} alt={pickField(locale, img, "caption") || title} width={img.image!.width ?? 1200} height={img.image!.height ?? 800} sizes="(min-width: 1024px) 30vw, 100vw" className="w-full border border-sand-200 object-cover" />
                  {pickField(locale, img, "caption") ? <figcaption className="mt-2 text-sm text-sand-600">{pickField(locale, img, "caption")}</figcaption> : null}
                </figure>
              ))}
            </div>
          ) : null}
          {notice.attachment ? <PdfAttachment locale={locale} file={notice.attachment} title={title} /> : null}
        </article>
        <aside className="lg:col-span-4">
          {others.length ? (
            <div className="border border-sand-200 bg-white p-5">
              <h2 className="font-display text-lg font-semibold text-brand-950">{t.notices.related}</h2>
              <ul className="mt-3 divide-y divide-sand-200">
                {others.map((n) => (
                  <li key={n.slug}>
                    <Link href={localePath(locale, `/notices/${n.slug}`)} className="block py-3 hover:text-brand-700">
                      <span className="block text-xs text-sand-500">{formatDate(n.publishedAt, locale)}</span>
                      <span className="mt-0.5 block font-medium leading-snug">{pickField(locale, n, "title")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </div>
    </>
  );
}
