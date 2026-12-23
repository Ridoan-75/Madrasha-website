import Link from "next/link";
import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import { getDictionary, localePath, type Locale } from "@/lib/i18n";
import { dateParts, formatDigits } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { GeometricPattern } from "./ornament";

type Crumb = { label: string; href?: string };

/** Interior page banner with breadcrumb trail. */
export function PageHero({ locale, title, subtitle, crumbs = [], children }: { locale: Locale; title: string; subtitle?: string; crumbs?: Crumb[]; children?: React.ReactNode }) {
  const t = getDictionary(locale);
  const trail: Crumb[] = [{ label: t.common.home, href: "/" }, ...crumbs];
  return (
    <section className="relative overflow-hidden border-b border-sand-200 bg-white">
      <div className="absolute inset-y-0 end-0 hidden w-1/3 text-brand-800 md:block [mask-image:linear-gradient(to_left,black,transparent)]">
        <GeometricPattern id="page-hero" opacity={0.5} />
      </div>
      <div className="container-page relative py-8 sm:py-10 lg:py-12">
        <nav aria-label={t.common.breadcrumb}>
          <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-sand-600">
            {trail.map((c, i) => (
              <li key={`${c.label}-${i}`} className="flex items-center gap-1.5">
                {i > 0 ? <ChevronRight className="size-3.5 text-sand-400 rtl:rotate-180" aria-hidden /> : null}
                {c.href && i < trail.length - 1 ? (
                  <Link href={localePath(locale, c.href)} className="hover:text-brand-800 hover:underline">
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current={i === trail.length - 1 ? "page" : undefined} className={i === trail.length - 1 ? "text-sand-800" : undefined}>
                    {c.label}
                  </span>
                )}
              </li>
            ))}
            {crumbs.length === 0 ? null : null}
          </ol>
        </nav>
        <h1 className="mt-3 max-w-3xl font-display text-3xl font-semibold leading-tight text-brand-950 sm:text-4xl">{title}</h1>
        {subtitle ? <p className="mt-3 max-w-2xl text-base leading-relaxed text-sand-700">{subtitle}</p> : null}
        <div aria-hidden className="mt-6 h-px w-24 bg-gold-400" />
        {children}
      </div>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, subtitle, action, className, id, as: Tag = "h2" }: { eyebrow?: string; title: string; subtitle?: string; action?: React.ReactNode; className?: string; id?: string; as?: "h2" | "h3" }) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-3", className)}>
      <div className="min-w-0 max-w-2xl">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <Tag id={id} className="mt-1.5 font-display text-2xl font-semibold leading-tight text-brand-950 sm:text-[1.75rem]">
          {title}
        </Tag>
        {subtitle ? <p className="mt-2 text-[0.9375rem] leading-relaxed text-sand-600">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function ViewAllLink({ href, locale, label }: { href: string; locale: Locale; label?: string }) {
  const t = getDictionary(locale);
  return (
    <Link href={localePath(locale, href)} className="group inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-900">
      {label ?? t.common.viewAll}
      <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden />
    </Link>
  );
}

export function EmptyState({ title, body, className, icon: Icon = Inbox }: { title: string; body?: string; className?: string; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <div className={cn("flex flex-col items-center rounded-md border border-dashed border-sand-300 bg-white/60 px-6 py-12 text-center", className)}>
      <Icon className="size-8 text-sand-400" aria-hidden />
      <p className="mt-3 font-medium text-sand-800">{title}</p>
      {body ? <p className="mt-1 max-w-md text-sm text-sand-600">{body}</p> : null}
    </div>
  );
}

/** Calendar-style date block used on the notice board. */
export function DateBadge({ date, locale, className }: { date: Date | string; locale: Locale; className?: string }) {
  const p = dateParts(date, locale);
  return (
    <span className={cn("flex w-14 shrink-0 flex-col items-center overflow-hidden rounded-sm border border-brand-100 bg-white text-center shadow-card", className)} aria-hidden>
      <span className="w-full bg-brand-800 py-0.5 text-[0.6875rem] font-medium uppercase tracking-wide text-gold-200">{p.month}</span>
      <span className="py-1 font-display text-xl font-semibold leading-none text-brand-900 tabular">{p.day}</span>
      <span className="pb-1 text-[0.625rem] text-sand-500 tabular">{p.year}</span>
    </span>
  );
}

export function Pagination({ locale, page, pageCount, basePath, query = {} }: { locale: Locale; page: number; pageCount: number; basePath: string; query?: Record<string, string | undefined> }) {
  if (pageCount <= 1) return null;
  const t = getDictionary(locale);
  const href = (p: number) => {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => v && params.set(k, v));
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return `${localePath(locale, basePath)}${qs ? `?${qs}` : ""}`;
  };
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);
  const linkClass = "inline-flex h-10 min-w-10 items-center justify-center rounded-sm border px-3 text-sm font-medium transition-colors";
  return (
    <nav aria-label={t.common.pagination} className="mt-10 flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 ? (
        <Link href={href(page - 1)} className={cn(linkClass, "border-sand-300 bg-white hover:bg-sand-50")} rel="prev">
          <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
          <span className="ms-1">{t.common.previous}</span>
        </Link>
      ) : null}
      {pages.map((p, i) => (
        <span key={p} className="contents">
          {i > 0 && p - pages[i - 1] > 1 ? <span className="px-1 text-sand-400" aria-hidden>…</span> : null}
          <Link
            href={href(p)}
            aria-current={p === page ? "page" : undefined}
            aria-label={`${t.common.page} ${formatDigits(p, locale)}`}
            className={cn(linkClass, p === page ? "border-brand-700 bg-brand-700 text-white" : "border-sand-300 bg-white hover:bg-sand-50")}
          >
            {formatDigits(p, locale)}
          </Link>
        </span>
      ))}
      {page < pageCount ? (
        <Link href={href(page + 1)} className={cn(linkClass, "border-sand-300 bg-white hover:bg-sand-50")} rel="next">
          <span className="me-1">{t.common.next}</span>
          <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
        </Link>
      ) : null}
    </nav>
  );
}

/** Renders HTML that was sanitised on the server (see server/security/sanitize). */
export function RichText({ html, className }: { html: string; className?: string }) {
  if (!html) return null;
  return <div className={cn("prose-content", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function PageSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="container-page space-y-4 py-10" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-20 animate-pulse rounded-md bg-sand-200/60" />
      ))}
    </div>
  );
}
