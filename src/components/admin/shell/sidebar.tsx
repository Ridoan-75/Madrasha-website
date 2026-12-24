"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { IntentPrefetchLink } from "@/components/admin/intent-prefetch-link";
import { activeItem, visibleNav } from "./nav";

export function SidebarNav({ permissions, onNavigate }: { permissions: string[]; onNavigate?: () => void }) {
  const pathname = usePathname() ?? "/admin";
  const groups = visibleNav(permissions);
  const current = activeItem(pathname, permissions);
  return (
    <nav aria-label="Admin navigation" className="scrollbar-thin flex-1 overflow-y-auto px-3 py-4">
      {groups.map((g) => (
        <div key={g.label} className="mb-5">
          <p className="px-3 pb-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-white/40">{g.label}</p>
          <ul className="space-y-0.5">
            {g.items.map((item) => {
              const active = current?.href === item.href;
              return (
                <li key={item.href}>
                  <IntentPrefetchLink
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-10 items-center gap-3 rounded-sm px-3 text-sm text-white/75 transition-colors hover:bg-white/6 hover:text-white",
                      active && "bg-white/10 font-medium text-white shadow-[inset_3px_0_0_var(--color-gold-400)]",
                    )}
                  >
                    <item.icon className={cn("size-[1.125rem] shrink-0", active ? "text-gold-300" : "text-white/50")} aria-hidden />
                    {item.label}
                  </IntentPrefetchLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
