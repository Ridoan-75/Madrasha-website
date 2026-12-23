import type { Metadata } from "next";
import { FileSearch } from "lucide-react";
import { EmptyState, PageHero } from "@/components/public/page-parts";
import { ResultSearch } from "@/components/public/results/result-search";
import { getDictionary } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getResultSearchOptions } from "@/server/queries/institution";
import { getSiteSettings } from "@/server/queries/site";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return pageMetadata({ locale, path: "/results", routeKey: "results", title: t.results.title, description: t.results.subtitle });
}

export default async function ResultsPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const [settings, options] = await Promise.all([getSiteSettings(), getResultSearchOptions()]);
  return (
    <>
      <div className="no-print">
        <PageHero locale={locale} title={t.results.title} subtitle={t.results.subtitle} crumbs={[{ label: t.nav.results }]} />
      </div>
      <div className="container-page py-10 lg:py-14">
        <div className="mx-auto max-w-4xl">
          {!settings.resultSearchEnabled ? (
            <EmptyState icon={FileSearch} title={t.results.disabled} />
          ) : options.length === 0 ? (
            <EmptyState icon={FileSearch} title={t.results.noneAvailable} />
          ) : (
            <ResultSearch options={options} locale={locale} t={t} />
          )}
        </div>
      </div>
    </>
  );
}
