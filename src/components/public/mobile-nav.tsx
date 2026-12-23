"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Dialog, DialogClose, DialogTrigger, SheetContent } from "@/components/ui/dialog";
import { localePath, type Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";
import { LanguageSwitch } from "./language-switch";
import type { NavGroup } from "./nav-config";

type Labels = { open: string; close: string; menu: string; language: string; results: string; admission: string };

type Props = { items: NavGroup[]; locale: Locale; labels: Labels; title: string };

export function MobileNav(props: Props) {
  return <MobileNavView {...props} pathname={usePathname() ?? ""} />;
}

export function MobileNavView({ items, locale, labels, title, pathname }: Props & { pathname: string }) {
  const [open, setOpen] = useState(false);
  const active = (href: string) => {
    const full = localePath(locale, href.split("#")[0]);
    return href === "/" ? pathname === full : pathname === full || pathname.startsWith(`${full}/`);
  };
  const link = (href: string, label: string, nested = false) => (
    <Link
      href={localePath(locale, href)}
      onClick={() => setOpen(false)}
      aria-current={active(href) ? "page" : undefined}
      className={cn(
        "flex min-h-12 items-center border-s-2 border-transparent px-5 text-[0.9375rem] text-sand-800 hover:bg-sand-50",
        nested && "min-h-11 ps-8 text-sand-700",
        active(href) && "border-gold-500 bg-brand-50/50 font-semibold text-brand-800",
      )}
    >
      {label}
    </Link>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className="grid size-11 place-items-center rounded-sm border border-sand-200 text-brand-900 hover:bg-sand-50 lg:hidden"
        aria-label={labels.open}
      >
        <Menu className="size-5" />
      </DialogTrigger>
      <SheetContent side="right" title={labels.menu} className="w-[min(22rem,90vw)]">
        <div className="flex items-center justify-between gap-3 border-b border-sand-200 px-5 py-3">
          <p className="truncate font-display text-base font-semibold text-brand-900">{title}</p>
          <DialogClose className="-me-2 grid size-10 place-items-center rounded-sm text-sand-600 hover:bg-sand-100" aria-label={labels.close}>
            <X className="size-5" />
          </DialogClose>
        </div>
        <nav aria-label={labels.menu} className="min-h-0 flex-1 overflow-y-auto py-2">
          <ul>
            {items.map((group) =>
              group.children ? (
                <li key={group.label} className="py-1">
                  <p className="px-5 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-gold-700 [&:lang(bn)]:normal-case [&:lang(bn)]:text-sm">{group.label}</p>
                  <ul>{group.children.map((c) => <li key={c.href}>{link(c.href, c.label, true)}</li>)}</ul>
                </li>
              ) : (
                <li key={group.label}>{link(group.href!, group.label)}</li>
              ),
            )}
          </ul>
        </nav>
        <div className="grid gap-3 border-t border-sand-200 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-2 gap-2">
            <Link href={localePath(locale, "/results")} onClick={() => setOpen(false)} className="inline-flex h-11 items-center justify-center rounded-sm border border-brand-700 text-sm font-medium text-brand-800">
              {labels.results}
            </Link>
            <Link href={localePath(locale, "/admission")} onClick={() => setOpen(false)} className="inline-flex h-11 items-center justify-center rounded-sm bg-brand-700 text-sm font-medium text-white">
              {labels.admission}
            </Link>
          </div>
          <LanguageSwitch locale={locale} label={labels.language} tone="light" className="justify-center" />
        </div>
      </SheetContent>
    </Dialog>
  );
}
