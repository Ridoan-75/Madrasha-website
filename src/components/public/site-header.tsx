import { Suspense } from "react";
import Link from "next/link";
import { Mail, Phone } from "lucide-react";
import { getDictionary, localePath, pick, type Locale } from "@/lib/i18n";
import { formatDigits } from "@/lib/i18n/format";
import type { SiteSettings } from "@/server/queries/site";
import { BrandMark } from "./brand";
import { DesktopNav, DesktopNavView } from "./desktop-nav";
import { LanguageSwitch, LanguageSwitchView } from "./language-switch";
import { MobileNav, MobileNavView } from "./mobile-nav";
import { buildNavigation } from "./nav-config";

export function SiteHeader({ settings, locale }: { settings: SiteSettings; locale: Locale }) {
  const t = getDictionary(locale);
  const nav = buildNavigation(t);
  const primaryName = pick(locale, settings.nameBn, settings.nameEn);
  const secondaryName = locale === "bn" ? settings.nameEn : settings.nameBn;
  const affiliation = pick(locale, settings.affiliationBn, settings.affiliationEn);
  const mobileLabels = { open: t.common.openMenu, close: t.common.closeMenu, menu: t.common.menu, language: t.common.language, results: t.header.resultsCta, admission: t.header.admissionCta };

  return (
    <header data-site-header className="relative z-30">
      <div className="on-dark bg-brand-950 text-white/75">
        <div className="container-page flex min-h-10 items-center justify-between gap-4 text-[0.8125rem]">
          <ul className="flex min-w-0 items-center gap-x-5 gap-y-1 overflow-hidden">
            {settings.eiin ? (
              <li className="whitespace-nowrap">
                <span className="text-gold-300/90">{t.header.eiin}:</span> <span className="tabular">{formatDigits(settings.eiin, locale)}</span>
              </li>
            ) : null}
            {settings.establishedYear ? (
              <li className="hidden whitespace-nowrap sm:block">
                <span className="text-gold-300/90">{t.header.established}</span> {formatDigits(settings.establishedYear, locale)}
              </li>
            ) : null}
            {settings.phone ? (
              <li className="hidden md:block">
                <a href={`tel:${settings.phone.replace(/\s+/g, "")}`} className="inline-flex items-center gap-1.5 whitespace-nowrap hover:text-white">
                  <Phone className="size-3.5 text-gold-300/90" aria-hidden />
                  <span className="sr-only">{t.header.phone}: </span>
                  {formatDigits(settings.phone, locale)}
                </a>
              </li>
            ) : null}
            {settings.email ? (
              <li className="hidden lg:block">
                <a href={`mailto:${settings.email}`} className="inline-flex items-center gap-1.5 whitespace-nowrap hover:text-white">
                  <Mail className="size-3.5 text-gold-300/90" aria-hidden />
                  <span className="sr-only">{t.header.email}: </span>
                  {settings.email}
                </a>
              </li>
            ) : null}
          </ul>
          <Suspense fallback={<LanguageSwitchView locale={locale} label={t.common.language} pathname={`/${locale}`} />}>
            <LanguageSwitch locale={locale} label={t.common.language} />
          </Suspense>
        </div>
      </div>

      <div className="border-b border-sand-200 bg-white">
        {settings.showBismillah ? (
          <p lang="ar" dir="rtl" className="border-b border-sand-100 py-1 text-center font-arabic text-base leading-8 text-gold-700">
            بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
          </p>
        ) : null}
        <div className="container-page flex items-center gap-3 py-3 sm:gap-4 sm:py-4">
          <Link href={localePath(locale)} className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4" aria-label={primaryName || t.nav.home}>
            <BrandMark logo={settings.logo} name={primaryName} className="size-12 sm:size-16" />
            <span className="min-w-0">
              <span className="block truncate font-display text-[1.1875rem] font-semibold leading-tight text-brand-900 sm:text-2xl lg:text-[1.75rem]">
                {primaryName}
              </span>
              {secondaryName ? (
                <span className="mt-0.5 block truncate text-[0.8125rem] font-medium tracking-wide text-sand-600 sm:text-sm">{secondaryName}</span>
              ) : null}
              {affiliation ? <span className="mt-0.5 hidden truncate text-xs text-gold-700 sm:block">{affiliation}</span> : null}
            </span>
          </Link>
          <div className="hidden shrink-0 items-center gap-2 xl:flex">
            <Link href={localePath(locale, "/results")} className="inline-flex h-10 items-center rounded-sm border border-brand-700 px-4 text-sm font-medium text-brand-800 hover:bg-brand-50">
              {t.header.resultsCta}
            </Link>
            <Link href={localePath(locale, "/admission")} className="inline-flex h-10 items-center rounded-sm bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800">
              {t.header.admissionCta}
            </Link>
          </div>
          <Suspense fallback={<MobileNavView items={nav} locale={locale} title={primaryName} labels={mobileLabels} pathname="" />}>
            <MobileNav items={nav} locale={locale} title={primaryName} labels={mobileLabels} />
          </Suspense>
        </div>
      </div>

      <div className="on-dark hidden border-b-2 border-gold-500/70 bg-brand-800 lg:block">
        <div className="container-page">
          <Suspense fallback={<DesktopNavView items={nav} locale={locale} label={t.nav.primary} pathname="" />}>
            <DesktopNav items={nav} locale={locale} label={t.nav.primary} />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
