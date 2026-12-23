"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

type Slide = { id: string; url: string; width: number | null; height: number | null; alt: string; caption: string };

/** Manually controlled image carousel (no auto-rotation, keyboard accessible). */
export function HeroCarousel({ slides, labels }: { slides: Slide[]; labels: { prev: string; next: string; slide: string } }) {
  const [index, setIndex] = useState(0);
  const count = slides.length;
  const go = (i: number) => setIndex((i + count) % count);
  const slide = slides[index];
  return (
    <figure className="relative" aria-roledescription="carousel" aria-label={labels.slide}>
      <div className="relative aspect-[4/3] overflow-hidden bg-sand-200 sm:aspect-[16/11]">
        {slides.map((s, i) => (
          <Image
            key={s.id}
            src={s.url}
            alt={s.alt}
            fill
            priority={i === 0}
            sizes="(min-width: 1024px) 50vw, 100vw"
            className={cn("object-cover transition-opacity duration-500", i === index ? "opacity-100" : "opacity-0")}
            aria-hidden={i !== index}
          />
        ))}
        {count > 1 ? (
          <div className="absolute bottom-3 end-3 flex items-center gap-1.5 rounded-sm bg-brand-950/70 p-1 backdrop-blur-sm">
            <button type="button" onClick={() => go(index - 1)} className="grid size-9 place-items-center rounded-xs text-white hover:bg-white/15" aria-label={labels.prev}>
              <ChevronLeft className="size-4 rtl:rotate-180" />
            </button>
            <span className="px-1 text-xs tabular text-white/85" aria-live="polite">
              {index + 1} / {count}
            </span>
            <button type="button" onClick={() => go(index + 1)} className="grid size-9 place-items-center rounded-xs text-white hover:bg-white/15" aria-label={labels.next}>
              <ChevronRight className="size-4 rtl:rotate-180" />
            </button>
          </div>
        ) : null}
      </div>
      {slide.caption ? <figcaption className="mt-3 text-sm text-sand-600">{slide.caption}</figcaption> : null}
    </figure>
  );
}
