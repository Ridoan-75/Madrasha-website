import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Image from "next/image";
import { PageHero, PageSkeleton, RichText } from "@/components/public/page-parts";
import { JsonLd } from "@/components/public/json-ld";
import { getDictionary, pickField } from "@/lib/i18n";
import { formatDate } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata, siteUrl } from "@/lib/seo";
import { stripHtml, truncate } from "@/lib/utils";
import { getNewsPost } from "@/server/queries/content";

export async function generateMetadata(props: PageProps<"/[lang]/news/[slug]">): Promise<Metadata> {
  const locale = await getLocale();
  const { slug } = await props.params;
  const p = await getNewsPost(decodeURIComponent(slug));
  if (!p) return { title: getDictionary(locale).errors.notFoundTitle, robots: { index: false } };
  return pageMetadata({
    locale,
    path: `/news/${p.slug}`,
    title: pickField(locale, p, "title"),
    description: pickField(locale, p, "excerpt") || truncate(stripHtml(pickField(locale, p, "body")), 160),
    image: p.cover?.url,
    type: "article",
  });
}

export default function NewsDetailPage(props: PageProps<"/[lang]/news/[slug]">) {
  return (
    <Suspense fallback={<PageSkeleton rows={3} />}>
      <NewsDetail params={props.params} />
    </Suspense>
  );
}

async function NewsDetail({ params }: { params: PageProps<"/[lang]/news/[slug]">["params"] }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const { slug } = await params;
  const post = await getNewsPost(decodeURIComponent(slug));
  if (!post) notFound();
  const title = pickField(locale, post, "title");
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "NewsArticle",
          headline: title,
          datePublished: new Date(post.publishedAt).toISOString(),
          dateModified: new Date(post.updatedAt).toISOString(),
          image: post.cover ? [post.cover.url.startsWith("http") ? post.cover.url : siteUrl(post.cover.url)] : undefined,
        }}
      />
      <PageHero locale={locale} title={title} crumbs={[{ label: t.nav.news, href: "/news" }, { label: truncate(title, 60) }]}>
        <p className="mt-4 text-sm text-sand-600">
          <time dateTime={new Date(post.publishedAt).toISOString()}>{formatDate(post.publishedAt, locale)}</time>
          {post.category ? <span className="text-brand-700"> · {pickField(locale, post.category, "name")}</span> : null}
        </p>
      </PageHero>
      <article className="container-page py-10 lg:py-14">
        <div className="mx-auto max-w-3xl">
          {post.cover ? (
            <Image src={post.cover.url} alt={pickField(locale, post.cover, "alt") || title} width={post.cover.width ?? 1600} height={post.cover.height ?? 900} sizes="(min-width: 768px) 768px, 100vw" className="mb-8 w-full object-cover" priority />
          ) : null}
          {pickField(locale, post, "excerpt") ? <p className="mb-6 text-lg leading-relaxed text-sand-800">{pickField(locale, post, "excerpt")}</p> : null}
          <RichText html={pickField(locale, post, "body")} />
        </div>
      </article>
    </>
  );
}
