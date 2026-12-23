"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronDown, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { HomeSectionKey } from "@/generated/prisma/enums";
import { saveHomeSections } from "@/server/actions/admin/site-actions";

type Section = { key: HomeSectionKey; isVisible: boolean; titleBn: string; titleEn: string; subtitleBn: string; subtitleEn: string; itemLimit: number | null };

const LABELS: Record<string, { name: string; help: string; limit?: boolean }> = {
  ANNOUNCEMENTS: { name: "Announcement ticker", help: "Scrolling strip of active announcements." },
  NOTICES: { name: "Notice board", help: "Latest published notices.", limit: true },
  PRINCIPAL_MESSAGE: { name: "Principal’s message", help: "From Settings → Principal. Shown beside the notice board when placed next to it." },
  INTRODUCTION: { name: "Introduction", help: "Intro text and image (Hero & content tab)." },
  AT_A_GLANCE: { name: "At a glance", help: "Established year, EIIN and real counts of teachers, classes and programs." },
  ADMISSION: { name: "Admission band", help: "Shown when an admission session is published or a title is set." },
  ACADEMICS: { name: "Academic programs", help: "Published programs, or the class list." },
  TEACHERS: { name: "Teachers", help: "Public teacher profiles.", limit: true },
  ACHIEVEMENTS: { name: "Achievements", help: "Published achievements.", limit: true },
  NEWS_EVENTS: { name: "News & events", help: "Latest news and upcoming events.", limit: true },
  GALLERY: { name: "Gallery preview", help: "Latest albums with photos." },
  CONTACT: { name: "Contact & map", help: "Address, phone, email and map." },
};

/** Ordered, toggleable list of homepage sections. Empty sections never render publicly. */
export function HomeSectionsEditor({ initial }: { initial: Section[] }) {
  const [sections, setSections] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const dirty = JSON.stringify(sections) !== JSON.stringify(initial);
  const update = (key: string, patch: Partial<Section>) => setSections((s) => s.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) =>
    setSections((s) => {
      const a = [...s];
      const [it] = a.splice(i, 1);
      a.splice(i + d, 0, it);
      return a;
    });
  const save = () =>
    start(async () => {
      const r = await saveHomeSections({ sections: sections.map((s) => ({ ...s, itemLimit: s.itemLimit ?? null })) });
      if (!r.ok) toast.error(r.error);
      else {
        toast.success("Homepage layout saved");
        router.refresh();
      }
    });
  return (
    <div className="space-y-3">
      <ol className="space-y-2">
        {sections.map((s, i) => {
          const meta = LABELS[s.key] ?? { name: s.key, help: "" };
          const expanded = open === s.key;
          return (
            <li key={s.key} className={`rounded-md border bg-white shadow-card ${s.isVisible ? "border-sand-200" : "border-dashed border-sand-300 opacity-75"}`}>
              <div className="flex items-center gap-2 p-2 sm:gap-3 sm:p-3">
                <span className="w-6 shrink-0 text-center text-sm font-semibold text-sand-400 tabular">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium text-sand-900">
                    {s.isVisible ? <Eye className="size-4 text-success-700" aria-hidden /> : <EyeOff className="size-4 text-sand-400" aria-hidden />}
                    {meta.name}
                  </p>
                  <p className="hidden text-xs text-sand-500 sm:block">{meta.help}</p>
                </div>
                <Switch checked={s.isVisible} onCheckedChange={(v) => update(s.key, { isVisible: v })} aria-label={`Show ${meta.name}`} />
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="grid size-9 place-items-center rounded-xs hover:bg-sand-100 disabled:opacity-30" aria-label={`Move ${meta.name} up`}><ArrowUp className="size-4" /></button>
                <button type="button" disabled={i === sections.length - 1} onClick={() => move(i, 1)} className="grid size-9 place-items-center rounded-xs hover:bg-sand-100 disabled:opacity-30" aria-label={`Move ${meta.name} down`}><ArrowDown className="size-4" /></button>
                <button type="button" onClick={() => setOpen(expanded ? null : s.key)} className="grid size-9 place-items-center rounded-xs hover:bg-sand-100" aria-expanded={expanded} aria-label={`Customise ${meta.name}`}>
                  <ChevronDown className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
                </button>
              </div>
              {expanded ? (
                <div className="grid gap-3 border-t border-sand-200 p-3 md:grid-cols-2">
                  <label className="space-y-1 text-sm">Heading (বাংলা)<Input lang="bn" value={s.titleBn} onChange={(e) => update(s.key, { titleBn: e.target.value })} placeholder="Default heading" /></label>
                  <label className="space-y-1 text-sm">Heading (English)<Input value={s.titleEn} onChange={(e) => update(s.key, { titleEn: e.target.value })} placeholder="Default heading" /></label>
                  <label className="space-y-1 text-sm">Subtitle (বাংলা)<Input lang="bn" value={s.subtitleBn} onChange={(e) => update(s.key, { subtitleBn: e.target.value })} /></label>
                  <label className="space-y-1 text-sm">Subtitle (English)<Input value={s.subtitleEn} onChange={(e) => update(s.key, { subtitleEn: e.target.value })} /></label>
                  {meta.limit ? (
                    <label className="space-y-1 text-sm">Number of items<Input type="number" min={1} max={24} value={s.itemLimit ?? ""} onChange={(e) => update(s.key, { itemLimit: e.target.value ? Number(e.target.value) : null })} placeholder="Default" /></label>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
      <div className="flex items-center justify-end gap-3">
        {dirty ? <span className="text-sm text-sand-600">Unsaved layout changes</span> : null}
        <Button type="button" onClick={save} loading={pending} disabled={!dirty}>Save layout</Button>
      </div>
    </div>
  );
}
