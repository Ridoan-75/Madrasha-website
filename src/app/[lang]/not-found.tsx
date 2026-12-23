import Link from "next/link";
import { StarEmblem } from "@/components/public/ornament";
import { getDictionary, localePath } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n/server";

export default async function NotFound() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return (
    <section className="container-page flex flex-col items-center py-20 text-center sm:py-28">
      <StarEmblem className="size-14 text-gold-500" strokeWidth={1} />
      <p className="mt-6 font-display text-6xl font-semibold text-brand-900">404</p>
      <h1 className="mt-3 font-display text-2xl font-semibold text-brand-950">{t.errors.notFoundTitle}</h1>
      <p className="mt-3 max-w-md text-sand-600">{t.errors.notFoundBody}</p>
      <Link href={localePath(locale)} className="mt-8 inline-flex h-11 items-center rounded-sm bg-brand-700 px-5 font-medium text-white hover:bg-brand-800">
        {t.errors.goHome}
      </Link>
    </section>
  );
}
