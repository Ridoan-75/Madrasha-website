import type { Metadata } from "next";
import { GraduationCap } from "lucide-react";
import { AdmissionForm } from "@/components/public/forms/admission-form";
import { EmptyState, PageHero } from "@/components/public/page-parts";
import { getDictionary, pick } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getCurrentAdmission } from "@/server/queries/institution";
import { getSiteSettings } from "@/server/queries/site";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, path: "/admission/apply", title: getDictionary(locale).admission.form.title, noIndex: true });
}

export default async function ApplyPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const [admission, settings] = await Promise.all([getCurrentAdmission(), getSiteSettings()]);
  const open = Boolean(admission?.acceptsOnline && settings.admissionFormEnabled && admission.classes.length);
  return (
    <>
      <PageHero locale={locale} title={t.admission.form.title} crumbs={[{ label: t.nav.admission, href: "/admission" }, { label: t.admission.applyOnline }]} />
      <div className="container-page py-10 lg:py-14">
        <div className="mx-auto max-w-3xl border border-sand-200 bg-white p-5 shadow-card sm:p-8">
          {open && admission ? (
            <AdmissionForm sessionId={admission.id} classes={admission.classes.map((c) => ({ id: c.classId, name: pick(locale, c.nameBn, c.nameEn) }))} locale={locale} t={t} />
          ) : (
            <EmptyState icon={GraduationCap} title={t.admission.closed} />
          )}
        </div>
      </div>
    </>
  );
}
