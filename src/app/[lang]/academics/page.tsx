import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarRange, Clock, FileText } from "lucide-react";
import { EmptyState, PageHero, RichText, SectionHeading } from "@/components/public/page-parts";
import { getDictionary, localePath, pickField } from "@/lib/i18n";
import { formatClock, formatDateOnly } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getAcademicOverview, getExamSchedules } from "@/server/queries/institution";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, path: "/academics", routeKey: "academics", title: getDictionary(locale).academics.title });
}

export default async function AcademicsPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const [data, exams] = await Promise.all([getAcademicOverview(), getExamSchedules()]);
  const links = [
    { href: "/academics/routine", label: t.nav.routine, icon: Clock },
    { href: "/academics/calendar", label: t.nav.calendar, icon: CalendarRange },
    { href: "/academics/documents", label: t.nav.documents, icon: FileText },
  ];
  const nothing = !data.programs.length && !data.classes.length && !data.departments.length && !exams.length;

  return (
    <>
      <PageHero locale={locale} title={t.academics.title} crumbs={[{ label: t.nav.academics }]}>
        <ul className="mt-6 flex flex-wrap gap-2">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={localePath(locale, l.href)} className="inline-flex h-10 items-center gap-2 rounded-sm border border-sand-300 bg-white px-4 text-sm font-medium text-brand-900 hover:border-brand-600">
                <l.icon className="size-4 text-gold-600" aria-hidden />
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </PageHero>
      <div className="container-page space-y-16 py-10 lg:py-14">
        {nothing ? <EmptyState title={t.common.emptyTitle} body={t.common.emptyBody} /> : null}

        {data.programs.length ? (
          <section>
            <SectionHeading title={t.academics.programs} />
            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              {data.programs.map((p) => {
                const classes = data.classes.filter((c) => c.programId === p.id);
                return (
                  <article key={p.id} className="border border-sand-200 bg-white p-6">
                    <h3 className="font-display text-xl font-semibold text-brand-950">{pickField(locale, p, "name")}</h3>
                    <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                      {pickField(locale, p, "level") ? (
                        <div className="flex gap-1.5">
                          <dt className="text-sand-500">{t.academics.level}:</dt>
                          <dd className="font-medium text-sand-800">{pickField(locale, p, "level")}</dd>
                        </div>
                      ) : null}
                      {pickField(locale, p, "duration") ? (
                        <div className="flex gap-1.5">
                          <dt className="text-sand-500">{t.academics.duration}:</dt>
                          <dd className="font-medium text-sand-800">{pickField(locale, p, "duration")}</dd>
                        </div>
                      ) : null}
                    </dl>
                    <RichText html={pickField(locale, p, "description")} className="mt-4 text-[0.9375rem]" />
                    {classes.length ? (
                      <ul className="mt-5 flex flex-wrap gap-2 border-t border-sand-200 pt-4">
                        {classes.map((c) => (
                          <li key={c.id} className="bg-brand-50 px-2.5 py-1 text-sm font-medium text-brand-800">
                            {pickField(locale, c, "name")}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </section>
        ) : null}

        {data.classes.length ? (
          <section>
            <SectionHeading title={t.academics.classes} />
            <div className="relative mt-6 overflow-x-auto border border-sand-200 bg-white">
              <table className="w-full min-w-[32rem] text-left text-sm">
                <thead className="bg-sand-100 text-sand-700">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">{t.academics.selectClass}</th>
                    <th scope="col" className="px-4 py-3 font-semibold">{t.teachers.department}</th>
                    <th scope="col" className="px-4 py-3 font-semibold"><span className="sr-only">Description</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-200">
                  {data.classes.map((c) => (
                    <tr key={c.id}>
                      <th scope="row" className="px-4 py-3 font-semibold text-brand-900">{pickField(locale, c, "name")}</th>
                      <td className="px-4 py-3 text-sand-700">{c.department ? pickField(locale, c.department, "name") : "—"}</td>
                      <td className="px-4 py-3 text-sand-600">{pickField(locale, c, "description")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {data.departments.length ? (
          <section>
            <SectionHeading title={t.academics.departments} />
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.departments.map((d) => (
                <li key={d.id} className="border-s-2 border-gold-400 bg-white p-5">
                  <h3 className="font-semibold text-brand-950">{pickField(locale, d, "name")}</h3>
                  {pickField(locale, d, "description") ? <p className="mt-1 text-sm text-sand-600">{pickField(locale, d, "description")}</p> : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {exams.length ? (
          <section>
            <SectionHeading title={t.academics.examRoutine} />
            <div className="mt-6 space-y-8">
              {exams.map((e) => (
                <article key={e.id}>
                  <h3 className="font-display text-xl font-semibold text-brand-950">{pickField(locale, e, "name")}</h3>
                  <div className="mt-4 grid gap-4 lg:grid-cols-2">
                    {e.classes.map((c) => (
                      <div key={c.classNameEn + c.classNameBn} className="relative overflow-x-auto border border-sand-200 bg-white">
                        <table className="w-full text-left text-sm">
                          <caption className="bg-brand-800 px-4 py-2 text-left font-semibold text-white">{locale === "bn" ? c.classNameBn || c.classNameEn : c.classNameEn || c.classNameBn}</caption>
                          <thead className="bg-sand-100">
                            <tr>
                              <th scope="col" className="px-4 py-2 font-semibold">{t.common.date}</th>
                              <th scope="col" className="px-4 py-2 font-semibold">{t.academics.subject}</th>
                              <th scope="col" className="px-4 py-2 font-semibold">{t.common.time}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-sand-200">
                            {c.subjects.map((s) => (
                              <tr key={s.id}>
                                <td className="whitespace-nowrap px-4 py-2">{formatDateOnly(s.examDate, locale, "short")}</td>
                                <td className="px-4 py-2 font-medium">{pickField(locale, s, "name")}</td>
                                <td className="whitespace-nowrap px-4 py-2 text-sand-600">{s.startTime ? `${formatClock(s.startTime, locale)}${s.endTime ? ` – ${formatClock(s.endTime, locale)}` : ""}` : "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <nav aria-label={t.nav.academics} className="grid gap-3 sm:grid-cols-3">
          {links.map((l) => (
            <Link key={l.href} href={localePath(locale, l.href)} className="group flex items-center justify-between gap-3 border border-sand-200 bg-white p-5 hover:border-brand-400">
              <span className="flex items-center gap-3 font-semibold text-brand-900">
                <l.icon className="size-5 text-gold-600" aria-hidden />
                {l.label}
              </span>
              <ArrowRight className="size-4 text-sand-400 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden />
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}
