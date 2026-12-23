import type { Metadata } from "next";
import { Fragment } from "react";
import { AnnouncementTicker } from "@/components/public/home/announcement-ticker";
import {
  AcademicsSection,
  AchievementsSection,
  AdmissionBand,
  AtAGlance,
  ContactSection,
  GalleryPreview,
  Hero,
  Introduction,
  NewsEventsSection,
  NoticeBoard,
  PrincipalMessage,
  TeachersSection,
} from "@/components/public/home/sections";
import { JsonLd } from "@/components/public/json-ld";
import { getDictionary, localePath, pick, type Locale } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata, siteUrl } from "@/lib/seo";
import { sanitizeHref } from "@/lib/utils";
import { listAlbums, listEvents, listNews, listNotices } from "@/server/queries/content";
import {
  getAcademicOverview,
  getAchievements,
  getActiveAnnouncements,
  getCurrentAdmission,
  getHomeLayout,
  getInstitutionFacts,
  getPublicEmployees,
} from "@/server/queries/institution";
import { getSiteSettings } from "@/server/queries/site";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, path: "/", routeKey: "home" });
}

export default async function HomePage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const [settings, home] = await Promise.all([getSiteSettings(), getHomeLayout()]);
  const visible = home.sections.filter((s) => s.isVisible);
  const has = (key: string) => visible.some((s) => s.key === key);
  const sectionOf = (key: string) => visible.find((s) => s.key === key);
  const limit = (key: string, fallback: number) => sectionOf(key)?.itemLimit ?? fallback;

  const [announcements, notices, facts, admission, academics, teachers, achievements, news, events, albums] = await Promise.all([
    has("ANNOUNCEMENTS") ? getActiveAnnouncements() : [],
    has("NOTICES") ? listNotices({ limit: limit("NOTICES", 6) }).then((r) => r.items) : [],
    has("AT_A_GLANCE") ? getInstitutionFacts() : null,
    has("ADMISSION") ? getCurrentAdmission() : null,
    has("ACADEMICS") ? getAcademicOverview() : null,
    has("TEACHERS") ? getPublicEmployees({ type: "TEACHER", limit: limit("TEACHERS", 8) }) : [],
    has("ACHIEVEMENTS") ? getAchievements(limit("ACHIEVEMENTS", 6)) : [],
    has("NEWS_EVENTS") ? listNews({ limit: limit("NEWS_EVENTS", 4) }).then((r) => r.items) : [],
    has("NEWS_EVENTS") ? listEvents({ when: "upcoming", limit: 3 }).then((r) => r.items) : [],
    has("GALLERY") ? listAlbums({ limit: 5 }).then((r) => r.items) : [],
  ]);

  const principalHasMessage = Boolean(pick(locale, settings.principal.messageBn, settings.principal.messageEn));
  const rendered = new Set<string>();

  const renderSection = (key: string, index: number) => {
    if (rendered.has(key)) return null;
    rendered.add(key);
    const section = sectionOf(key);
    const next = visible[index + 1]?.key;
    switch (key) {
      case "ANNOUNCEMENTS":
        return announcements.length ? (
          <AnnouncementTicker
            label={sectionOf(key) ? pick(locale, section!.titleBn, section!.titleEn) || (locale === "bn" ? "ঘোষণা" : "Announcements") : ""}
            pauseLabel={locale === "bn" ? "স্ক্রল থামান" : "Pause scrolling"}
            playLabel={locale === "bn" ? "স্ক্রল চালু করুন" : "Resume scrolling"}
            items={announcements.map((a) => {
              const href = sanitizeHref(a.href);
              return { id: a.id, text: pick(locale, a.textBn, a.textEn), href: href.startsWith("/") && !href.startsWith(`/${locale}`) ? localePath(locale, href) : href, tone: a.tone };
            })}
          />
        ) : null;
      case "NOTICES":
      case "PRINCIPAL_MESSAGE": {
        const pairWith = key === "NOTICES" ? "PRINCIPAL_MESSAGE" : "NOTICES";
        const paired = next === pairWith && (key === "NOTICES" ? principalHasMessage : true);
        if (paired) rendered.add(pairWith);
        const showNotices = key === "NOTICES" || paired;
        const showPrincipal = (key === "PRINCIPAL_MESSAGE" || paired) && principalHasMessage;
        if (!showNotices && !showPrincipal) return null;
        return (
          <section className="container-page py-12 lg:py-16">
            <div className={showNotices && showPrincipal ? "grid gap-10 lg:grid-cols-12 lg:gap-12" : ""}>
              {showNotices ? <NoticeBoard notices={notices} locale={locale} section={sectionOf("NOTICES")} className={showPrincipal ? "lg:col-span-7" : ""} /> : null}
              {showPrincipal ? <PrincipalMessage settings={settings} locale={locale} section={sectionOf("PRINCIPAL_MESSAGE")} className={showNotices ? "lg:col-span-5 lg:pt-2" : "max-w-3xl"} /> : null}
            </div>
          </section>
        );
      }
      case "AT_A_GLANCE":
        return facts ? <AtAGlance facts={facts} settings={settings} locale={locale} section={section} /> : null;
      case "INTRODUCTION":
        return <Introduction home={home} locale={locale} section={section} />;
      case "ADMISSION":
        return <AdmissionBand admission={admission} home={home} locale={locale} section={section} />;
      case "ACADEMICS":
        return academics ? <AcademicsSection data={academics} locale={locale} section={section} /> : null;
      case "TEACHERS":
        return <TeachersSection teachers={teachers} locale={locale} section={section} />;
      case "ACHIEVEMENTS":
        return <AchievementsSection items={achievements} locale={locale} section={section} />;
      case "NEWS_EVENTS":
        return <NewsEventsSection news={news} events={events} locale={locale} section={section} />;
      case "GALLERY":
        return <GalleryPreview albums={albums} locale={locale} section={section} />;
      case "CONTACT":
        return <ContactSection settings={settings} locale={locale} section={section} />;
      default:
        return null;
    }
  };

  return (
    <>
      <JsonLd data={organizationJsonLd(settings, locale)} />
      <Hero home={home} settings={settings} locale={locale} />
      {visible.map((s, i) => (
        <Fragment key={s.key}>{renderSection(s.key, i)}</Fragment>
      ))}
      {visible.length === 0 ? <p className="sr-only">{t.common.emptyTitle}</p> : null}
    </>
  );
}

function organizationJsonLd(settings: Awaited<ReturnType<typeof getSiteSettings>>, locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: pick(locale, settings.nameBn, settings.nameEn),
    alternateName: locale === "bn" ? settings.nameEn || undefined : settings.nameBn || undefined,
    url: siteUrl(`/${locale}`),
    logo: settings.logo ? (settings.logo.url.startsWith("http") ? settings.logo.url : siteUrl(settings.logo.url)) : undefined,
    foundingDate: settings.establishedYear ? String(settings.establishedYear) : undefined,
    email: settings.email || undefined,
    telephone: settings.phone || undefined,
    address: pick(locale, settings.addressBn, settings.addressEn) || undefined,
    sameAs: settings.socialLinks.map((s) => s.url),
  };
}
