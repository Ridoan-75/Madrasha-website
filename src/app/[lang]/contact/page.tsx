import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { MapEmbed } from "@/components/public/home/sections";
import { ContactForm } from "@/components/public/forms/contact-form";
import { PageHero } from "@/components/public/page-parts";
import { getDictionary, pick } from "@/lib/i18n";
import { formatDigits } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getSiteSettings } from "@/server/queries/site";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return pageMetadata({ locale, path: "/contact", routeKey: "contact", title: t.contact.title, description: t.contact.subtitle });
}

export default async function ContactPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const s = await getSiteSettings();
  const address = pick(locale, s.addressBn, s.addressEn);
  const hours = pick(locale, s.officeHoursBn, s.officeHoursEn);
  const rows = [
    address ? { icon: MapPin, label: t.contact.address, value: address } : null,
    s.phone ? { icon: Phone, label: t.contact.phone, value: [s.phone, s.phoneAlt].filter(Boolean).map((p) => formatDigits(p, locale)).join(", "), href: `tel:${s.phone.replace(/\s+/g, "")}` } : null,
    s.email ? { icon: Mail, label: t.contact.email, value: s.email, href: `mailto:${s.email}` } : null,
    hours ? { icon: Clock, label: t.contact.officeHours, value: hours } : null,
  ].filter((r): r is NonNullable<typeof r> => r !== null);

  return (
    <>
      <PageHero locale={locale} title={t.contact.title} subtitle={t.contact.subtitle} crumbs={[{ label: t.nav.contact }]} />
      <div className="container-page grid gap-12 py-10 lg:grid-cols-12 lg:py-14">
        <div className="space-y-8 lg:col-span-5">
          {rows.length ? (
            <dl className="divide-y divide-sand-200 border-y border-sand-200 bg-white">
              {rows.map((r) => (
                <div key={r.label} className="flex gap-4 px-4 py-4">
                  <r.icon className="mt-0.5 size-5 shrink-0 text-gold-600" aria-hidden />
                  <div className="min-w-0">
                    <dt className="text-sm text-sand-500">{r.label}</dt>
                    <dd className="mt-0.5 break-words font-medium text-sand-900">{"href" in r && r.href ? <a href={r.href} className="hover:text-brand-700 hover:underline">{r.value}</a> : r.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          ) : null}
          <MapEmbed settings={s} title={t.contact.map} />
        </div>
        <section className="lg:col-span-7" aria-labelledby="contact-form-title">
          <div className="border border-sand-200 bg-white p-5 shadow-card sm:p-8">
            <h2 id="contact-form-title" className="font-display text-2xl font-semibold text-brand-950">{t.contact.formTitle}</h2>
            <div className="mt-6">
              {s.contactFormEnabled ? <ContactForm locale={locale} t={t} /> : <p className="text-sand-600">{t.common.emptyBody}</p>}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
