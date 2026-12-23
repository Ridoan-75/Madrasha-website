"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Controller, useFormContext } from "react-hook-form";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { acceptFor, type UploadedMedia, type UploadPurpose } from "@/lib/upload-purposes";
import { uploadFile } from "@/lib/upload-client";

/** Ordered list of uploaded images bound to an array of media ids. */
export function MultiMediaField({ name, label, purpose, initial = [], max = 12, hint }: { name: string; label: string; purpose: UploadPurpose; initial?: UploadedMedia[]; max?: number; hint?: string }) {
  const { control } = useFormContext();
  const [known, setKnown] = useState<Record<string, UploadedMedia>>(() => Object.fromEntries(initial.map((m) => [m.id, m])));
  const [busy, setBusy] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => {
        const ids = (field.value as string[] | undefined) ?? [];
        const add = async (files: FileList | null) => {
          if (!files?.length) return;
          const list = Array.from(files).slice(0, Math.max(0, max - ids.length));
          const next = [...ids];
          for (const [i, file] of list.entries()) {
            setBusy(`Uploading ${i + 1} of ${list.length}…`);
            try {
              const m = await uploadFile(file, purpose);
              setKnown((k) => ({ ...k, [m.id]: m }));
              next.push(m.id);
              field.onChange([...next]);
            } catch (e) {
              toast.error(`${file.name}: ${e instanceof Error ? e.message : "upload failed"}`);
            }
          }
          setBusy(null);
          if (inputRef.current) inputRef.current.value = "";
        };
        const move = (from: number, to: number) => {
          const arr = [...ids];
          const [it] = arr.splice(from, 1);
          arr.splice(to, 0, it);
          field.onChange(arr);
        };
        return (
          <div className="space-y-2">
            <Label>{label}</Label>
            {ids.length ? (
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ids.map((id, i) => (
                  <li key={id} className="group relative overflow-hidden rounded-sm border border-sand-200 bg-sand-100">
                    <div className="relative aspect-[4/3]">
                      {known[id] ? <Image src={known[id].url} alt="" fill sizes="200px" className="object-cover" /> : null}
                    </div>
                    <div className="flex justify-between bg-white p-1">
                      <span className="flex">
                        <button type="button" disabled={i === 0} onClick={() => move(i, i - 1)} className="grid size-8 place-items-center rounded-xs hover:bg-sand-100 disabled:opacity-30" aria-label="Move earlier"><ArrowUp className="size-3.5" /></button>
                        <button type="button" disabled={i === ids.length - 1} onClick={() => move(i, i + 1)} className="grid size-8 place-items-center rounded-xs hover:bg-sand-100 disabled:opacity-30" aria-label="Move later"><ArrowDown className="size-3.5" /></button>
                      </span>
                      <button type="button" onClick={() => field.onChange(ids.filter((x) => x !== id))} className="grid size-8 place-items-center rounded-xs text-danger-700 hover:bg-danger-50" aria-label="Remove image"><X className="size-4" /></button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            <input ref={inputRef} type="file" multiple accept={acceptFor(purpose)} className="sr-only" id={`${name}-input`} onChange={(e) => add(e.target.files)} />
            {ids.length < max ? (
              <button type="button" onClick={() => inputRef.current?.click()} disabled={Boolean(busy)} className="inline-flex h-10 items-center gap-2 rounded-sm border border-dashed border-sand-400 px-3 text-sm text-sand-700 hover:bg-sand-50">
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />}
                {busy ?? "Add images"}
              </button>
            ) : null}
            {hint ? <p className="text-xs text-sand-600">{hint}</p> : null}
          </div>
        );
      }}
    />
  );
}
