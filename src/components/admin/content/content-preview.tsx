import Link from "next/link";
import { ArrowLeft, Eye, FileText } from "lucide-react";
import { RichText } from "@/components/public/page-parts";
import { Alert } from "@/components/ui/alert";
import type { UploadedMedia } from "@/lib/upload-purposes";

/** Draft preview rendered with the public typography — never publicly reachable. */
export function ContentPreview({ backHref, status, publishedAt, variants, attachment }: { backHref: string; status: string; publishedAt: Date | null; variants: { lang: "bn" | "en"; title: string; summary: string; html: string }[]; attachment?: UploadedMedia | null }) {
  const scheduled = status === "PUBLISHED" && publishedAt && publishedAt > new Date();
  return (
    <main className="mx-auto max-w-5xl px-3 py-6 sm:px-5 lg:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href={backHref} className="inline-flex h-10 items-center gap-2 text-sm font-medium text-brand-800 hover:underline"><ArrowLeft className="size-4" aria-hidden /> Back to editor</Link>
        <Alert tone="info" className="py-2"><span className="inline-flex items-center gap-1.5"><Eye className="size-3.5" aria-hidden /> Preview only — {status === "PUBLISHED" ? (scheduled ? "scheduled, not yet public" : "currently public") : status.toLowerCase()}</span></Alert>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {variants.map((v) => (
          <article key={v.lang} lang={v.lang} className="rounded-md border border-sand-200 bg-white p-6 shadow-card">
            <p className="eyebrow">{v.lang === "bn" ? "বাংলা" : "English"}</p>
            {v.title ? <h1 className="mt-2 font-display text-2xl font-semibold text-brand-950">{v.title}</h1> : <p className="mt-2 text-sm italic text-sand-500">No {v.lang === "bn" ? "Bangla" : "English"} title — visitors will see the other language.</p>}
            {v.summary ? <p className="mt-3 text-lg text-sand-700">{v.summary}</p> : null}
            <RichText html={v.html} className="mt-5" />
            {attachment ? (
              <a href={attachment.url} target="_blank" rel="noopener" className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-brand-700 hover:underline">
                <FileText className="size-4" aria-hidden /> {attachment.originalName}
              </a>
            ) : null}
          </article>
        ))}
      </div>
    </main>
  );
}
