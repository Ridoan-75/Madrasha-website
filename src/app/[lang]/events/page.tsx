import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import { DateBadge, EmptyState, PageHero, PageSkeleton, Pagination, SectionHeading } from "@/components/public/page-parts";
import { getDictionary, localePath, pickField, type Locale } from "@/lib/i18n";
import { formatDate, formatDateTime } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { listEvents } from "@/server/queries/content";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, path: "/events", routeKey: "events", title: getDictionary(locale).events.title });
}

export default async function EventsPage(props: PageProps<"/[lang]/events">) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return (
    <>
      <PageHero locale={locale} title={t.events.title} crumbs={[{ label: t.nav.events }]} />
      <Suspense fallback={<PageSkeleton />}>
        <EventLists locale={locale} searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

type EventItem = Awaited<ReturnType<typeof listEvents>>["items"][number];

function EventRow({ e, locale }: { e: EventItem; locale: Locale }) {
  return (
    <li>
      <Link href={localePath(locale, `/events/${e.slug}`)} className="group flex flex-col gap-4 border border-sand-200 bg-white p-4 hover:border-brand-300 sm:flex-row sm:items-center">
        <div className="flex gap-4 sm:contents">
          <DateBadge date={e.startsAt} locale={locale} />
          {e.cover ? (
            <div className="relative hidden h-20 w-32 shrink-0 overflow-hidden bg-sand-100 sm:block">
              <Image src={e.cover.url} alt="" fill sizes="128px" className="object-cover" />
            </div>
          ) : null}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-semibold leading-snug text-brand-950 group-hover:text-brand-700">{pickField(locale, e, "title")}</h3>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-sand-600">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3.5" aria-hidden />
              {e.isAllDay ? formatDate(e.startsAt, locale) : formatDateTime(e.startsAt, locale, { hour: "numeric", minute: "2-digit" })}
            </span>
            {pickField(locale, e, "venue") ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-3.5" aria-hidden />
                {pickField(locale, e, "venue")}
              </span>
            ) : null}
          </p>
          {pickField(locale, e, "summary") ? <p className="mt-2 line-clamp-2 text-sm text-sand-700">{pickField(locale, e, "summary")}</p> : null}
        </div>
      </Link>
    </li>
  );
}

async function EventLists({ locale, searchParams }: { locale: Locale; searchParams: PageProps<"/[lang]/events">["searchParams"] }) {
  const t = getDictionary(locale);
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const [upcoming, past] = await Promise.all([page === 1 ? listEvents({ when: "upcoming", limit: 20 }) : null, listEvents({ when: "past", page })]);
  const nothing = !upcoming?.items.length && !past.items.length;
  return (
    <div className="container-page space-y-14 py-10 lg:py-14">
      {nothing ? <EmptyState title={t.events.none} /> : null}
      {upcoming?.items.length ? (
        <section>
          <SectionHeading title={t.events.upcoming} />
          <ul className="mt-6 space-y-3">{upcoming.items.map((e) => <EventRow key={e.slug} e={e} locale={locale} />)}</ul>
        </section>
      ) : null}
      {past.items.length ? (
        <section>
          <SectionHeading title={t.events.past} />
          <ul className="mt-6 space-y-3">{past.items.map((e) => <EventRow key={e.slug} e={e} locale={locale} />)}</ul>
          <Pagination locale={locale} page={past.page} pageCount={past.pageCount} basePath="/events" />
        </section>
      ) : null}
    </div>
  );
}
