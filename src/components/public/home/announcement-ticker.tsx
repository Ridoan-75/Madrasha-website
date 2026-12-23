"use client";

import { useState } from "react";
import Link from "next/link";
import { Megaphone, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

type Item = { id: string; text: string; href: string; tone: "INFO" | "IMPORTANT" | "URGENT" };

/**
 * Scrolling announcement strip. Pauses on hover/focus and via an explicit
 * button (WCAG 2.2.2); with reduced motion it becomes a static wrapped list.
 */
export function AnnouncementTicker({ items, label, pauseLabel, playLabel }: { items: Item[]; label: string; pauseLabel: string; playLabel: string }) {
  const [paused, setPaused] = useState(false);
  const entry = (item: Item, key: string, hidden = false) => {
    const content = (
      <>
        <span aria-hidden className={cn("size-1.5 shrink-0 rotate-45", item.tone === "URGENT" ? "bg-danger-600" : item.tone === "IMPORTANT" ? "bg-gold-500" : "bg-brand-500")} />
        <span className={cn(item.tone === "URGENT" && "font-semibold text-danger-700")}>{item.text}</span>
      </>
    );
    return (
      <li key={key} className="flex shrink-0 items-center gap-2.5 pe-12" aria-hidden={hidden || undefined}>
        {item.href ? (
          <Link href={item.href} tabIndex={hidden ? -1 : undefined} className="flex items-center gap-2.5 hover:text-brand-800 hover:underline">
            {content}
          </Link>
        ) : (
          content
        )}
      </li>
    );
  };

  return (
    <section aria-label={label} className="border-y border-gold-200 bg-gold-50">
      <div className="container-page flex items-stretch gap-3">
        <p className="flex shrink-0 items-center gap-2 border-e border-gold-200 py-2.5 pe-3 text-sm font-semibold text-gold-800">
          <Megaphone className="size-4" aria-hidden />
          <span className="hidden sm:inline">{label}</span>
        </p>
        <div className="group relative min-w-0 flex-1 overflow-hidden py-2.5 text-[0.9375rem] text-sand-900" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
          <ul
            className="flex w-max motion-safe:animate-[marquee_var(--duration)_linear_infinite] motion-reduce:w-auto motion-reduce:flex-wrap motion-reduce:gap-y-1"
            style={{ ["--duration" as string]: `${Math.max(20, items.length * 9)}s`, animationPlayState: paused ? "paused" : "running" }}
          >
            {items.map((i) => entry(i, i.id))}
            {/* Duplicate for a seamless loop — hidden from assistive technology. */}
            <span className="contents motion-reduce:hidden">{items.map((i) => entry(i, `${i.id}-dup`, true))}</span>
          </ul>
        </div>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="my-1.5 grid size-8 shrink-0 place-items-center self-center rounded-sm text-gold-800 hover:bg-gold-100 motion-reduce:hidden"
          aria-label={paused ? playLabel : pauseLabel}
          aria-pressed={paused}
        >
          {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
        </button>
      </div>
    </section>
  );
}
