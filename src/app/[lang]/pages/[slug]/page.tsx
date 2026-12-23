import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHero, PageSkeleton, RichText } from "@/components/public/page-parts";
import { getDictionary, pick, pickField } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getSitePage } from "@/server/queries/content";

export async function generateMetadata(props: PageProps<"/[lang]/pages/[slug]">): Promise<Metadata> {
  const locale = await getLocale();
  const { slug } = await props.params;
  const p = await getSitePage(decodeURIComponent(slug));
  if (!p) return { title: getDictionary(locale).errors.notFoundTitle, robots: { index: false } };
  return pageMetadata({
    locale,
    path: `/pages/${p.slug}`,
    title: pick(locale, p.seoTitleBn, p.seoTitleEn) || pickField(locale, p, "title"),
    description: pick(locale, p.seoDescriptionBn, p.seoDescriptionEn) || pickField(locale, p, "summary"),
  });
}

export default function CustomPage(props: PageProps<"/[lang]/pages/[slug]">) {
  return (
    <Suspense fallback={<PageSkeleton rows={3} />}>
      <PageBody params={props.params} />
    </Suspense>
  );
}

async function PageBody({ params }: { params: PageProps<"/[lang]/pages/[slug]">["params"] }) {
  const locale = await getLocale();
  const { slug } = await params;
  const page = await getSitePage(decodeURIComponent(slug));
  if (!page) notFound();
  return (
    <>
      <PageHero locale={locale} title={pickField(locale, page, "title")} subtitle={pickField(locale, page, "summary")} crumbs={[{ label: pickField(locale, page, "title") }]} />
      <article className="container-page py-10 lg:py-14">
        <RichText html={pickField(locale, page, "body")} className="mx-auto" />
      </article>
    </>
  );
}
