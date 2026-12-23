import type { Metadata } from "next";
import { Download, FileText } from "lucide-react";
import { EmptyState, PageHero, SectionHeading } from "@/components/public/page-parts";
import { getDictionary, pick, pickField } from "@/lib/i18n";
import { formatDate } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { formatBytes } from "@/lib/utils";
import { getPublicDocuments } from "@/server/queries/institution";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, path: "/academics/documents", routeKey: "documents", title: getDictionary(locale).academics.documents });
}

export default async function DocumentsPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const docs = await getPublicDocuments();
  const groups = new Map<string, typeof docs>();
  for (const d of docs) groups.set(d.type, [...(groups.get(d.type) ?? []), d]);
  return (
    <>
      <PageHero locale={locale} title={t.academics.documents} crumbs={[{ label: t.nav.academics, href: "/academics" }, { label: t.nav.documents }]} />
      <div className="container-page space-y-12 py-10 lg:py-14">
        {!docs.length ? <EmptyState title={t.common.emptyTitle} body={t.common.emptyBody} /> : null}
        {[...groups.entries()].map(([type, items]) => (
          <section key={type}>
            <SectionHeading title={t.academics.documentTypes[type as keyof typeof t.academics.documentTypes]} as="h2" />
            <ul className="mt-5 divide-y divide-sand-200 border-y border-sand-200 bg-white">
              {items.map((d) => (
                <li key={d.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center">
                  <FileText className="hidden size-5 shrink-0 text-danger-700 sm:block" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sand-900">{pickField(locale, d, "title")}</p>
                    <p className="text-sm text-sand-600">
                      {[d.className ? pick(locale, d.className.bn, d.className.en) : null, d.yearName, formatDate(d.publishedAt, locale), d.file ? formatBytes(d.file.sizeBytes) : null].filter(Boolean).join(" · ")}
                    </p>
                    {pickField(locale, d, "description") ? <p className="mt-1 text-sm text-sand-600">{pickField(locale, d, "description")}</p> : null}
                  </div>
                  <a href={d.file!.url} target="_blank" rel="noopener" className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-sm border border-sand-300 px-4 text-sm font-medium text-brand-800 hover:border-brand-600">
                    <Download className="size-4" aria-hidden />
                    {t.common.download}
                    <span className="sr-only">: {pickField(locale, d, "title")} ({t.common.newTab})</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
