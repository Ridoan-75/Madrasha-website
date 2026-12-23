"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog as DialogPrimitive } from "radix-ui";
import { CornerDownLeft, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { visibleNav } from "./nav";

/** Keyboard-first quick navigation (Ctrl/⌘ + K). */
export function CommandSearch({ permissions }: { permissions: string[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const router = useRouter();
  const listRef = useRef<HTMLUListElement>(null);
  const items = useMemo(() => visibleNav(permissions).flatMap((g) => g.items.map((i) => ({ ...i, group: g.label }))), [permissions]);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => `${i.label} ${i.group} ${i.keywords ?? ""}`.toLowerCase().includes(q));
  }, [items, query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQuery(""); }}>
      <DialogPrimitive.Trigger className="hidden h-9 w-64 items-center gap-2 rounded-sm border border-sand-200 bg-sand-50 px-3 text-sm text-sand-500 hover:border-sand-300 md:flex">
        <Search className="size-4" aria-hidden />
        <span className="flex-1 text-left">Search admin…</span>
        <kbd className="rounded-xs border border-sand-300 bg-white px-1.5 text-[0.6875rem] font-medium text-sand-500">Ctrl K</kbd>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Trigger className="grid size-10 place-items-center rounded-sm text-sand-600 hover:bg-sand-100 md:hidden" aria-label="Search">
        <Search className="size-5" />
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-brand-950/50 data-[state=open]:animate-fade-in" />
        <DialogPrimitive.Content aria-describedby={undefined} className="fixed inset-x-3 top-[10vh] z-50 mx-auto max-w-lg overflow-hidden rounded-lg bg-white shadow-overlay outline-none data-[state=open]:animate-pop-in">
          <DialogPrimitive.Title className="sr-only">Search the admin</DialogPrimitive.Title>
          <div className="flex items-center gap-3 border-b border-sand-200 px-4">
            <Search className="size-4 text-sand-400" aria-hidden />
            <input
              autoFocus
              value={query}
              onChange={(e) => { setQuery(e.target.value); setIndex(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(i + 1, results.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
                if (e.key === "Enter" && results[index]) go(results[index].href);
              }}
              role="combobox"
              aria-expanded="true"
              aria-controls="cmd-results"
              aria-activedescendant={results[index] ? `cmd-${index}` : undefined}
              placeholder="Go to…"
              className="h-12 flex-1 bg-transparent text-base outline-none placeholder:text-sand-400"
            />
          </div>
          <ul id="cmd-results" ref={listRef} role="listbox" className="max-h-[60vh] overflow-y-auto p-2">
            {results.length === 0 ? <li className="px-3 py-6 text-center text-sm text-sand-500">No matching pages</li> : null}
            {results.map((r, i) => (
              <li key={r.href} id={`cmd-${i}`} role="option" aria-selected={i === index}>
                <button
                  type="button"
                  onMouseEnter={() => setIndex(i)}
                  onClick={() => go(r.href)}
                  className={cn("flex min-h-11 w-full items-center gap-3 rounded-sm px-3 text-left text-sm", i === index ? "bg-brand-50 text-brand-900" : "text-sand-800")}
                >
                  <r.icon className="size-4 text-sand-500" aria-hidden />
                  <span className="flex-1">{r.label}</span>
                  <span className="text-xs text-sand-400">{r.group}</span>
                  {i === index ? <CornerDownLeft className="size-3.5 text-sand-400" aria-hidden /> : null}
                </button>
              </li>
            ))}
          </ul>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
