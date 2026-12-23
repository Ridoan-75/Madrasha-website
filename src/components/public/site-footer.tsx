import Link from "next/link";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { getDictionary, localePath, pick, type Locale } from "@/lib/i18n";
import { formatDigits } from "@/lib/i18n/format";
import { sanitizeHref } from "@/lib/utils";
import type { SiteSettings } from "@/server/queries/site";
import { BrandMark } from "./brand";
import { GeometricPattern } from "./ornament";
import { SocialIcon, socialNames } from "./social-icon";

type FooterPage = { slug: string; titleBn: string; titleEn: string };

export function SiteFooter({ settings, locale, pages, year }: { settings: SiteSettings; locale: Locale; pages: FooterPage[]; year: number }) {
  const t = getDictionary(locale);
  const name = pick(locale, settings.nameBn, settings.nameEn);
  const about = pick(locale, settings.footerAboutBn, settings.footerAboutEn);
  const address = pick(locale, settings.addressBn, settings.addressEn);
  const hours = pick(locale, settings.officeHoursBn, settings.officeHoursEn);
  const copyright = pick(locale, settings.copyrightBn, settings.copyrightEn);
  const quick = [
    { label: t.nav.notices, href: "/notices" },
    { label: t.nav.results, href: "/results" },
    { label: t.nav.admission, href: "/admission" },
    { label: t.nav.routine, href: "/academics/routine" },
    { label: t.nav.calendar, href: "/academics/calendar" },
    { label: t.nav.documents, href: "/academics/documents" },
  ];
  const info = [
    { label: t.nav.aboutOverview, href: "/about" },
    { label: t.nav.teachers, href: "/teachers" },
    { label: t.nav.gallery, href: "/gallery" },
    { label: t.nav.contact, href: "/contact" },
    ...pages.map((p) => ({ label: pick(locale, p.titleBn, p.titleEn), href: `/pages/${p.slug}` })),
  ];
  const socials = settings.socialLinks.filter((s) => sanitizeHref(s.url));

  return (
    <footer data-site-footer className="on-dark relative mt-auto overflow-hidden bg-brand-950 text-white/75">
      <div className="relative h-3 border-y border-gold-500/40 bg-brand-900 text-gold-300">
        <GeometricPattern id="footer-band" opacity={0.6} />
      </div>
      <div className="container-page grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-12 lg:gap-8 lg:py-14">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-3">
            <BrandMark logo={settings.logo} name={name} className="size-12 bg-white/5" />
            <p className="font-display text-lg font-semibold leading-snug text-white">{name}</p>
          </div>
          {about ? <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/70">{about}</p> : null}
          {settings.eiin ? (
            <p className="mt-4 text-sm">
              <span className="text-gold-300">{t.header.eiin}:</span> {formatDigits(settings.eiin, locale)}
              {settings.institutionCode ? (
                <>
                  {" · "}
                  <span className="text-gold-300">{t.header.code}:</span> {formatDigits(settings.institutionCode, locale)}
                </>
              ) : null}
            </p>
          ) : null}
        </div>

        <FooterLinks title={t.footer.quickLinks} links={quick} locale={locale} className="lg:col-span-2" />
        <FooterLinks title={t.footer.information} links={info} locale={locale} className="lg:col-span-2" />

        {address || settings.phone || settings.email || hours || socials.length ? (
        <div className="lg:col-span-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-gold-300 [&:lang(bn)]:normal-case [&:lang(bn)]:tracking-normal [&:lang(bn)]:text-base">{t.footer.contact}</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {address ? (
              <li className="flex gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-gold-300" aria-hidden />
                <span className="sr-only">{t.contact.address}: </span>
                <span>{address}</span>
              </li>
            ) : null}
            {settings.phone ? (
              <li className="flex gap-3">
                <Phone className="mt-0.5 size-4 shrink-0 text-gold-300" aria-hidden />
                <span className="sr-only">{t.contact.phone}: </span>
                <span>
                  <a className="hover:text-white" href={`tel:${settings.phone.replace(/\s+/g, "")}`}>{formatDigits(settings.phone, locale)}</a>
                  {settings.phoneAlt ? (
                    <>
                      {", "}
                      <a className="hover:text-white" href={`tel:${settings.phoneAlt.replace(/\s+/g, "")}`}>{formatDigits(settings.phoneAlt, locale)}</a>
                    </>
                  ) : null}
                </span>
              </li>
            ) : null}
            {settings.email ? (
              <li className="flex gap-3">
                <Mail className="mt-0.5 size-4 shrink-0 text-gold-300" aria-hidden />
                <span className="sr-only">{t.contact.email}: </span>
                <a className="break-all hover:text-white" href={`mailto:${settings.email}`}>{settings.email}</a>
              </li>
            ) : null}
            {hours ? (
              <li className="flex gap-3">
                <Clock className="mt-0.5 size-4 shrink-0 text-gold-300" aria-hidden />
                <span className="sr-only">{t.contact.officeHours}: </span>
                <span>{hours}</span>
              </li>
            ) : null}
          </ul>
          {socials.length ? (
            <ul className="mt-5 flex flex-wrap gap-2" aria-label={t.footer.follow}>
              {socials.map((s) => (
                <li key={s.url}>
                  <a
                    href={sanitizeHref(s.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="grid size-10 place-items-center rounded-sm border border-white/15 text-white/80 transition-colors hover:border-gold-400 hover:text-gold-300"
                  >
                    <SocialIcon platform={s.platform} className="size-[1.125rem]" />
                    <span className="sr-only">{s.label || socialNames[s.platform]} ({t.common.newTab})</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        ) : null}
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-white/55 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {formatDigits(year, locale)} {name}. {copyright || t.footer.rights}
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterLinks({ title, links, locale, className }: { title: string; links: { label: string; href: string }[]; locale: Locale; className?: string }) {
  return (
    <div className={className}>
      <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-gold-300 [&:lang(bn)]:normal-case [&:lang(bn)]:tracking-normal [&:lang(bn)]:text-base">{title}</h2>
      <ul className="mt-4 space-y-2 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={localePath(locale, l.href)} className="inline-block py-0.5 hover:text-white hover:underline hover:decoration-gold-400 hover:underline-offset-4">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
