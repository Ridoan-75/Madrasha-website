import type { Metadata } from "next";
import { Mail, Phone } from "lucide-react";
import { PersonPortrait } from "@/components/public/home/sections";
import { EmptyState, PageHero, SectionHeading } from "@/components/public/page-parts";
import { getDictionary, pickField, type Locale } from "@/lib/i18n";
import { formatDigits } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getPublicEmployees } from "@/server/queries/institution";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, path: "/teachers", routeKey: "teachers", title: getDictionary(locale).teachers.title });
}

type Person = Awaited<ReturnType<typeof getPublicEmployees>>[number];

function PeopleGrid({ people, locale }: { people: Person[]; locale: Locale }) {
  const t = getDictionary(locale);
  return (
    <ul className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
      {people.map((p) => (
        <li key={p.id} className="min-w-0">
          <PersonPortrait photo={p.photo} name={pickField(locale, p, "name")} />
          <h3 className="mt-3 font-semibold leading-snug text-brand-950">{pickField(locale, p, "name")}</h3>
          <p className="text-sm font-medium text-gold-700">{pickField(locale, p, "designation")}</p>
          {p.department ? <p className="text-sm text-sand-600">{pickField(locale, p.department, "name")}</p> : null}
          {pickField(locale, p, "qualification") ? (
            <p className="mt-2 text-sm text-sand-700">
              <span className="sr-only">{t.teachers.qualification}: </span>
              {pickField(locale, p, "qualification")}
            </p>
          ) : null}
          {pickField(locale, p, "bio") ? <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-sand-600">{pickField(locale, p, "bio")}</p> : null}
          <div className="mt-2 space-y-1 text-sm">
            {p.phone ? (
              <a href={`tel:${p.phone}`} className="flex items-center gap-1.5 text-brand-700 hover:underline">
                <Phone className="size-3.5" aria-hidden />
                {formatDigits(p.phone, locale)}
              </a>
            ) : null}
            {p.email ? (
              <a href={`mailto:${p.email}`} className="flex items-center gap-1.5 break-all text-brand-700 hover:underline">
                <Mail className="size-3.5 shrink-0" aria-hidden />
                {p.email}
              </a>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function TeachersPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const people = await getPublicEmployees();
  const teachers = people.filter((p) => p.type === "TEACHER");
  const staff = people.filter((p) => p.type === "STAFF");
  return (
    <>
      <PageHero locale={locale} title={t.teachers.title} crumbs={[{ label: t.nav.teachers }]} />
      <div className="container-page space-y-16 py-10 lg:py-14">
        {!people.length ? <EmptyState title={t.teachers.noTeachers} /> : null}
        {teachers.length ? (
          <section>
            <SectionHeading title={t.teachers.teachers} />
            <PeopleGrid people={teachers} locale={locale} />
          </section>
        ) : null}
        {staff.length ? (
          <section>
            <SectionHeading title={t.teachers.staff} />
            <PeopleGrid people={staff} locale={locale} />
          </section>
        ) : null}
      </div>
    </>
  );
}
