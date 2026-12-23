import type { Metadata } from "next";
import Image from "next/image";
import { Building2, Eye, Target } from "lucide-react";
import { PersonPortrait } from "@/components/public/home/sections";
import { EmptyState, PageHero, RichText, SectionHeading } from "@/components/public/page-parts";
import { getDictionary, pick, pickField } from "@/lib/i18n";
import { formatDigits } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getAboutContent } from "@/server/queries/institution";
import { getSiteSettings } from "@/server/queries/site";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, path: "/about", routeKey: "about", title: getDictionary(locale).about.title });
}

export default async function AboutPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const [about, settings] = await Promise.all([getAboutContent(), getSiteSettings()]);
  const history = pick(locale, about.historyBn, about.historyEn);
  const mission = pick(locale, about.missionBn, about.missionEn);
  const vision = pick(locale, about.visionBn, about.visionEn);
  const objectives = pick(locale, about.objectivesBn, about.objectivesEn);
  const values = pick(locale, about.valuesBn, about.valuesEn);
  const recognition = pick(locale, about.recognitionBn, about.recognitionEn);
  const infrastructure = pick(locale, about.infrastructureBn, about.infrastructureEn);
  const founderName = pickField(locale, about.founder, "name");
  const principal = settings.principal;
  const principalMessage = pick(locale, principal.messageBn, principal.messageEn);
  const principalName = pick(locale, principal.nameBn, principal.nameEn);
  const affiliation = pick(locale, settings.affiliationBn, settings.affiliationEn);
  const nothing = !history && !mission && !vision && !objectives && !founderName && !principalMessage && !about.committee.length && !about.facilities.length;

  return (
    <>
      <PageHero locale={locale} title={t.about.title} subtitle={pick(locale, settings.taglineBn, settings.taglineEn)} crumbs={[{ label: t.nav.about }]} />
      {nothing ? (
        <div className="container-page py-14">
          <EmptyState title={t.common.emptyTitle} body={t.common.emptyBody} />
        </div>
      ) : null}

      {history || settings.establishedYear || affiliation ? (
        <section className="container-page grid gap-10 py-12 lg:grid-cols-12 lg:py-16">
          <div className="lg:col-span-8">
            <SectionHeading eyebrow={t.about.history} title={t.about.history} />
            <RichText html={history} className="mt-5" />
          </div>
          <dl className="h-fit space-y-5 border-s-2 border-gold-400 bg-white p-6 lg:col-span-4">
            {settings.establishedYear ? (
              <div>
                <dt className="text-sm text-sand-500">{t.about.established}</dt>
                <dd className="font-display text-3xl font-semibold text-brand-900">{formatDigits(settings.establishedYear, locale)}</dd>
              </div>
            ) : null}
            {settings.eiin ? (
              <div>
                <dt className="text-sm text-sand-500">{t.facts.eiin}</dt>
                <dd className="font-semibold text-brand-900 tabular">{formatDigits(settings.eiin, locale)}</dd>
              </div>
            ) : null}
            {affiliation ? (
              <div>
                <dt className="text-sm text-sand-500">{t.facts.affiliation}</dt>
                <dd className="font-medium text-brand-900">{affiliation}</dd>
              </div>
            ) : null}
          </dl>
        </section>
      ) : null}

      {mission || vision ? (
        <section className="bg-white py-12 lg:py-16">
          <div className="container-page grid gap-6 md:grid-cols-2">
            {[
              { icon: Target, title: t.about.mission, html: mission },
              { icon: Eye, title: t.about.vision, html: vision },
            ]
              .filter((b) => b.html)
              .map((b) => (
                <article key={b.title} className="border border-sand-200 bg-sand-50 p-6 sm:p-8">
                  <b.icon className="size-6 text-gold-600" aria-hidden />
                  <h2 className="mt-4 font-display text-2xl font-semibold text-brand-950">{b.title}</h2>
                  <RichText html={b.html} className="mt-3" />
                </article>
              ))}
          </div>
        </section>
      ) : null}

      {objectives || values ? (
        <section className="container-page grid gap-12 py-12 lg:grid-cols-2 lg:py-16">
          {objectives ? (
            <div>
              <SectionHeading title={t.about.objectives} />
              <RichText html={objectives} className="mt-5" />
            </div>
          ) : null}
          {values ? (
            <div>
              <SectionHeading title={t.about.values} />
              <RichText html={values} className="mt-5" />
            </div>
          ) : null}
        </section>
      ) : null}

      {founderName || principalMessage ? (
        <section className="bg-white py-12 lg:py-16">
          <div className="container-page grid gap-12 lg:grid-cols-2">
            {founderName ? (
              <article>
                <SectionHeading eyebrow={t.about.founder} title={founderName} subtitle={pickField(locale, about.founder, "title")} />
                <div className="mt-6 flex flex-col gap-6 sm:flex-row">
                  {about.founder.photo ? <Image src={about.founder.photo.url} alt={founderName} width={240} height={300} className="h-60 w-48 shrink-0 object-cover ring-1 ring-sand-200" /> : null}
                  <RichText html={pickField(locale, about.founder, "bio")} />
                </div>
              </article>
            ) : null}
            {principalMessage ? (
              <article id="principal" className="scroll-mt-24">
                <SectionHeading
                  eyebrow={t.about.principal}
                  title={pick(locale, principal.messageTitleBn, principal.messageTitleEn) || t.home.principalMessage}
                  subtitle={[principalName, pick(locale, principal.designationBn, principal.designationEn)].filter(Boolean).join(", ")}
                />
                <div className="mt-6 flex flex-col gap-6 sm:flex-row">
                  {principal.photo ? <Image src={principal.photo.url} alt={principalName} width={240} height={300} className="h-60 w-48 shrink-0 object-cover ring-1 ring-sand-200" /> : null}
                  <RichText html={principalMessage} />
                </div>
              </article>
            ) : null}
          </div>
        </section>
      ) : null}

      {about.committee.length ? (
        <section id="committee" className="container-page scroll-mt-24 py-12 lg:py-16">
          <SectionHeading eyebrow={t.about.committee} title={t.about.committee} subtitle={t.about.committeeSub} />
          <ul className="mt-10 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
            {about.committee.map((m) => (
              <li key={m.id}>
                <PersonPortrait photo={m.photo} name={pickField(locale, m, "name")} />
                <p className="mt-3 font-semibold leading-snug text-brand-950">{pickField(locale, m, "name")}</p>
                <p className="text-sm font-medium text-gold-700">{pickField(locale, m, "role")}</p>
                {pickField(locale, m, "occupation") ? <p className="text-sm text-sand-600">{pickField(locale, m, "occupation")}</p> : null}
                {m.phone ? <a href={`tel:${m.phone}`} className="text-sm text-brand-700 hover:underline">{formatDigits(m.phone, locale)}</a> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {recognition ? (
        <section className="bg-white py-12 lg:py-16">
          <div className="container-page max-w-4xl">
            <SectionHeading title={t.about.recognition} />
            <RichText html={recognition} className="mt-5" />
          </div>
        </section>
      ) : null}

      {infrastructure || about.facilities.length ? (
        <section id="infrastructure" className="container-page scroll-mt-24 py-12 lg:py-16">
          <SectionHeading eyebrow={t.about.infrastructure} title={t.about.infrastructure} />
          {infrastructure ? <RichText html={infrastructure} className="mt-5" /> : null}
          {about.facilities.length ? (
            <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {about.facilities.map((f) => (
                <li key={f.id} className="border border-sand-200 bg-white">
                  {f.image ? (
                    <div className="relative aspect-[16/10] bg-sand-100">
                      <Image src={f.image.url} alt={pickField(locale, f, "title")} fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" className="object-cover" />
                    </div>
                  ) : null}
                  <div className="p-5">
                    {!f.image ? <Building2 className="mb-3 size-6 text-gold-600" aria-hidden /> : null}
                    <h3 className="font-display text-lg font-semibold text-brand-950">{pickField(locale, f, "title")}</h3>
                    {pickField(locale, f, "description") ? <p className="mt-2 text-sm leading-relaxed text-sand-700">{pickField(locale, f, "description")}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
