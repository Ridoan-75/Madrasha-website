import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, FileText, GraduationCap, MapPin, Phone, Mail, Pin, Trophy } from "lucide-react";
import { getDictionary, localePath, pick, pickField, type Locale } from "@/lib/i18n";
import { formatDate, formatDateTime, formatDigits, formatNumber } from "@/lib/i18n/format";
import { sanitizeHref, stripHtml, truncate } from "@/lib/utils";
import type { getAcademicOverview, getAchievements, getCurrentAdmission, getHomeLayout, getInstitutionFacts, getPublicEmployees } from "@/server/queries/institution";
import type { listAlbums, listEvents, listNews, listNotices } from "@/server/queries/content";
import type { SiteSettings } from "@/server/queries/site";
import { DateBadge, RichText, SectionHeading, ViewAllLink } from "../page-parts";
import { GeometricPattern, OrnamentDivider, StarEmblem } from "../ornament";
import { HeroCarousel } from "./hero-carousel";

type Home = Awaited<ReturnType<typeof getHomeLayout>>;
type Notices = Awaited<ReturnType<typeof listNotices>>["items"];
type Section = Home["sections"][number];

export function sectionTitle(section: Section | undefined, locale: Locale, fallback: string) {
  return (section && pick(locale, section.titleBn, section.titleEn)) || fallback;
}
export function sectionSubtitle(section: Section | undefined, locale: Locale, fallback = "") {
  return (section && pick(locale, section.subtitleBn, section.subtitleEn)) || fallback;
}

// ───────────────────────── Hero ─────────────────────────

export function Hero({ home, settings, locale }: { home: Home; settings: SiteSettings; locale: Locale }) {
  const t = getDictionary(locale);
  const h = home.hero;
  const name = pick(locale, settings.nameBn, settings.nameEn);
  const eyebrow = pick(locale, h.eyebrowBn, h.eyebrowEn) || pick(locale, settings.affiliationBn, settings.affiliationEn);
  const title = pick(locale, h.titleBn, h.titleEn) || name;
  const subtitle = pick(locale, h.subtitleBn, h.subtitleEn) || pick(locale, settings.taglineBn, settings.taglineEn);
  const ctas = [
    { label: pick(locale, h.primaryCta.labelBn, h.primaryCta.labelEn) || t.nav.admission, href: sanitizeHref(h.primaryCta.href) || "/admission", primary: true },
    { label: pick(locale, h.secondaryCta.labelBn, h.secondaryCta.labelEn) || t.nav.results, href: sanitizeHref(h.secondaryCta.href) || "/results", primary: false },
  ];
  const resolve = (href: string) => (href.startsWith("/") && !href.startsWith(`/${locale}`) ? localePath(locale, href) : href);
  const slides = h.slides.map((s) => ({
    id: s.id,
    url: s.image!.url,
    width: s.image!.width,
    height: s.image!.height,
    alt: pick(locale, s.altBn, s.altEn) || pick(locale, s.captionBn, s.captionEn) || name,
    caption: pick(locale, s.captionBn, s.captionEn),
  }));

  return (
    <section className="relative overflow-hidden bg-white">
      <div className="container-page grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-12 lg:gap-12 lg:py-16">
        <div className="lg:col-span-6">
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <h1 className="mt-3 font-display text-[2rem] font-semibold leading-[1.15] text-brand-950 sm:text-5xl lg:text-[3.25rem]">{title}</h1>
          {settings.nameAr ? (
            <p lang="ar" dir="rtl" className="mt-3 font-arabic text-xl text-gold-700">
              {settings.nameAr}
            </p>
          ) : null}
          {subtitle ? <p className="mt-5 max-w-xl text-lg leading-relaxed text-sand-700">{subtitle}</p> : null}
          <div className="mt-8 flex flex-wrap gap-3">
            {ctas.map((c) => (
              <Link
                key={c.href}
                href={resolve(c.href)}
                className={
                  c.primary
                    ? "inline-flex h-12 items-center gap-2 rounded-sm bg-brand-700 px-6 font-medium text-white shadow-card hover:bg-brand-800"
                    : "inline-flex h-12 items-center gap-2 rounded-sm border border-sand-300 bg-white px-6 font-medium text-brand-900 hover:border-brand-700"
                }
              >
                {c.label}
                {c.primary ? <ArrowRight className="size-4 rtl:rotate-180" aria-hidden /> : null}
              </Link>
            ))}
          </div>
          {settings.establishedYear || settings.eiin ? (
            <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4 border-t border-sand-200 pt-6">
              {settings.establishedYear ? (
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-sand-500 [&:lang(bn)]:normal-case [&:lang(bn)]:text-sm">{t.facts.established}</dt>
                  <dd className="mt-1 font-display text-2xl font-semibold text-brand-900">{formatDigits(settings.establishedYear, locale)}</dd>
                </div>
              ) : null}
              {settings.eiin ? (
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-sand-500 [&:lang(bn)]:normal-case [&:lang(bn)]:text-sm">{t.facts.eiin}</dt>
                  <dd className="mt-1 font-display text-2xl font-semibold text-brand-900 tabular">{formatDigits(settings.eiin, locale)}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}
        </div>
        <div className="relative lg:col-span-6">
          {slides.length ? (
            <div className="relative">
              <div aria-hidden className="absolute -inset-3 -z-0 hidden border border-gold-300 sm:block lg:-inset-4" />
              <div className="relative">
                <HeroCarousel slides={slides} labels={{ prev: t.common.previous, next: t.common.next, slide: name }} />
              </div>
            </div>
          ) : (
            <div className="relative grid aspect-[4/3] place-items-center overflow-hidden bg-brand-900 text-gold-300 sm:aspect-[16/11]">
              <GeometricPattern id="hero-fallback" opacity={0.35} />
              <div className="relative flex flex-col items-center gap-4 px-8 text-center">
                <StarEmblem className="size-20" strokeWidth={1} />
                <p className="font-display text-xl text-white">{name}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// ───────────────────────── Notice board ─────────────────────────

export function NoticeList({ notices, locale, compact = false }: { notices: Notices; locale: Locale; compact?: boolean }) {
  const t = getDictionary(locale);
  return (
    <ul className="divide-y divide-sand-200">
      {notices.map((n) => (
        <li key={n.slug}>
          <Link href={localePath(locale, `/notices/${n.slug}`)} className="group flex gap-4 py-4 hover:bg-sand-50/70 sm:px-2">
            <DateBadge date={n.publishedAt} locale={locale} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-sand-600">
                {n.isPinned ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-gold-700">
                    <Pin className="size-3" aria-hidden />
                    {t.common.pinned}
                  </span>
                ) : null}
                {n.category ? <span className="font-medium text-brand-700">{pickField(locale, n.category, "name")}</span> : null}
                <time dateTime={new Date(n.publishedAt).toISOString()} className="sr-only">
                  {formatDate(n.publishedAt, locale)}
                </time>
              </div>
              <p className="mt-0.5 font-medium leading-snug text-sand-900 group-hover:text-brand-800 group-hover:underline group-hover:decoration-gold-400 group-hover:underline-offset-4">
                {pickField(locale, n, "title")}
              </p>
              {!compact && pickField(locale, n, "summary") ? <p className="mt-1 line-clamp-2 text-sm text-sand-600">{pickField(locale, n, "summary")}</p> : null}
            </div>
            {n.hasAttachment ? (
              <span className="mt-1 inline-flex h-6 shrink-0 items-center gap-1 rounded-xs bg-danger-50 px-1.5 text-[0.6875rem] font-semibold text-danger-700" title="PDF">
                <FileText className="size-3" aria-hidden /> PDF
              </span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function NoticeBoard({ notices, locale, section, className }: { notices: Notices; locale: Locale; section?: Section; className?: string }) {
  const t = getDictionary(locale);
  return (
    <div className={className}>
      <div className="border border-sand-200 bg-white shadow-card">
        <div className="flex items-center justify-between gap-3 border-b-2 border-gold-400 bg-brand-800 px-5 py-3.5 text-white">
          <h2 className="font-display text-xl font-semibold">{sectionTitle(section, locale, t.home.noticeBoard)}</h2>
          <Link href={localePath(locale, "/notices")} className="inline-flex min-h-9 items-center gap-1 text-sm font-medium text-gold-200 hover:text-white">
            {t.common.viewAll}
            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
          </Link>
        </div>
        <div className="px-4 sm:px-3">
          {notices.length ? <NoticeList notices={notices} locale={locale} compact /> : <p className="py-10 text-center text-sm text-sand-600">{t.notices.none}</p>}
        </div>
      </div>
    </div>
  );
}

export function PrincipalMessage({ settings, locale, section, className }: { settings: SiteSettings; locale: Locale; section?: Section; className?: string }) {
  const t = getDictionary(locale);
  const p = settings.principal;
  const message = pick(locale, p.messageBn, p.messageEn);
  if (!message) return null;
  const name = pick(locale, p.nameBn, p.nameEn);
  const title = pick(locale, p.messageTitleBn, p.messageTitleEn) || sectionTitle(section, locale, t.home.principalMessage);
  const plain = stripHtml(message);
  return (
    <article className={className}>
      <p className="eyebrow">{t.about.principal}</p>
      <h2 className="mt-1.5 font-display text-2xl font-semibold text-brand-950">{title}</h2>
      <div className="mt-5 flex gap-5">
        {p.photo ? (
          <Image src={p.photo.url} alt={name} width={120} height={150} className="h-36 w-28 shrink-0 object-cover ring-1 ring-sand-200" sizes="112px" />
        ) : null}
        <blockquote className="relative min-w-0 text-[0.9375rem] leading-relaxed text-sand-800">
          <span aria-hidden className="absolute -start-1 -top-4 font-display text-6xl leading-none text-gold-300">“</span>
          <p className="relative">{truncate(plain, 420)}</p>
        </blockquote>
      </div>
      <footer className="mt-5 border-t border-sand-200 pt-4">
        {name ? <p className="font-semibold text-brand-900">{name}</p> : null}
        {pick(locale, p.designationBn, p.designationEn) ? <p className="text-sm text-sand-600">{pick(locale, p.designationBn, p.designationEn)}</p> : null}
        {plain.length > 420 ? (
          <Link href={localePath(locale, "/about#principal")} className="mt-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-900">
            {t.home.readFullMessage}
            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
          </Link>
        ) : null}
      </footer>
    </article>
  );
}

// ───────────────────────── At a glance ─────────────────────────

export function AtAGlance({ facts, settings, locale, section }: { facts: Awaited<ReturnType<typeof getInstitutionFacts>>; settings: SiteSettings; locale: Locale; section?: Section }) {
  const t = getDictionary(locale);
  const items = [
    settings.establishedYear ? { label: t.facts.established, value: formatDigits(settings.establishedYear, locale) } : null,
    facts.teachers ? { label: t.facts.teachers, value: formatNumber(facts.teachers, locale) } : null,
    facts.classes ? { label: t.facts.classes, value: formatNumber(facts.classes, locale) } : null,
    facts.programs ? { label: t.facts.programs, value: formatNumber(facts.programs, locale) } : null,
    settings.eiin ? { label: t.facts.eiin, value: formatDigits(settings.eiin, locale) } : null,
  ].filter((x): x is { label: string; value: string } => x !== null);
  if (items.length < 2) return null;
  return (
    <section aria-labelledby="glance-title" className="on-dark relative overflow-hidden bg-brand-900 text-white">
      <GeometricPattern id="glance" className="text-gold-300" opacity={0.18} />
      <div className="container-page relative py-10">
        <h2 id="glance-title" className="sr-only">{sectionTitle(section, locale, t.home.atAGlance)}</h2>
        <dl className="grid grid-cols-2 gap-y-8 sm:grid-cols-3 lg:flex lg:justify-between lg:divide-x lg:divide-white/15">
          {items.map((item) => (
            <div key={item.label} className="text-center lg:flex-1 lg:px-6">
              <dd className="font-display text-3xl font-semibold text-gold-300 tabular sm:text-4xl">{item.value}</dd>
              <dt className="mt-1.5 text-sm text-white/75">{item.label}</dt>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

// ───────────────────────── Introduction ─────────────────────────

export function Introduction({ home, locale, section }: { home: Home; locale: Locale; section?: Section }) {
  const t = getDictionary(locale);
  const body = pick(locale, home.intro.bodyBn, home.intro.bodyEn);
  if (!body) return null;
  const title = pick(locale, home.intro.titleBn, home.intro.titleEn) || sectionTitle(section, locale, t.home.introduction);
  return (
    <section className="container-page py-14 lg:py-20">
      <div className="grid items-center gap-10 lg:grid-cols-12">
        {home.intro.image ? (
          <div className="relative lg:col-span-5">
            <div aria-hidden className="absolute -bottom-3 -end-3 h-2/3 w-2/3 bg-gold-100" />
            <Image
              src={home.intro.image.url}
              alt={pick(locale, home.intro.image.altBn, home.intro.image.altEn) || title}
              width={home.intro.image.width ?? 800}
              height={home.intro.image.height ?? 600}
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="relative aspect-[4/3] w-full object-cover"
            />
          </div>
        ) : null}
        <div className={home.intro.image ? "lg:col-span-7" : "lg:col-span-10"}>
          <SectionHeading eyebrow={t.home.introduction} title={title} />
          <RichText html={body} className="mt-5 text-[1.0625rem] leading-relaxed" />
          <div className="mt-6">
            <ViewAllLink href="/about" locale={locale} label={t.common.readMore} />
          </div>
        </div>
      </div>
    </section>
  );
}

// ───────────────────────── Admission ─────────────────────────

export function AdmissionBand({ admission, home, locale, section }: { admission: Awaited<ReturnType<typeof getCurrentAdmission>>; home: Home; locale: Locale; section?: Section }) {
  const t = getDictionary(locale);
  const title = pick(locale, home.admission.titleBn, home.admission.titleEn) || (admission ? pick(locale, admission.titleBn, admission.titleEn) : "");
  if (!title) return null;
  const body = pick(locale, home.admission.bodyBn, home.admission.bodyEn) || (admission ? pick(locale, admission.summaryBn, admission.summaryEn) : "");
  return (
    <section className="container-page py-6">
      <div className="relative overflow-hidden border border-gold-300 bg-gold-50 px-6 py-8 sm:px-10 sm:py-10">
        <div aria-hidden className="absolute inset-y-0 end-0 hidden w-1/3 text-gold-600 md:block [mask-image:linear-gradient(to_left,black,transparent)]">
          <GeometricPattern id="admission-band" opacity={0.4} />
        </div>
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow inline-flex items-center gap-2">
              <GraduationCap className="size-4" aria-hidden />
              {sectionTitle(section, locale, admission?.acceptsOnline ? t.home.admissionOpen : t.home.admission)}
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-brand-950 sm:text-3xl">{title}</h2>
            {body ? <p className="mt-2 text-sand-700">{body}</p> : null}
            {admission?.applicationClosesAt ? (
              <p className="mt-3 text-sm font-medium text-gold-800">
                {t.admission.closes}: {formatDateTime(admission.applicationClosesAt, locale)}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link href={localePath(locale, "/admission")} className="inline-flex h-11 items-center gap-2 rounded-sm bg-brand-700 px-5 font-medium text-white hover:bg-brand-800">
              {t.home.admissionDetails}
              <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
            </Link>
            {admission?.acceptsOnline ? (
              <Link href={localePath(locale, "/admission/apply")} className="inline-flex h-11 items-center rounded-sm border border-brand-700 bg-white px-5 font-medium text-brand-800 hover:bg-brand-50">
                {t.admission.applyOnline}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

// ───────────────────────── Academics ─────────────────────────

export function AcademicsSection({ data, locale, section }: { data: Awaited<ReturnType<typeof getAcademicOverview>>; locale: Locale; section?: Section }) {
  const t = getDictionary(locale);
  if (!data.programs.length && !data.classes.length) return null;
  return (
    <section className="bg-white py-14 lg:py-20">
      <div className="container-page">
        <SectionHeading
          eyebrow={t.nav.academics}
          title={sectionTitle(section, locale, t.home.academics)}
          subtitle={sectionSubtitle(section, locale, t.home.academicsSub)}
          action={<ViewAllLink href="/academics" locale={locale} />}
        />
        {data.programs.length ? (
          <ol className="mt-10 grid gap-px overflow-hidden border border-sand-200 bg-sand-200 sm:grid-cols-2 lg:grid-cols-3">
            {data.programs.slice(0, 6).map((p, i) => (
              <li key={p.id} className="bg-white p-6">
                <p className="font-display text-sm font-semibold text-gold-600 tabular">{formatDigits(String(i + 1).padStart(2, "0"), locale)}</p>
                <h3 className="mt-2 font-display text-lg font-semibold text-brand-900">{pickField(locale, p, "name")}</h3>
                <p className="mt-1 text-sm text-sand-600">{[pickField(locale, p, "level"), pickField(locale, p, "duration")].filter(Boolean).join(" · ")}</p>
                {pickField(locale, p, "description") ? <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-sand-700">{stripHtml(pickField(locale, p, "description"))}</p> : null}
              </li>
            ))}
          </ol>
        ) : (
          <ul className="mt-8 flex flex-wrap gap-2">
            {data.classes.map((c) => (
              <li key={c.id} className="border border-sand-200 bg-sand-50 px-4 py-2 text-sm font-medium text-brand-900">
                {pickField(locale, c, "name")}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

// ───────────────────────── Teachers ─────────────────────────

export function TeachersSection({ teachers, locale, section }: { teachers: Awaited<ReturnType<typeof getPublicEmployees>>; locale: Locale; section?: Section }) {
  const t = getDictionary(locale);
  if (!teachers.length) return null;
  return (
    <section className="container-page py-14 lg:py-20">
      <SectionHeading
        eyebrow={t.nav.teachers}
        title={sectionTitle(section, locale, t.home.teachers)}
        subtitle={sectionSubtitle(section, locale, t.home.teachersSub)}
        action={<ViewAllLink href="/teachers" locale={locale} />}
      />
      <ul className="mt-10 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
        {teachers.map((p) => (
          <li key={p.id}>
            <PersonPortrait photo={p.photo} name={pickField(locale, p, "name")} />
            <p className="mt-3 font-semibold leading-snug text-brand-950">{pickField(locale, p, "name")}</p>
            <p className="text-sm text-sand-600">{pickField(locale, p, "designation")}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PersonPortrait({ photo, name, className }: { photo: { url: string } | null; name: string; className?: string }) {
  return (
    <div className={`relative aspect-[4/5] overflow-hidden bg-sand-100 ring-1 ring-sand-200 ${className ?? ""}`}>
      {photo ? (
        <Image src={photo.url} alt={name} fill sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 45vw" className="object-cover" />
      ) : (
        <div className="grid h-full place-items-center text-sand-300">
          <StarEmblem className="size-12" strokeWidth={1} />
        </div>
      )}
    </div>
  );
}

// ───────────────────────── Achievements ─────────────────────────

export function AchievementsSection({ items, locale, section }: { items: Awaited<ReturnType<typeof getAchievements>>; locale: Locale; section?: Section }) {
  const t = getDictionary(locale);
  if (!items.length) return null;
  return (
    <section className="bg-white py-14 lg:py-20">
      <div className="container-page">
        <SectionHeading eyebrow={t.home.achievements} title={sectionTitle(section, locale, t.home.achievements)} subtitle={sectionSubtitle(section, locale)} />
        <ol className="mt-10 grid gap-6 md:grid-cols-2">
          {items.map((a) => (
            <li key={a.id} className="flex gap-4 border-s-2 border-gold-400 bg-sand-50 p-5">
              <Trophy className="mt-1 size-5 shrink-0 text-gold-600" aria-hidden />
              <div className="min-w-0">
                {a.year ? <p className="text-sm font-semibold text-gold-700 tabular">{formatDigits(a.year, locale)}</p> : null}
                <h3 className="font-semibold text-brand-950">{pickField(locale, a, "title")}</h3>
                {pickField(locale, a, "description") ? <p className="mt-1 text-sm leading-relaxed text-sand-700">{pickField(locale, a, "description")}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ───────────────────────── News & events ─────────────────────────

export function NewsEventsSection({
  news,
  events,
  locale,
  section,
}: {
  news: Awaited<ReturnType<typeof listNews>>["items"];
  events: Awaited<ReturnType<typeof listEvents>>["items"];
  locale: Locale;
  section?: Section;
}) {
  const t = getDictionary(locale);
  if (!news.length && !events.length) return null;
  const [lead, ...rest] = news;
  return (
    <section className="container-page py-14 lg:py-20">
      <SectionHeading eyebrow={t.nav.newsEvents} title={sectionTitle(section, locale, t.home.newsEvents)} subtitle={sectionSubtitle(section, locale)} />
      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        {news.length ? (
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-sand-500 [&:lang(bn)]:normal-case [&:lang(bn)]:text-base">{t.home.latestNews}</h3>
              <ViewAllLink href="/news" locale={locale} />
            </div>
            {lead ? (
              <Link href={localePath(locale, `/news/${lead.slug}`)} className="group mt-4 block">
                {lead.cover ? (
                  <div className="relative aspect-[16/9] overflow-hidden bg-sand-100">
                    <Image src={lead.cover.url} alt="" fill sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
                  </div>
                ) : null}
                <p className="mt-4 text-sm text-sand-500">{formatDate(lead.publishedAt, locale)}</p>
                <p className="mt-1 font-display text-xl font-semibold leading-snug text-brand-950 group-hover:text-brand-700">{pickField(locale, lead, "title")}</p>
                {pickField(locale, lead, "excerpt") ? <p className="mt-2 line-clamp-2 text-sand-700">{pickField(locale, lead, "excerpt")}</p> : null}
              </Link>
            ) : null}
            {rest.length ? (
              <ul className="mt-6 divide-y divide-sand-200 border-t border-sand-200">
                {rest.map((n) => (
                  <li key={n.slug}>
                    <Link href={localePath(locale, `/news/${n.slug}`)} className="group flex items-baseline justify-between gap-4 py-3">
                      <span className="font-medium text-sand-900 group-hover:text-brand-700">{pickField(locale, n, "title")}</span>
                      <span className="shrink-0 text-xs text-sand-500">{formatDate(n.publishedAt, locale, "short")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        {events.length ? (
          <div className={news.length ? "lg:col-span-5" : "lg:col-span-12"}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-sand-500 [&:lang(bn)]:normal-case [&:lang(bn)]:text-base">{t.home.upcomingEvents}</h3>
              <ViewAllLink href="/events" locale={locale} />
            </div>
            <ul className="mt-4 space-y-3">
              {events.map((e) => (
                <li key={e.slug}>
                  <Link href={localePath(locale, `/events/${e.slug}`)} className="group flex gap-4 border border-sand-200 bg-white p-4 hover:border-brand-300">
                    <DateBadge date={e.startsAt} locale={locale} />
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug text-brand-950 group-hover:text-brand-700">{pickField(locale, e, "title")}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-sand-600">
                        <CalendarDays className="size-3.5" aria-hidden />
                        {e.isAllDay ? formatDate(e.startsAt, locale) : formatDateTime(e.startsAt, locale, { hour: "numeric", minute: "2-digit" })}
                      </p>
                      {pickField(locale, e, "venue") ? (
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-sand-600">
                          <MapPin className="size-3.5" aria-hidden />
                          {pickField(locale, e, "venue")}
                        </p>
                      ) : null}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}

// ───────────────────────── Gallery ─────────────────────────

export function GalleryPreview({ albums, locale, section }: { albums: Awaited<ReturnType<typeof listAlbums>>["items"]; locale: Locale; section?: Section }) {
  const t = getDictionary(locale);
  const withCover = albums.filter((a) => a.cover);
  if (!withCover.length) return null;
  return (
    <section className="bg-white py-14 lg:py-20">
      <div className="container-page">
        <SectionHeading eyebrow={t.nav.gallery} title={sectionTitle(section, locale, t.home.gallery)} subtitle={sectionSubtitle(section, locale)} action={<ViewAllLink href="/gallery" locale={locale} />} />
        <ul className={withCover.length >= 5 ? "mt-10 grid grid-cols-2 gap-3 md:grid-cols-4 md:grid-rows-2" : "mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"}>
          {withCover.slice(0, 5).map((a, i) => (
            <li key={a.slug} className={withCover.length >= 5 ? (i === 0 ? "col-span-2 md:row-span-2" : "") : "aspect-[4/3]"}>
              <Link href={localePath(locale, `/gallery/${a.slug}`)} className="group relative block h-full min-h-40 overflow-hidden bg-sand-100">
                <Image src={a.cover!.url} alt="" fill sizes={i === 0 ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 25vw, 50vw"} className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-950/85 to-transparent p-3 pt-10 text-sm font-medium text-white">
                  {pickField(locale, a, "title")}
                  <span className="block text-xs font-normal text-white/75">
                    {formatNumber(a.imageCount, locale)} {t.gallery.photos}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ───────────────────────── Contact ─────────────────────────

export function ContactSection({ settings, locale, section }: { settings: SiteSettings; locale: Locale; section?: Section }) {
  const t = getDictionary(locale);
  const address = pick(locale, settings.addressBn, settings.addressEn);
  if (!address && !settings.phone && !settings.email) return null;
  return (
    <section className="container-page py-14 lg:py-20">
      <OrnamentDivider className="mb-12" />
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SectionHeading eyebrow={t.nav.contact} title={sectionTitle(section, locale, t.home.contact)} />
          <dl className="mt-8 space-y-5">
            {address ? <ContactRow icon={MapPin} label={t.contact.address} value={address} /> : null}
            {settings.phone ? <ContactRow icon={Phone} label={t.contact.phone} value={formatDigits(settings.phone, locale)} href={`tel:${settings.phone.replace(/\s+/g, "")}`} /> : null}
            {settings.email ? <ContactRow icon={Mail} label={t.contact.email} value={settings.email} href={`mailto:${settings.email}`} /> : null}
          </dl>
          <div className="mt-8">
            <ViewAllLink href="/contact" locale={locale} label={t.contact.formTitle} />
          </div>
        </div>
        <div className="lg:col-span-7">
          <MapEmbed settings={settings} title={t.contact.map} />
        </div>
      </div>
    </section>
  );
}

function ContactRow({ icon: Icon, label, value, href }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; href?: string }) {
  return (
    <div className="flex gap-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <dt className="text-sm text-sand-500">{label}</dt>
        <dd className="mt-0.5 break-words font-medium text-sand-900">{href ? <a href={href} className="hover:text-brand-700 hover:underline">{value}</a> : value}</dd>
      </div>
    </div>
  );
}

export function MapEmbed({ settings, title, className }: { settings: SiteSettings; title: string; className?: string }) {
  const lat = settings.mapLatitude;
  const lng = settings.mapLongitude;
  if (lat === null || lng === null) return null;
  const d = 0.006;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d}%2C${lat - d}%2C${lng + d}%2C${lat + d}&layer=mapnik&marker=${lat}%2C${lng}`;
  return (
    <div className={className}>
      <iframe title={title} src={src} loading="lazy" referrerPolicy="no-referrer" className="aspect-[16/10] w-full border border-sand-200 bg-sand-100" />
      <a
        href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
      >
        <MapPin className="size-4" aria-hidden />
        Google Maps
      </a>
    </div>
  );
}
