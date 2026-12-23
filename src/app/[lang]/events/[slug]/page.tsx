import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Image from "next/image";
import { CalendarDays, MapPin } from "lucide-react";
import { PageHero, PageSkeleton, RichText, SectionHeading } from "@/components/public/page-parts";
import { PhotoGrid } from "@/components/public/photo-grid";
import { JsonLd } from "@/components/public/json-ld";
import { getDictionary, pickField } from "@/lib/i18n";
import { formatDate, formatDateTime } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { stripHtml, truncate } from "@/lib/utils";
import { getEvent } from "@/server/queries/content";

export async function generateMetadata(props: PageProps<"/[lang]/events/[slug]">): Promise<Metadata> {
  const locale = await getLocale();
  const { slug } = await props.params;
  const e = await getEvent(decodeURIComponent(slug));
  if (!e) return { title: getDictionary(locale).errors.notFoundTitle, robots: { index: false } };
  return pageMetadata({
    locale,
    path: `/events/${e.slug}`,
    title: pickField(locale, e, "title"),
    description: pickField(locale, e, "summary") || truncate(stripHtml(pickField(locale, e, "description")), 160),
    image: e.cover?.url,
  });
}

export default function EventDetailPage(props: PageProps<"/[lang]/events/[slug]">) {
  return (
    <Suspense fallback={<PageSkeleton rows={3} />}>
      <EventDetail params={props.params} />
    </Suspense>
  );
}

async function EventDetail({ params }: { params: PageProps<"/[lang]/events/[slug]">["params"] }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const { slug } = await params;
  const event = await getEvent(decodeURIComponent(slug));
  if (!event) notFound();
  const title = pickField(locale, event, "title");
  const when = event.isAllDay
    ? [formatDate(event.startsAt, locale), event.endsAt ? formatDate(event.endsAt, locale) : null].filter(Boolean).join(" – ")
    : [formatDateTime(event.startsAt, locale, { hour: "numeric", minute: "2-digit" }), event.endsAt ? formatDateTime(event.endsAt, locale, { hour: "numeric", minute: "2-digit" }) : null].filter(Boolean).join(" – ");
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Event",
          name: title,
          startDate: new Date(event.startsAt).toISOString(),
          endDate: event.endsAt ? new Date(event.endsAt).toISOString() : undefined,
          location: pickField(locale, event, "venue") ? { "@type": "Place", name: pickField(locale, event, "venue") } : undefined,
          eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        }}
      />
      <PageHero locale={locale} title={title} crumbs={[{ label: t.nav.events, href: "/events" }, { label: truncate(title, 60) }]} />
      <div className="container-page grid gap-12 py-10 lg:grid-cols-12 lg:py-14">
        <article className="min-w-0 lg:col-span-8">
          {event.cover ? (
            <Image src={event.cover.url} alt={pickField(locale, event.cover, "alt") || title} width={event.cover.width ?? 1600} height={event.cover.height ?? 900} sizes="(min-width: 1024px) 60vw, 100vw" className="mb-8 w-full object-cover" priority />
          ) : null}
          {pickField(locale, event, "summary") ? <p className="mb-6 text-lg leading-relaxed text-sand-800">{pickField(locale, event, "summary")}</p> : null}
          <RichText html={pickField(locale, event, "description")} />
        </article>
        <aside className="lg:col-span-4">
          <dl className="space-y-5 border border-sand-200 bg-white p-5">
            <div className="flex gap-3">
              <CalendarDays className="mt-1 size-5 shrink-0 text-gold-600" aria-hidden />
              <div>
                <dt className="text-sm text-sand-500">{t.events.when}</dt>
                <dd className="font-medium text-sand-900">{when}</dd>
              </div>
            </div>
            {pickField(locale, event, "venue") ? (
              <div className="flex gap-3">
                <MapPin className="mt-1 size-5 shrink-0 text-gold-600" aria-hidden />
                <div>
                  <dt className="text-sm text-sand-500">{t.events.where}</dt>
                  <dd className="font-medium text-sand-900">{pickField(locale, event, "venue")}</dd>
                </div>
              </div>
            ) : null}
          </dl>
        </aside>
      </div>
      {event.album?.images.length ? (
        <section className="container-page pb-14">
          <SectionHeading title={t.events.photos} />
          <div className="mt-6">
            <PhotoGrid
              photos={event.album.images.map((i, n) => ({ id: String(n), url: i.image!.url, width: i.image!.width, height: i.image!.height, alt: pickField(locale, i, "caption"), caption: pickField(locale, i, "caption") }))}
              labels={{ lightbox: t.gallery.lightbox, close: t.common.close, prev: t.common.previous, next: t.common.next, counterTemplate: t.gallery.imageOf }}
            bengaliDigits={locale === "bn"}
            />
          </div>
        </section>
      ) : null}
    </>
  );
}
