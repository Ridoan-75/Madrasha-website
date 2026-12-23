import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState, PageHero, PageSkeleton } from "@/components/public/page-parts";
import { RoutinePicker } from "@/components/public/routine-picker";
import { getDictionary, pick, type Locale } from "@/lib/i18n";
import { formatClock, formatDate } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { getPublishedRoutine, getRoutineIndex } from "@/server/queries/institution";

const DAYS = ["SAT", "SUN", "MON", "TUE", "WED", "THU", "FRI"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, path: "/academics/routine", routeKey: "routine", title: getDictionary(locale).academics.routine });
}

export default async function RoutinePage(props: PageProps<"/[lang]/academics/routine">) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return (
    <>
      <PageHero locale={locale} title={t.academics.routine} crumbs={[{ label: t.nav.academics, href: "/academics" }, { label: t.nav.routine }]} />
      <Suspense fallback={<PageSkeleton rows={3} />}>
        <RoutineView locale={locale} searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function RoutineView({ locale, searchParams }: { locale: Locale; searchParams: PageProps<"/[lang]/academics/routine">["searchParams"] }) {
  const t = getDictionary(locale);
  const sp = await searchParams;
  const index = await getRoutineIndex();
  if (!index.length) {
    return (
      <div className="container-page py-12">
        <EmptyState title={t.academics.noRoutine} />
      </div>
    );
  }
  const requested = typeof sp.section === "string" ? sp.section : "";
  const sectionId = index.some((r) => r.sectionId === requested) ? requested : index[0].sectionId;
  const routine = await getPublishedRoutine(sectionId);
  const classes = [...new Map(index.map((r) => [r.classId, { id: r.classId, name: pick(locale, r.classNameBn, r.classNameEn) }])).values()];
  const sections = index.map((r) => ({ id: r.sectionId, classId: r.classId, name: r.sectionName }));
  const times = routine ? [...new Set(routine.slots.map((s) => `${s.startTime}|${s.endTime}`))].sort() : [];
  const daysUsed = routine ? DAYS.filter((d) => routine.slots.some((s) => s.day === d)) : [];

  return (
    <div className="container-page py-10 lg:py-14">
      <RoutinePicker
        classes={classes}
        sections={sections}
        selectedSection={sectionId}
        labels={{ class: t.academics.selectClass, section: t.academics.selectSection, show: t.academics.show }}
      />
      {!routine ? (
        <EmptyState className="mt-8" title={t.academics.noRoutine} />
      ) : (
        <section className="mt-8" aria-labelledby="routine-title">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="routine-title" className="font-display text-2xl font-semibold text-brand-950">
              {pick(locale, routine.classNameBn, routine.classNameEn)} — {routine.sectionName}
            </h2>
            <p className="text-sm text-sand-500">
              {routine.yearName} · {t.common.updatedOn}: {formatDate(routine.updatedAt, locale)}
            </p>
          </div>
          {pick(locale, routine.noteBn, routine.noteEn) ? <p className="mt-2 text-sand-700">{pick(locale, routine.noteBn, routine.noteEn)}</p> : null}

          {/* Desktop: full timetable grid */}
          <div className="relative mt-6 hidden overflow-x-auto border border-sand-200 bg-white md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-brand-800 text-white">
                  <th scope="col" className="sticky left-0 bg-brand-800 px-3 py-3 text-left font-semibold">{t.academics.period}</th>
                  {times.map((tm) => {
                    const [a, b] = tm.split("|");
                    return (
                      <th key={tm} scope="col" className="whitespace-nowrap px-3 py-3 text-center font-medium">
                        {formatClock(a, locale)}
                        <span className="block text-xs font-normal text-white/70">{formatClock(b, locale)}</span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {daysUsed.map((d) => (
                  <tr key={d} className="border-t border-sand-200">
                    <th scope="row" className="sticky left-0 whitespace-nowrap bg-sand-50 px-3 py-3 text-left font-semibold text-brand-900">{t.academics.days[d]}</th>
                    {times.map((tm) => {
                      const slot = routine.slots.find((s) => s.day === d && `${s.startTime}|${s.endTime}` === tm);
                      return (
                        <td key={tm} className={cn("border-s border-sand-200 px-3 py-2.5 text-center align-top", !slot && "bg-sand-50/40")}>
                          {slot ? (
                            <>
                              <span className="block font-medium text-sand-900">{pick(locale, slot.labelBn, slot.labelEn)}</span>
                              {pick(locale, slot.teacherBn, slot.teacherEn) ? <span className="block text-xs text-sand-600">{pick(locale, slot.teacherBn, slot.teacherEn)}</span> : null}
                              {slot.room ? <span className="block text-xs text-sand-500">{t.academics.room} {slot.room}</span> : null}
                            </>
                          ) : (
                            <span aria-label="—" className="text-sand-300">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: one list per day */}
          <div className="mt-6 space-y-4 md:hidden">
            {daysUsed.map((d) => (
              <section key={d} className="border border-sand-200 bg-white">
                <h3 className="bg-brand-800 px-4 py-2 font-semibold text-white">{t.academics.days[d]}</h3>
                <ol className="divide-y divide-sand-200">
                  {routine.slots
                    .filter((s) => s.day === d)
                    .map((s) => (
                      <li key={s.id} className="flex gap-4 px-4 py-3">
                        <span className="w-24 shrink-0 text-sm text-sand-600 tabular">
                          {formatClock(s.startTime, locale)}
                          <span className="block text-xs">{formatClock(s.endTime, locale)}</span>
                        </span>
                        <span className="min-w-0">
                          <span className="block font-medium text-sand-900">{pick(locale, s.labelBn, s.labelEn)}</span>
                          {pick(locale, s.teacherBn, s.teacherEn) ? <span className="block text-sm text-sand-600">{pick(locale, s.teacherBn, s.teacherEn)}</span> : null}
                        </span>
                      </li>
                    ))}
                </ol>
              </section>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
