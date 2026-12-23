"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import { getDictionary, isLocale } from "@/lib/i18n";

export default function PublicError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const params = useParams<{ lang: string }>();
  const t = getDictionary(isLocale(params?.lang) ? params.lang : "bn");
  useEffect(() => {
    console.error(error.digest ?? error.message);
  }, [error]);
  return (
    <section className="container-page py-20 text-center" role="alert">
      <h1 className="font-display text-2xl font-semibold text-brand-950">{t.common.errorTitle}</h1>
      <p className="mx-auto mt-3 max-w-md text-sand-600">{t.common.errorBody}</p>
      <button type="button" onClick={reset} className="mt-8 inline-flex h-11 items-center rounded-sm bg-brand-700 px-5 font-medium text-white hover:bg-brand-800">
        {t.common.tryAgain}
      </button>
    </section>
  );
}
