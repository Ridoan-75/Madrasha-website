import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Download, GraduationCap } from "lucide-react";
import { NoticeList } from "@/components/public/home/sections";
import { EmptyState, PageHero, RichText, SectionHeading } from "@/components/public/page-parts";
import { getDictionary, localePath, pick, pickField } from "@/lib/i18n";
import { formatDateOnly, formatDateTime, formatNumber } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { listNotices } from "@/server/queries/content";
import { getCurrentAdmission } from "@/server/queries/institution";
import { getSiteSettings } from "@/server/queries/site";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, path: "/admission", routeKey: "admission", title: getDictionary(locale).admission.title });
}

export default async function AdmissionPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const a = t.admission;
  const [admission, settings, notices] = await Promise.all([getCurrentAdmission(), getSiteSettings(), listNotices({ category: "admission", limit: 5 })]);
  const online = Boolean(admission?.acceptsOnline && settings.admissionFormEnabled);

  if (!admission) {
    return (
      <>
        <PageHero locale={locale} title={a.title} crumbs={[{ label: t.nav.admission }]} />
        <div className="container-page space-y-10 py-12">
          <EmptyState icon={GraduationCap} title={a.none} />
          {notices.items.length ? (
            <section>
              <SectionHeading title={a.notices} />
              <div className="mt-4 border-y border-sand-200 bg-white px-4"><NoticeList notices={notices.items} locale={locale} /></div>
            </section>
          ) : null}
        </div>
      </>
    );
  }

  const blocks = [
    { title: a.eligibility, html: pickField(locale, admission, "eligibility") },
    { title: a.requiredDocuments, html: pickField(locale, admission, "requiredDocuments") },
    { title: a.procedure, html: pickField(locale, admission, "procedure") },
    { title: a.fees, html: pickField(locale, admission, "fees") },
  ].filter((b) => b.html);

  return (
    <>
      <PageHero locale={locale} title={pickField(locale, admission, "title") || a.title} subtitle={pickField(locale, admission, "summary")} crumbs={[{ label: t.nav.admission }]}>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {online ? (
            <Link href={localePath(locale, "/admission/apply")} className="inline-flex h-11 items-center rounded-sm bg-brand-700 px-5 font-medium text-white hover:bg-brand-800">
              {a.applyOnline}
            </Link>
          ) : (
            <p className="text-sm text-sand-600">{a.closed}</p>
          )}
          {admission.applicationOpensAt || admission.applicationClosesAt ? (
            <p className="text-sm text-sand-700">
              <span className="font-medium">{a.applicationWindow}:</span>{" "}
              {[admission.applicationOpensAt ? formatDateTime(admission.applicationOpensAt, locale) : null, admission.applicationClosesAt ? formatDateTime(admission.applicationClosesAt, locale) : null].filter(Boolean).join(" – ")}
            </p>
          ) : null}
        </div>
      </PageHero>
      <div className="container-page grid gap-12 py-10 lg:grid-cols-12 lg:py-14">
        <div className="space-y-12 lg:col-span-8">
          {admission.classes.length ? (
            <section>
              <SectionHeading title={a.classes} />
              <div className="relative mt-5 overflow-x-auto border border-sand-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="bg-sand-100">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-semibold">{t.results.class}</th>
                      <th scope="col" className="px-4 py-3 font-semibold">{a.seats}</th>
                      <th scope="col" className="px-4 py-3 font-semibold"><span className="sr-only">Note</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-200">
                    {admission.classes.map((c) => (
                      <tr key={c.classId}>
                        <th scope="row" className="px-4 py-3 font-semibold text-brand-900">{pick(locale, c.nameBn, c.nameEn)}</th>
                        <td className="px-4 py-3 tabular">{c.seats ? formatNumber(c.seats, locale) : "—"}</td>
                        <td className="px-4 py-3 text-sand-600">{pick(locale, c.noteBn, c.noteEn)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
          {blocks.map((b) => (
            <section key={b.title}>
              <SectionHeading title={b.title} />
              <RichText html={b.html} className="mt-4" />
            </section>
          ))}
        </div>
        <aside className="space-y-6 lg:col-span-4">
          {admission.dates.length ? (
            <section className="border border-sand-200 bg-white">
              <h2 className="border-b-2 border-gold-400 bg-brand-800 px-4 py-3 font-semibold text-white">{a.importantDates}</h2>
              <ol className="divide-y divide-sand-200">
                {admission.dates.map((d) => (
                  <li key={d.id} className="flex gap-3 px-4 py-3 text-sm">
                    <CalendarDays className="mt-0.5 size-4 shrink-0 text-gold-600" aria-hidden />
                    <span>
                      <span className="block font-medium text-sand-900">{pick(locale, d.labelBn, d.labelEn)}</span>
                      <span className="text-sand-600">{formatDateOnly(d.date, locale)}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
          {admission.documents.length ? (
            <section className="border border-sand-200 bg-white p-4">
              <h2 className="font-semibold text-brand-950">{a.forms}</h2>
              <ul className="mt-3 space-y-2">
                {admission.documents.map((d) => (
                  <li key={d.id}>
                    <a href={d.file!.url} target="_blank" rel="noopener" className="flex min-h-10 items-center gap-2 text-sm font-medium text-brand-700 hover:underline">
                      <Download className="size-4 shrink-0" aria-hidden />
                      {pickField(locale, d, "title")}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {notices.items.length ? (
            <section className="border border-sand-200 bg-white px-4 pt-4">
              <h2 className="font-semibold text-brand-950">{a.notices}</h2>
              <NoticeList notices={notices.items} locale={locale} compact />
            </section>
          ) : null}
        </aside>
      </div>
    </>
  );
}
