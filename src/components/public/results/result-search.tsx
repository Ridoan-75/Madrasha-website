"use client";

import { useActionState, useCallback, useMemo, useState } from "react";
import { Download, Loader2, Printer, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { HumanCheck } from "@/components/shared/human-check";
import { Alert } from "@/components/ui/alert";
import { Input, NativeSelect } from "@/components/ui/input";
import type { Dictionary, Locale } from "@/lib/i18n";
import { pick } from "@/lib/i18n/config";
import { searchResultAction, type ResultSearchState } from "@/server/actions/public-actions";
import { Marksheet } from "./marksheet";

type Options = { id: string; name: string; exams: { id: string; nameBn: string; nameEn: string; classes: { id: string; nameBn: string; nameEn: string }[] }[] }[];

export function ResultSearch({ options, locale, t }: { options: Options; locale: Locale; t: Dictionary }) {
  const [state, formAction, pending] = useActionState<ResultSearchState, FormData>(searchResultAction, { status: "idle" });
  const [yearId, setYearId] = useState(options[0]?.id ?? "");
  const exams = useMemo(() => options.find((y) => y.id === yearId)?.exams ?? [], [options, yearId]);
  const [examId, setExamId] = useState(exams[0]?.id ?? "");
  const classes = useMemo(() => exams.find((e) => e.id === examId)?.classes ?? [], [exams, examId]);
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  // The form is shown again only when the visitor asks for a new search.
  const [reopenedFor, setReopenedFor] = useState<ResultSearchState | null>(null);
  const focusOnMount = useCallback((node: HTMLDivElement | null) => node?.focus(), []);
  const r = t.results;

  const errorMessage =
    state.status === "error" && reopenedFor !== state
      ? { not_found: r.notFound, rate_limited: r.rateLimited, invalid: t.errors.invalid, disabled: r.disabled, captcha: t.errors.captcha, server: t.errors.generic }[state.code]
      : null;

  if (state.status === "found" && reopenedFor !== state) {
    return (
      <div ref={focusOnMount} tabIndex={-1} className="outline-none" aria-live="polite">
        <MarksheetActions data={state.data} t={t} onNewSearch={() => setReopenedFor(state)} />
        <div className="no-print mt-4">
          <Marksheet data={state.data} locale={locale} t={t} />
        </div>
        {/* Fixed-width A4 copy used for printing and PDF export. */}
        <div className="print-only" aria-hidden>
          <Marksheet data={state.data} locale={locale} t={t} variant="document" />
        </div>
        <div className="pointer-events-none fixed left-[-10000px] top-0" aria-hidden>
          <Marksheet data={state.data} locale={locale} t={t} variant="document" id="marksheet-export" />
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="border border-sand-200 bg-white shadow-card" noValidate={false}>
      <div className="border-b-2 border-gold-400 bg-brand-800 px-5 py-4 text-white sm:px-6">
        <h2 className="font-display text-xl font-semibold">{r.search}</h2>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-white/75">
          <ShieldCheck className="size-4 text-gold-300" aria-hidden />
          {r.privacy}
        </p>
      </div>
      <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
        <div className="space-y-1.5">
          <label htmlFor="r-year" className="text-sm font-medium text-sand-800">{r.year} <span className="text-danger-600" aria-hidden>*</span></label>
          <NativeSelect
            id="r-year"
            name="yearId"
            required
            value={yearId}
            onChange={(e) => {
              setYearId(e.target.value);
              const firstExam = options.find((y) => y.id === e.target.value)?.exams[0];
              setExamId(firstExam?.id ?? "");
              setClassId(firstExam?.classes[0]?.id ?? "");
            }}
          >
            {options.map((y) => (
              <option key={y.id} value={y.id}>{locale === "bn" ? y.name.replace(/[0-9]/g, (c) => "০১২৩৪৫৬৭৮৯"[Number(c)]) : y.name}</option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="r-exam" className="text-sm font-medium text-sand-800">{r.exam} <span className="text-danger-600" aria-hidden>*</span></label>
          <NativeSelect
            id="r-exam"
            name="examId"
            required
            value={examId}
            onChange={(e) => {
              setExamId(e.target.value);
              setClassId(exams.find((x) => x.id === e.target.value)?.classes[0]?.id ?? "");
            }}
          >
            {exams.map((e) => (
              <option key={e.id} value={e.id}>{pick(locale, e.nameBn, e.nameEn)}</option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="r-class" className="text-sm font-medium text-sand-800">{r.class} <span className="text-danger-600" aria-hidden>*</span></label>
          <NativeSelect id="r-class" name="classId" required value={classId} onChange={(e) => setClassId(e.target.value)}>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{pick(locale, c.nameBn, c.nameEn)}</option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="r-roll" className="text-sm font-medium text-sand-800">{r.roll} <span className="text-danger-600" aria-hidden>*</span></label>
          <Input id="r-roll" name="roll" required inputMode="numeric" autoComplete="off" maxLength={20} className="h-11 text-base tabular" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="r-reg" className="text-sm font-medium text-sand-800">{r.registration} <span className="text-danger-600" aria-hidden>*</span></label>
          <Input id="r-reg" name="registration" required inputMode="numeric" autoComplete="off" maxLength={40} className="h-11 text-base tabular" />
        </div>
        <div className="sm:col-span-2">
          <HumanCheck locale={locale} />
        </div>
        {errorMessage ? (
          <div className="sm:col-span-2">
            <Alert tone={state.status === "error" && state.code === "not_found" ? "warning" : "danger"} role="alert">
              {errorMessage}
            </Alert>
          </div>
        ) : null}
        <div className="sm:col-span-2">
          <button type="submit" disabled={pending} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-brand-700 px-6 text-base font-semibold text-white shadow-card hover:bg-brand-800 disabled:opacity-60 sm:w-auto">
            {pending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Search className="size-5" aria-hidden />}
            {pending ? r.searching : r.search}
          </button>
        </div>
      </div>
    </form>
  );
}

function MarksheetActions({ data, t, onNewSearch }: { data: Parameters<typeof Marksheet>[0]["data"]; t: Dictionary; onNewSearch: () => void }) {
  const [busy, setBusy] = useState(false);
  const r = t.results;
  const download = async () => {
    setBusy(true);
    try {
      const node = document.getElementById("marksheet-export");
      if (!node) throw new Error("Marksheet not ready");
      const [{ domToJpeg }, { jsPDF }] = await Promise.all([import("modern-screenshot"), import("jspdf")]);
      await document.fonts.ready;
      // The browser shapes Bangla text correctly; capture it at high resolution.
      const dataUrl = await domToJpeg(node, { scale: 2.5, quality: 0.92, backgroundColor: "#ffffff" });
      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new window.Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = dataUrl;
      });
      const ratio = img.height / img.width;
      let drawW = pageW;
      let drawH = pageW * ratio;
      if (drawH > pageH) {
        drawH = pageH;
        drawW = pageH / ratio;
      }
      pdf.addImage(dataUrl, "JPEG", (pageW - drawW) / 2, 0, drawW, drawH);
      pdf.setProperties({ title: `${r.marksheet} — ${data.student.roll}`, creator: data.institution.nameEn || data.institution.nameBn });
      pdf.save(`marksheet-${data.exam.yearName}-${data.student.roll}.pdf`.replace(/[^\w.-]+/g, "-"));
    } catch (error) {
      console.error(error);
      toast.error(t.errors.generic);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="no-print flex flex-wrap gap-2">
      <button type="button" onClick={() => window.print()} className="inline-flex h-11 items-center gap-2 rounded-sm border border-sand-300 bg-white px-4 text-sm font-medium hover:bg-sand-50">
        <Printer className="size-4" aria-hidden />
        {r.printMarksheet}
      </button>
      <button type="button" onClick={download} disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-sm bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-60">
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
        {busy ? r.generating : r.downloadPdf}
      </button>
      <button type="button" onClick={onNewSearch} className="inline-flex h-11 items-center gap-2 rounded-sm px-4 text-sm font-medium text-brand-800 hover:bg-brand-50">
        <RotateCcw className="size-4" aria-hidden />
        {r.newSearch}
      </button>
    </div>
  );
}
