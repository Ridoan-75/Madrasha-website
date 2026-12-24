import { IntentPrefetchLink } from "@/components/admin/intent-prefetch-link";
import { cn } from "@/lib/utils";

/** URL-driven tab navigation (server rendered, works without JavaScript). */
export function TabsNav({ tabs, current, basePath, param = "tab" }: { tabs: { value: string; label: string; count?: number }[]; current: string; basePath: string; param?: string }) {
  return (
    <nav aria-label="Sections" className="relative scrollbar-thin -mx-3 mb-5 overflow-x-auto px-3 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-1 border-b border-sand-200">
        {tabs.map((t) => (
          <li key={t.value}>
            <IntentPrefetchLink
              href={`${basePath}?${param}=${t.value}`}
              aria-current={t.value === current ? "page" : undefined}
              className={cn("-mb-px inline-flex h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium", t.value === current ? "border-brand-700 text-brand-900" : "border-transparent text-sand-600 hover:text-sand-900")}
            >
              {t.label}
              {t.count !== undefined ? <span className="rounded-full bg-sand-100 px-1.5 text-xs text-sand-600">{t.count}</span> : null}
            </IntentPrefetchLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
