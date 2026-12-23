"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavigationMenu as NM } from "radix-ui";
import { ChevronDown } from "lucide-react";
import { localePath, type Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";
import type { NavGroup } from "./nav-config";

function isActive(pathname: string, locale: Locale, href: string) {
  const full = localePath(locale, href.split("#")[0]);
  if (href === "/") return pathname === full;
  return pathname === full || pathname.startsWith(`${full}/`);
}

const itemClass =
  "relative inline-flex h-12 items-center gap-1 px-2.5 text-[0.9375rem] font-medium text-white/85 transition-colors hover:text-white data-[active=true]:text-white xl:px-3.5 " +
  "after:absolute after:inset-x-2.5 after:bottom-0 after:h-[3px] after:bg-gold-400 after:opacity-0 after:transition-opacity data-[active=true]:after:opacity-100 xl:after:inset-x-3.5";

type Props = { items: NavGroup[]; locale: Locale; label: string };

/** Live navigation with the active item highlighted (reads the URL). */
export function DesktopNav(props: Props) {
  return <DesktopNavView {...props} pathname={usePathname() ?? ""} />;
}

/** Hook-free rendering, also used as the prerendered fallback. */
export function DesktopNavView({ items, locale, label, pathname }: Props & { pathname: string }) {
  return (
    <NM.Root aria-label={label} className="relative hidden lg:block" delayDuration={80}>
      <NM.List className="flex items-center">
        {items.map((group) => {
          if (!group.children) {
            const active = isActive(pathname, locale, group.href!);
            return (
              <NM.Item key={group.label}>
                <NM.Link asChild active={active}>
                  <Link href={localePath(locale, group.href!)} className={itemClass} data-active={active} aria-current={active ? "page" : undefined}>
                    {group.label}
                  </Link>
                </NM.Link>
              </NM.Item>
            );
          }
          const active = group.children.some((c) => isActive(pathname, locale, c.href));
          return (
            <NM.Item key={group.label} className="relative">
              <NM.Trigger className={cn(itemClass, "group")} data-active={active}>
                {group.label}
                <ChevronDown className="size-3.5 opacity-70 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
              </NM.Trigger>
              <NM.Content className="absolute left-0 top-full z-40 min-w-60 border border-sand-200 border-t-2 border-t-gold-400 bg-white py-2 shadow-raised data-[state=open]:animate-pop-in">
                <ul>
                  {group.children.map((child) => {
                    const childActive = isActive(pathname, locale, child.href);
                    return (
                      <li key={child.href}>
                        <NM.Link asChild active={childActive}>
                          <Link
                            href={localePath(locale, child.href)}
                            aria-current={childActive ? "page" : undefined}
                            className={cn(
                              "block px-4 py-2.5 text-[0.9375rem] text-sand-800 hover:bg-sand-50 hover:text-brand-800",
                              childActive && "bg-brand-50/60 font-medium text-brand-800",
                            )}
                          >
                            {child.label}
                          </Link>
                        </NM.Link>
                      </li>
                    );
                  })}
                </ul>
              </NM.Content>
            </NM.Item>
          );
        })}
      </NM.List>
    </NM.Root>
  );
}
