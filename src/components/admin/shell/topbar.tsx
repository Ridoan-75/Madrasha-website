"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, KeyRound, LogOut, Menu, X } from "lucide-react";
import { Dialog, DialogClose, DialogTrigger, SheetContent } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { logoutAction } from "@/server/actions/auth-actions";
import { CommandSearch } from "./command-search";
import { activeItem, visibleNav } from "./nav";
import { SidebarNav } from "./sidebar";

export type PendingItem = { label: string; count: number; href: string };
type User = { name: string; email: string; roleNames: string[] };

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "A";
}

export function Topbar({ user, permissions, pending, institution }: { user: User; permissions: string[]; pending: PendingItem[]; institution: string }) {
  const pathname = usePathname() ?? "/admin";
  const [drawer, setDrawer] = useState(false);
  const current = activeItem(pathname, permissions);
  const total = pending.reduce((s, p) => s + p.count, 0);

  return (
    <header className="sticky top-0 z-30 border-b border-sand-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="flex h-14 items-center gap-2 px-3 sm:px-5 lg:h-16 lg:px-8">
        <Dialog open={drawer} onOpenChange={setDrawer}>
          <DialogTrigger className="grid size-10 place-items-center rounded-sm text-sand-700 hover:bg-sand-100 lg:hidden" aria-label="Open navigation">
            <Menu className="size-5" />
          </DialogTrigger>
          <SheetContent side="left" title="Navigation" className="on-dark w-[min(18rem,86vw)] bg-brand-950 text-white">
            <div className="flex h-14 items-center justify-between gap-2 border-b border-white/10 px-4">
              <p className="truncate font-display font-semibold">{institution}</p>
              <DialogClose className="grid size-10 place-items-center rounded-sm text-white/70 hover:bg-white/10" aria-label="Close navigation">
                <X className="size-5" />
              </DialogClose>
            </div>
            <SidebarNav permissions={permissions} onNavigate={() => setDrawer(false)} />
          </SheetContent>
        </Dialog>

        <p className="min-w-0 flex-1 truncate font-display text-lg font-semibold text-brand-950 lg:hidden">{current?.label ?? "Admin"}</p>
        <div className="hidden flex-1 lg:block" />

        <CommandSearch permissions={permissions} />

        <DropdownMenu>
          <DropdownMenuTrigger className="relative grid size-10 place-items-center rounded-sm text-sand-600 hover:bg-sand-100" aria-label={`Notifications${total ? `: ${total} pending` : ""}`}>
            <Bell className="size-5" />
            {total ? <span className="absolute end-1.5 top-1.5 min-w-4 rounded-full bg-danger-600 px-1 text-center text-[0.625rem] font-bold leading-4 text-white">{total > 99 ? "99+" : total}</span> : null}
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-80">
            <DropdownMenuLabel>Pending tasks</DropdownMenuLabel>
            {pending.length === 0 ? <p className="px-2.5 py-4 text-sm text-sand-500">Nothing needs your attention.</p> : null}
            {pending.map((p) => (
              <DropdownMenuItem key={p.href + p.label} asChild>
                <Link href={p.href} className="justify-between">
                  <span>{p.label}</span>
                  <span className="rounded-full bg-sand-100 px-2 text-xs font-semibold text-sand-700">{p.count}</span>
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-sm p-1 hover:bg-sand-100" aria-label="Account menu">
            <span className="grid size-8 place-items-center rounded-full bg-brand-700 text-xs font-semibold text-white">{initials(user.name)}</span>
            <span className="hidden text-left leading-tight xl:block">
              <span className="block max-w-40 truncate text-sm font-medium text-sand-900">{user.name}</span>
              <span className="block max-w-40 truncate text-xs text-sand-500">{user.roleNames.join(", ")}</span>
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel className="font-normal">
              <span className="block font-semibold text-sand-900">{user.name}</span>
              <span className="block truncate">{user.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/admin/account/password"><KeyRound /> Change password</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/" target="_blank">View website</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <form action={logoutAction}>
              <DropdownMenuItem asChild destructive>
                <button type="submit" className="w-full"><LogOut /> Sign out</button>
              </DropdownMenuItem>
            </form>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

const PREFERRED = ["/admin", "/admin/notices", "/admin/results", "/admin/students", "/admin/admissions/applications", "/admin/homepage", "/admin/attendance"];

/** Mobile bottom tab bar with the most used destinations the user can open. */
export function BottomNav({ permissions }: { permissions: string[] }) {
  const pathname = usePathname() ?? "/admin";
  const [open, setOpen] = useState(false);
  const items = visibleNav(permissions).flatMap((g) => g.items);
  const tabs = PREFERRED.map((href) => items.find((i) => i.href === href)).filter((i): i is NonNullable<typeof i> => Boolean(i)).slice(0, 4);
  const current = activeItem(pathname, permissions);
  return (
    <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-30 border-t border-sand-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="grid grid-cols-5">
        {tabs.map((t) => {
          const active = current?.href === t.href;
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={active ? "page" : undefined} className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[0.6875rem] ${active ? "font-semibold text-brand-800" : "text-sand-600"}`}>
                <t.icon className={`size-5 ${active ? "text-brand-700" : "text-sand-500"}`} aria-hidden />
                <span className="max-w-full truncate px-1">{t.label.split(" ")[0]}</span>
              </Link>
            </li>
          );
        })}
        <li className={tabs.length < 4 ? `col-start-5` : undefined}>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger className="flex h-14 w-full flex-col items-center justify-center gap-0.5 text-[0.6875rem] text-sand-600">
              <Menu className="size-5 text-sand-500" aria-hidden />
              More
            </DialogTrigger>
            <SheetContent side="left" title="Navigation" className="on-dark w-[min(18rem,86vw)] bg-brand-950 text-white">
              <div className="flex h-14 items-center justify-end border-b border-white/10 px-4">
                <DialogClose className="grid size-10 place-items-center rounded-sm text-white/70 hover:bg-white/10" aria-label="Close navigation">
                  <X className="size-5" />
                </DialogClose>
              </div>
              <SidebarNav permissions={permissions} onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Dialog>
        </li>
      </ul>
    </nav>
  );
}
