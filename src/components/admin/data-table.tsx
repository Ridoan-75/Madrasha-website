import Link from "next/link";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  className?: string;
  /** "primary" becomes the card title on mobile; "hide" removes the column on mobile. */
  mobile?: "primary" | "show" | "hide";
  align?: "start" | "end" | "center";
};

/**
 * Accessible data table that becomes a stacked card list on small screens —
 * no horizontal scrolling and no hover-only actions.
 */
export function DataTable<T>({ rows, columns, rowKey, actions, empty, caption }: { rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string; actions?: (row: T) => React.ReactNode; empty?: React.ReactNode; caption?: string }) {
  if (!rows.length) return <div className="rounded-md border border-dashed border-sand-300 bg-white px-6 py-12 text-center text-sm text-sand-600">{empty ?? "No records found."}</div>;
  const primary = columns.find((c) => c.mobile === "primary") ?? columns[0];
  const rest = columns.filter((c) => c !== primary && c.mobile !== "hide");
  return (
    <>
      <div className="relative hidden overflow-x-auto rounded-md border border-sand-200 bg-white shadow-card md:block">
        <table className="w-full text-left text-sm">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead className="border-b border-sand-200 bg-sand-50 text-xs uppercase tracking-wide text-sand-600">
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn("whitespace-nowrap px-4 py-3 font-semibold", c.align === "end" && "text-right", c.align === "center" && "text-center", c.className)}>
                  {c.header}
                </th>
              ))}
              {actions ? <th scope="col" className="px-4 py-3 text-right font-semibold"><span className="sr-only">Actions</span></th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-100">
            {rows.map((row) => (
              <tr key={rowKey(row)} className="hover:bg-sand-25">
                {columns.map((c) => (
                  <td key={c.key} className={cn("px-4 py-3 align-middle", c.align === "end" && "text-right", c.align === "center" && "text-center", c.className)}>
                    {c.cell(row)}
                  </td>
                ))}
                {actions ? <td className="px-4 py-2 text-right"><div className="flex justify-end gap-1">{actions(row)}</div></td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-2 md:hidden" aria-label={caption}>
        {rows.map((row) => (
          <li key={rowKey(row)} className="rounded-md border border-sand-200 bg-white p-3.5 shadow-card">
            <div className="font-medium text-sand-900">{primary.cell(row)}</div>
            {rest.length ? (
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
                {rest.map((c) => (
                  <div key={c.key} className="min-w-0">
                    <dt className="text-xs text-sand-500">{c.header}</dt>
                    <dd className="min-w-0 break-words text-sand-800">{c.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {actions ? <div className="mt-3 flex flex-wrap gap-2 border-t border-sand-100 pt-3">{actions(row)}</div> : null}
          </li>
        ))}
      </ul>
    </>
  );
}

type FilterOption = { value: string; label: string };

/** GET filter form — works without JavaScript and keeps state in the URL. */
export function FilterBar({ action, q, placeholder = "Search…", filters = [], children }: { action: string; q?: string; placeholder?: string; filters?: { name: string; label: string; value?: string; options: FilterOption[] }[]; children?: React.ReactNode }) {
  return (
    <form action={action} method="get" role="search" className="mb-4 flex flex-col gap-2 rounded-md border border-sand-200 bg-white p-3 shadow-card sm:flex-row sm:flex-wrap sm:items-end">
      <div className="relative min-w-0 flex-1 sm:min-w-56">
        <label htmlFor="filter-q" className="sr-only">Search</label>
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-sand-400" aria-hidden />
        <input id="filter-q" name="q" defaultValue={q} placeholder={placeholder} className="h-10 w-full rounded-sm border border-sand-300 bg-white ps-9 pe-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20" />
      </div>
      {filters.map((f) => (
        <div key={f.name} className="min-w-0 sm:w-48">
          <label htmlFor={`filter-${f.name}`} className="sr-only">{f.label}</label>
          <NativeSelect id={`filter-${f.name}`} name={f.name} defaultValue={f.value ?? ""}>
            <option value="">{f.label}: all</option>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </NativeSelect>
        </div>
      ))}
      {children}
      <div className="flex gap-2">
        <button type="submit" className="h-10 flex-1 rounded-sm bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800 sm:flex-none">Apply</button>
        <Link href={action} className="inline-flex h-10 items-center rounded-sm border border-sand-300 px-3 text-sm text-sand-700 hover:bg-sand-50">Reset</Link>
      </div>
    </form>
  );
}

export function AdminPagination({ basePath, page, pageCount, total, params = {} }: { basePath: string; page: number; pageCount: number; total: number; params?: Record<string, string | undefined> }) {
  if (pageCount <= 1) return <p className="mt-3 text-xs text-sand-500">{total} record{total === 1 ? "" : "s"}</p>;
  const href = (p: number) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v && sp.set(k, v));
    if (p > 1) sp.set("page", String(p));
    const qs = sp.toString();
    return `${basePath}${qs ? `?${qs}` : ""}`;
  };
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-3 text-sm">
      <p className="text-sand-600">Page {page} of {pageCount} · {total} records</p>
      <div className="flex gap-2">
        {page > 1 ? <Link href={href(page - 1)} className="inline-flex h-10 items-center gap-1 rounded-sm border border-sand-300 bg-white px-3 hover:bg-sand-50" rel="prev"><ChevronLeft className="size-4" aria-hidden />Prev</Link> : null}
        {page < pageCount ? <Link href={href(page + 1)} className="inline-flex h-10 items-center gap-1 rounded-sm border border-sand-300 bg-white px-3 hover:bg-sand-50" rel="next">Next<ChevronRight className="size-4" aria-hidden /></Link> : null}
      </div>
    </nav>
  );
}

const STATUS_TONES: Record<string, "neutral" | "brand" | "gold" | "success" | "warning" | "danger" | "info"> = {
  DRAFT: "neutral",
  PUBLISHED: "success",
  SCHEDULED: "info",
  ARCHIVED: "warning",
  ACTIVE: "success",
  DISABLED: "danger",
  INACTIVE: "neutral",
  IN_REVIEW: "info",
  WITHHELD: "warning",
  NEEDS_REVIEW: "info",
  COMMITTED: "success",
  FAILED: "danger",
  CANCELLED: "neutral",
  SUBMITTED: "info",
  UNDER_REVIEW: "gold",
  DOCUMENTS_REQUIRED: "warning",
  ACCEPTED: "success",
  WAITLISTED: "gold",
  REJECTED: "danger",
  ENROLLED: "brand",
  WITHDRAWN: "neutral",
  NEW: "info",
  READ: "neutral",
  REPLIED: "success",
  UNPAID: "danger",
  PARTIAL: "warning",
  PAID: "success",
  WAIVED: "neutral",
  PASS: "success",
  FAIL: "danger",
  ABSENT: "warning",
  INCOMPLETE: "neutral",
  ON_LEAVE: "warning",
  RESIGNED: "neutral",
  RETIRED: "neutral",
  GRADUATED: "brand",
  TRANSFERRED: "neutral",
  DROPPED: "danger",
  COMPLETED: "brand",
  ONGOING: "info",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge tone={STATUS_TONES[status] ?? "neutral"}>{label ?? status.replace(/_/g, " ").toLowerCase()}</Badge>;
}

/** Display status for publishable content, deriving "scheduled" from a future publish time. */
export function PublishBadge({ status, publishedAt, now }: { status: string; publishedAt: Date | null; now: Date }) {
  if (status === "PUBLISHED" && publishedAt && publishedAt > now) return <StatusBadge status="SCHEDULED" />;
  return <StatusBadge status={status} />;
}

export function RowLink({ href, children, sub }: { href: string; children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <span className="block min-w-0">
      <Link href={href} className="font-medium text-brand-800 hover:underline">{children}</Link>
      {sub ? <span className="mt-0.5 block truncate text-xs text-sand-500">{sub}</span> : null}
    </span>
  );
}
