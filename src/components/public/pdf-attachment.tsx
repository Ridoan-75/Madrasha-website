import { Download, ExternalLink, FileText } from "lucide-react";
import { getDictionary, type Locale } from "@/lib/i18n";
import { formatBytes } from "@/lib/utils";

/** PDF attachment card with inline viewer (desktop) plus view/download actions. */
export function PdfAttachment({ locale, file, title }: { locale: Locale; file: { url: string; name: string; sizeBytes: number }; title: string }) {
  const t = getDictionary(locale);
  return (
    <section className="mt-10" aria-labelledby="attachment-heading">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-sand-200 bg-white p-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-sm bg-danger-50 text-danger-700">
            <FileText className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id="attachment-heading" className="font-semibold text-sand-900">{t.notices.attachment}</h2>
            <p className="truncate text-sm text-sand-600">
              {file.name} · {formatBytes(file.sizeBytes)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={file.url} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-sm border border-sand-300 bg-white px-4 text-sm font-medium hover:bg-sand-50">
            <ExternalLink className="size-4" aria-hidden />
            {t.common.viewPdf}
            <span className="sr-only">({t.common.newTab})</span>
          </a>
          <a href={`${file.url}${file.url.includes("?") ? "&" : "?"}download=1`} download={file.name} className="inline-flex h-10 items-center gap-2 rounded-sm bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800">
            <Download className="size-4" aria-hidden />
            {t.common.downloadPdf}
          </a>
        </div>
      </div>
      <div className="mt-4 hidden border border-sand-200 bg-sand-100 md:block">
        <iframe src={`${file.url}#view=FitH`} title={`${title} — PDF`} className="h-[80vh] w-full" loading="lazy" />
      </div>
      <p className="mt-2 hidden text-xs text-sand-500 md:block">{t.notices.pdfFallback}</p>
    </section>
  );
}
