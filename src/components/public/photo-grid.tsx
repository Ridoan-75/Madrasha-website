"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Dialog as DialogPrimitive } from "radix-ui";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { toBengaliDigits } from "@/lib/utils";

export type Photo = { id: string; url: string; width: number | null; height: number | null; alt: string; caption: string };

type Labels = { lightbox: string; close: string; prev: string; next: string; counter: (current: number, total: number) => string };

/** Responsive photo grid with an accessible, keyboard-operable lightbox. */
export function PhotoGrid({ photos, labels, bengaliDigits = false }: { photos: Photo[]; labels: Omit<Labels, "counter"> & { counterTemplate: string }; bengaliDigits?: boolean }) {
  const [index, setIndex] = useState<number | null>(null);
  const total = photos.length;
  const go = useCallback((delta: number) => setIndex((i) => (i === null ? i : (i + delta + total) % total)), [total]);
  const num = (n: number) => (bengaliDigits ? toBengaliDigits(n) : String(n));
  const counter = (c: number) => labels.counterTemplate.replace("{current}", num(c)).replace("{total}", num(total));

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, go]);

  const current = index === null ? null : photos[index];
  return (
    <>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
        {photos.map((p, i) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => setIndex(i)}
              className="group relative block aspect-square w-full overflow-hidden bg-sand-100 focus-visible:outline-offset-4"
              aria-label={`${p.alt || p.caption || labels.lightbox} — ${counter(i + 1)}`}
            >
              <Image src={p.url} alt="" fill sizes="(min-width: 1024px) 24vw, (min-width: 640px) 32vw, 48vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
            </button>
            {p.caption ? <p className="mt-1.5 line-clamp-2 text-xs text-sand-600">{p.caption}</p> : null}
          </li>
        ))}
      </ul>

      <DialogPrimitive.Root open={index !== null} onOpenChange={(o) => !o && setIndex(null)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/90 data-[state=open]:animate-fade-in" />
          <DialogPrimitive.Content className="fixed inset-0 z-50 flex flex-col outline-none" aria-describedby={undefined}>
            <DialogPrimitive.Title className="sr-only">{labels.lightbox}</DialogPrimitive.Title>
            <div className="flex items-center justify-between gap-4 px-4 py-3 text-white/85">
              <p className="text-sm tabular" aria-live="polite">
                {index !== null ? counter(index + 1) : ""}
              </p>
              <DialogPrimitive.Close className="grid size-11 place-items-center rounded-sm hover:bg-white/10" aria-label={labels.close}>
                <X className="size-6" />
              </DialogPrimitive.Close>
            </div>
            <div className="relative min-h-0 flex-1">
              {current ? (
                <Image key={current.id} src={current.url} alt={current.alt || current.caption} fill sizes="100vw" className="object-contain animate-fade-in" priority />
              ) : null}
              {total > 1 ? (
                <>
                  <button type="button" onClick={() => go(-1)} className="absolute start-2 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white hover:bg-black/70" aria-label={labels.prev}>
                    <ChevronLeft className="size-6 rtl:rotate-180" />
                  </button>
                  <button type="button" onClick={() => go(1)} className="absolute end-2 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white hover:bg-black/70" aria-label={labels.next}>
                    <ChevronRight className="size-6 rtl:rotate-180" />
                  </button>
                </>
              ) : null}
            </div>
            <p className="min-h-14 px-4 py-4 text-center text-sm text-white/85">{current?.caption}</p>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
