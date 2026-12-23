"use client";

import Image from "next/image";
import type { Dictionary, Locale } from "@/lib/i18n";
import { pick } from "@/lib/i18n/config";
import type { MarksheetData } from "@/lib/marksheet";
import { cn, toBengaliDigits } from "@/lib/utils";

function n(value: number | null | undefined, locale: Locale, digits?: number) {
  if (value === null || value === undefined) return "—";
  const text = digits === undefined ? String(Number(value.toFixed(2))) : value.toFixed(digits);
  return locale === "bn" ? toBengaliDigits(text) : text;
}
const d = (value: string, locale: Locale) => (locale === "bn" ? toBengaliDigits(value) : value);

const outcomeTone: Record<MarksheetData["summary"]["outcome"], string> = {
  PASS: "text-success-700",
  FAIL: "text-danger-700",
  ABSENT: "text-warning-700",
  WITHHELD: "text-warning-700",
  INCOMPLETE: "text-sand-700",
};

/**
 * Marksheet layout. The "document" variant has a fixed A4 width and is used
 * for printing and PDF export; the "screen" variant is fully responsive.
 */
export function Marksheet({ data, locale, t, variant = "screen", id }: { data: MarksheetData; locale: Locale; t: Dictionary; variant?: "screen" | "document"; id?: string }) {
  const doc = variant === "document";
  const r = t.results;
  const inst = data.institution;
  const primaryName = pick(locale, inst.nameBn, inst.nameEn);
  const secondaryName = locale === "bn" ? inst.nameEn : inst.nameBn;
  const studentName = pick(locale, data.student.nameBn, data.student.nameEn);
  const published = data.exam.publishedAt
    ? new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", { dateStyle: "long", timeZone: "Asia/Dhaka", numberingSystem: locale === "bn" ? "beng" : "latn" }).format(new Date(data.exam.publishedAt))
    : "";
  const info: [string, string][] = [
    [r.studentName, studentName],
    [r.roll, d(data.student.roll, locale)],
    [r.registration, d(data.student.registrationNo, locale)],
    ...(data.student.fatherName ? ([[r.fatherName, data.student.fatherName]] as [string, string][]) : []),
    ...(data.student.motherName ? ([[r.motherName, data.student.motherName]] as [string, string][]) : []),
    [r.class, pick(locale, data.exam.classNameBn, data.exam.classNameEn)],
    ...(data.student.sectionName ? ([[r.section, data.student.sectionName]] as [string, string][]) : []),
    [r.year, d(data.exam.yearName, locale)],
  ];

  return (
    <article
      id={id}
      className={cn(
        "print-area relative bg-white text-ink",
        doc ? "w-[794px] px-12 py-10 text-[13px] leading-snug" : "border border-sand-200 p-5 shadow-card sm:p-8",
      )}
      aria-label={r.marksheet}
    >
      <div aria-hidden className={cn("pointer-events-none absolute border border-gold-300", doc ? "inset-4" : "inset-2 hidden sm:block")} />
      <header className="relative flex items-center gap-4 border-b-2 border-brand-800 pb-4">
        {inst.logoUrl ? (
          doc ? (
            // eslint-disable-next-line @next/next/no-img-element -- plain <img> keeps the PDF capture same-origin and synchronous
            <img src={inst.logoUrl} alt="" className="size-16 object-contain" />
          ) : (
            <Image src={inst.logoUrl} alt="" width={64} height={64} className="size-14 object-contain sm:size-16" />
          )
        ) : null}
        <div className="min-w-0 flex-1 text-center">
          <p className={cn("font-display font-semibold text-brand-900", doc ? "text-2xl" : "text-xl sm:text-2xl")}>{primaryName}</p>
          {secondaryName ? <p className="text-sm text-sand-700">{secondaryName}</p> : null}
          <p className="mt-0.5 text-xs text-sand-600">
            {[pick(locale, inst.addressBn, inst.addressEn), inst.eiin ? `${t.header.eiin}: ${d(inst.eiin, locale)}` : ""].filter(Boolean).join(" · ")}
          </p>
        </div>
        {inst.logoUrl ? <span className="size-14 shrink-0 sm:size-16" aria-hidden /> : null}
      </header>

      <div className="relative mt-4 text-center">
        <p className="eyebrow">{r.marksheet}</p>
        <h2 className={cn("mt-1 font-display font-semibold text-brand-950", doc ? "text-xl" : "text-lg sm:text-xl")}>
          {pick(locale, data.exam.nameBn, data.exam.nameEn)} — {d(data.exam.yearName, locale)}
        </h2>
      </div>

      <dl className={cn("relative mt-5 grid gap-x-8 gap-y-2 border-y border-sand-200 py-4", doc ? "grid-cols-2" : "sm:grid-cols-2")}>
        {info.map(([label, value]) => (
          <div key={label} className="flex gap-2">
            <dt className="w-32 shrink-0 text-sand-600">{label}</dt>
            <dd className="min-w-0 font-semibold text-sand-900">{value || "—"}</dd>
          </div>
        ))}
      </dl>

      <div className={cn("relative mt-5", !doc && "-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0")}>
        <table className={cn("w-full border-collapse", doc ? "" : "min-w-[30rem] text-sm")}>
          <caption className="sr-only">{r.marksheet}</caption>
          <thead>
            <tr className="bg-brand-800 text-white">
              <th scope="col" className="w-10 px-2 py-2 text-center font-semibold">#</th>
              <th scope="col" className="px-3 py-2 text-left font-semibold">{r.subject}</th>
              <th scope="col" className="px-2 py-2 text-center font-semibold">{r.fullMarks}</th>
              <th scope="col" className="px-2 py-2 text-center font-semibold">{r.obtained}</th>
              <th scope="col" className="px-2 py-2 text-center font-semibold">{r.grade}</th>
              <th scope="col" className="px-2 py-2 text-center font-semibold">{r.gradePoint}</th>
            </tr>
          </thead>
          <tbody>
            {data.subjects.map((s, i) => (
              <tr key={`${s.nameEn}-${i}`} className="border-b border-sand-200 even:bg-sand-50">
                <td className="px-2 py-1.5 text-center text-sand-600 tabular">{d(String(i + 1), locale)}</td>
                <th scope="row" className="px-3 py-1.5 text-left font-medium">
                  {pick(locale, s.nameBn, s.nameEn)}
                  {s.isOptional ? <span className="ms-1.5 text-xs font-normal text-gold-700">({r.optional})</span> : null}
                </th>
                <td className="px-2 py-1.5 text-center tabular">{n(s.fullMarks, locale)}</td>
                <td className="px-2 py-1.5 text-center font-semibold tabular">{s.isAbsent ? <span className="text-warning-700">{r.absent}</span> : n(s.obtained, locale)}</td>
                <td className={cn("px-2 py-1.5 text-center font-semibold", s.letterGrade === "F" && "text-danger-700")}>{s.letterGrade || "—"}</td>
                <td className="px-2 py-1.5 text-center tabular">{s.gradePoint === null ? "—" : n(s.gradePoint, locale, 2)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-brand-800 bg-brand-50 font-semibold">
              <th scope="row" colSpan={2} className="px-3 py-2 text-left">{r.total}</th>
              <td className="px-2 py-2 text-center tabular">{n(data.summary.totalFullMarks, locale)}</td>
              <td className="px-2 py-2 text-center tabular">{n(data.summary.totalObtained, locale)}</td>
              <td className="px-2 py-2 text-center">{data.summary.letterGrade || "—"}</td>
              <td className="px-2 py-2 text-center tabular">{data.summary.gpa === null ? "—" : n(data.summary.gpa, locale, 2)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <dl className={cn("relative mt-5 grid gap-3", doc ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-4")}>
        <SummaryBox label={r.status} value={r.outcomes[data.summary.outcome]} className={outcomeTone[data.summary.outcome]} />
        <SummaryBox label={r.gpa} value={data.summary.gpa === null ? "—" : n(data.summary.gpa, locale, 2)} />
        <SummaryBox label={r.letterGrade} value={data.summary.letterGrade || "—"} />
        {data.summary.meritPosition ? (
          <SummaryBox label={r.position} value={d(String(data.summary.meritPosition), locale)} />
        ) : (
          <SummaryBox label={r.percentage} value={data.summary.percentage === null ? "—" : `${n(data.summary.percentage, locale, 2)}%`} />
        )}
      </dl>

      {data.summary.remarks || pick(locale, data.exam.noteBn, data.exam.noteEn) ? (
        <div className="relative mt-4 space-y-1 text-sm">
          {data.summary.remarks ? (
            <p>
              <span className="text-sand-600">{r.remarks}: </span>
              {data.summary.remarks}
            </p>
          ) : null}
          {pick(locale, data.exam.noteBn, data.exam.noteEn) ? <p className="text-sand-700">{pick(locale, data.exam.noteBn, data.exam.noteEn)}</p> : null}
        </div>
      ) : null}

      <footer className="relative mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-sand-200 pt-4 text-xs text-sand-600">
        <p className="max-w-md">{r.disclaimer}</p>
        <p className="text-end">
          {published ? (
            <span className="block">
              {r.publishedOn}: {published}
            </span>
          ) : null}
          <span className="block font-mono tracking-wider">
            {r.verifyCode}: {data.reference}
          </span>
        </p>
      </footer>
    </article>
  );
}

function SummaryBox({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="border border-sand-200 bg-sand-50 px-3 py-2 text-center">
      <dt className="text-xs text-sand-600">{label}</dt>
      <dd className={cn("mt-0.5 text-base font-bold text-brand-900", className)}>{value}</dd>
    </div>
  );
}
