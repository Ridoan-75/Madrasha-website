import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

type Crumb = { label: string; href?: string };

/** Standard admin page frame: breadcrumbs, title, description and actions. */
export function AdminPage({ title, description, crumbs = [], actions, children, className, width = "wide" }: { title: string; description?: React.ReactNode; crumbs?: Crumb[]; actions?: React.ReactNode; children: React.ReactNode; className?: string; width?: "wide" | "narrow" }) {
  return (
    <main id="main" className={cn("mx-auto w-full px-3 pt-5 sm:px-5 lg:px-8 lg:pt-8", width === "narrow" ? "max-w-4xl" : "max-w-7xl", className)}>
      {crumbs.length ? (
        <nav aria-label="Breadcrumb" className="mb-2">
          <ol className="flex flex-wrap items-center gap-1 text-xs text-sand-500">
            <li><Link href="/admin" className="hover:text-brand-700">Dashboard</Link></li>
            {crumbs.map((c, i) => (
              <li key={`${c.label}-${i}`} className="flex items-center gap-1">
                <ChevronRight className="size-3" aria-hidden />
                {c.href ? <Link href={c.href} className="hover:text-brand-700">{c.label}</Link> : <span aria-current="page" className="text-sand-700">{c.label}</span>}
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold text-brand-950 sm:text-[1.75rem]">{title}</h1>
          {description ? <div className="mt-1 max-w-3xl text-sm text-sand-600">{description}</div> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
      </div>
      <div className="mt-6">{children}</div>
    </main>
  );
}

export function Panel({ title, description, actions, children, className, bodyClassName }: { title?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={cn("rounded-md border border-sand-200 bg-white shadow-card", className)}>
      {title || actions ? (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-sand-200 px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            {title ? <h2 className="font-semibold text-sand-900">{title}</h2> : null}
            {description ? <p className="mt-0.5 text-sm text-sand-600">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </header>
      ) : null}
      <div className={cn("p-4 sm:p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, hint, href, icon: Icon }: { label: string; value: string | number; hint?: string; href?: string; icon?: React.ComponentType<{ className?: string }> }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-sand-600">{label}</p>
        {Icon ? <Icon className="size-5 text-gold-600" aria-hidden /> : null}
      </div>
      <p className="mt-2 font-display text-3xl font-semibold text-brand-950 tabular">{value}</p>
      {hint ? <p className="mt-1 text-xs text-sand-500">{hint}</p> : null}
    </>
  );
  const cls = "block rounded-md border border-sand-200 bg-white p-4 shadow-card sm:p-5";
  return href ? (
    <Link href={href} className={cn(cls, "transition-colors hover:border-brand-300")}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function EmptyPanel({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-md border border-dashed border-sand-300 bg-white px-6 py-12 text-center">
      <p className="font-medium text-sand-800">{title}</p>
      {body ? <p className="mt-1 max-w-md text-sm text-sand-600">{body}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
