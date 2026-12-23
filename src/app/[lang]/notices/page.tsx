import type { Metadata } from "next";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { NoticeList } from "@/components/public/home/sections";
import { EmptyState, PageHero, PageSkeleton, Pagination } from "@/components/public/page-parts";
import { getDictionary, localePath, pickField, type Locale } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { getNoticeCategories, listNotices } from "@/server/queries/content";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return pageMetadata({ locale, path: "/notices", routeKey: "notices", title: t.notices.title, description: t.notices.subtitle });
}

export default async function NoticesPage(props: PageProps<"/[lang]/notices">) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return (
    <>
      <PageHero locale={locale} title={t.notices.title} subtitle={t.notices.subtitle} crumbs={[{ label: t.nav.notices }]} />
      <Suspense fallback={<PageSkeleton />}>
        <NoticeResults locale={locale} searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function NoticeResults({ locale, searchParams }: { locale: Locale; searchParams: PageProps<"/[lang]/notices">["searchParams"] }) {
  const t = getDictionary(locale);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const category = typeof sp.category === "string" ? sp.category.slice(0, 60) : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const [categories, result] = await Promise.all([getNoticeCategories(), listNotices({ page, q, category })]);

  return (
    <div className="container-page grid gap-10 py-10 lg:grid-cols-12 lg:py-14">
      <aside className="min-w-0 lg:col-span-3">
        <form action={localePath(locale, "/notices")} method="get" role="search" className="space-y-2">
          <label htmlFor="notice-q" className="text-sm font-medium text-sand-800">
            {t.notices.searchLabel}
          </label>
          <div className="relative">
            <input
              id="notice-q"
              name="q"
              defaultValue={q}
              placeholder={t.common.searchPlaceholder}
              className="h-11 w-full rounded-sm border border-sand-300 bg-white pe-11 ps-3 text-[0.9375rem] focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
            {category ? <input type="hidden" name="category" value={category} /> : null}
            <button type="submit" className="absolute end-1 top-1 grid size-9 place-items-center rounded-xs text-sand-600 hover:bg-sand-100" aria-label={t.common.search}>
              <Search className="size-4" />
            </button>
          </div>
        </form>
        {categories.length ? (
          <nav aria-label={t.common.category} className="mt-8">
            <p className="eyebrow">{t.common.category}</p>
            <ul className="relative scrollbar-thin mt-3 flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-0.5 lg:overflow-visible">
              {[{ slug: "", nameBn: t.common.allCategories, nameEn: t.common.allCategories }, ...categories].map((c) => {
                const active = c.slug === category;
                const params = new URLSearchParams();
                if (c.slug) params.set("category", c.slug);
                if (q) params.set("q", q);
                const qs = params.toString();
                return (
                  <li key={c.slug || "all"} className="shrink-0">
                    <a
                      href={`${localePath(locale, "/notices")}${qs ? `?${qs}` : ""}`}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-10 items-center whitespace-nowrap rounded-sm border px-3 text-sm lg:border-0 lg:border-s-2 lg:rounded-none",
                        active ? "border-brand-700 bg-brand-50 font-semibold text-brand-800" : "border-sand-200 bg-white text-sand-700 hover:text-brand-800 lg:bg-transparent",
                      )}
                    >
                      {pickField(locale, c, "name")}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null}
      </aside>
      <div className="min-w-0 lg:col-span-9">
        <p className="text-sm text-sand-600" aria-live="polite">
          {result.total > 0 ? `${result.total.toLocaleString(locale === "bn" ? "bn-BD" : "en")} ${locale === "bn" ? "টি নোটিশ" : result.total === 1 ? "notice" : "notices"}` : null}
        </p>
        {result.items.length ? (
          <div className="mt-3 border-y border-sand-200 bg-white px-4 sm:px-2">
            <NoticeList notices={result.items} locale={locale} />
          </div>
        ) : (
          <EmptyState className="mt-3" title={q || category ? t.common.noResults : t.notices.none} />
        )}
        <Pagination locale={locale} page={result.page} pageCount={result.pageCount} basePath="/notices" query={{ q: q || undefined, category: category || undefined }} />
      </div>
    </div>
  );
}
