import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHero } from "@/components/public/page-parts";
import { getDictionary, pickField } from "@/lib/i18n";
import { formatDateOnly, formatDateTime } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getCalendar } from "@/server/queries/institution";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, path: "/academics/calendar", routeKey: "calendar", title: getDictionary(locale).academics.calendar });
}

const tone = { HOLIDAY: "danger", EXAM: "gold", ACADEMIC: "brand", EVENT: "info", OTHER: "neutral" } as const;

export default async function CalendarPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const cal = await getCalendar();
  const months = new Map<string, typeof cal.events>();
  for (const e of cal.events) {
    const key = new Date(e.startsOn).toISOString().slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), e]);
  }
  const holidays = cal.events.filter((e) => e.type === "HOLIDAY");
  return (
    <>
      <PageHero
        locale={locale}
        title={t.academics.calendar}
        subtitle={cal.yearName ? `${t.results.year}: ${cal.yearName}` : undefined}
        crumbs={[{ label: t.nav.academics, href: "/academics" }, { label: t.nav.calendar }]}
      />
      <div className="container-page grid gap-12 py-10 lg:grid-cols-12 lg:py-14">
        <div className="lg:col-span-8">
          {!cal.events.length ? <EmptyState title={t.common.emptyTitle} body={t.common.emptyBody} /> : null}
          <div className="space-y-10">
            {[...months.entries()].map(([month, events]) => (
              <section key={month} aria-labelledby={`m-${month}`}>
                <h2 id={`m-${month}`} className="border-b border-sand-200 pb-2 font-display text-xl font-semibold text-brand-950">
                  {formatDateTime(`${month}-01T00:00:00Z`, locale, { timeZone: "UTC", day: undefined })}
                </h2>
                <ol className="mt-3 space-y-2">
                  {events.map((e) => (
                    <li key={e.id} className="flex flex-col gap-1 border-s-2 border-sand-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:gap-6" style={{ borderInlineStartColor: e.type === "HOLIDAY" ? "var(--color-danger-600)" : undefined }}>
                      <span className="w-44 shrink-0 text-sm font-medium text-sand-700">
                        {formatDateOnly(e.startsOn, locale, "short")}
                        {e.endsOn && String(e.endsOn) !== String(e.startsOn) ? ` – ${formatDateOnly(e.endsOn, locale, "short")}` : ""}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-sand-900">{pickField(locale, e, "title")}</span>
                        {pickField(locale, e, "description") ? <span className="block text-sm text-sand-600">{pickField(locale, e, "description")}</span> : null}
                      </span>
                      <Badge tone={tone[e.type]} className="self-start sm:self-center">{t.academics.eventTypes[e.type]}</Badge>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        </div>
        {holidays.length ? (
          <aside className="lg:col-span-4">
            <div className="border border-sand-200 bg-white">
              <h2 className="border-b-2 border-gold-400 bg-brand-800 px-4 py-3 font-semibold text-white">{t.academics.holidays}</h2>
              <ul className="divide-y divide-sand-200">
                {holidays.map((h) => (
                  <li key={h.id} className="px-4 py-3 text-sm">
                    <span className="block font-medium text-sand-900">{pickField(locale, h, "title")}</span>
                    <span className="text-sand-600">
                      {formatDateOnly(h.startsOn, locale, "short")}
                      {h.endsOn && String(h.endsOn) !== String(h.startsOn) ? ` – ${formatDateOnly(h.endsOn, locale, "short")}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        ) : null}
      </div>
    </>
  );
}
