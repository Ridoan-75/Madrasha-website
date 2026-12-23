"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CrudDialog } from "@/components/admin/crud-dialog";
import { Button } from "@/components/ui/button";
import { acceptFor } from "@/lib/upload-purposes";
import { uploadFile } from "@/lib/upload-client";
import { addAlbumImages, removeAlbumImage, reorderAlbumImages, updateAlbumImage } from "@/server/actions/admin/content-actions";

type Img = { id: string; url: string; captionBn: string; captionEn: string; altBn: string; altEn: string };

/** Bulk upload (mobile-friendly), caption editing, ordering and removal for an album. */
export function AlbumImages({ albumId, images }: { albumId: string; images: Img[] }) {
  const [progress, setProgress] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const ids: string[] = [];
    const list = Array.from(files).slice(0, 50);
    for (const [i, f] of list.entries()) {
      setProgress(`Uploading ${i + 1} of ${list.length}…`);
      try {
        ids.push((await uploadFile(f, "gallery-image")).id);
      } catch (e) {
        toast.error(`${f.name}: ${e instanceof Error ? e.message : "failed"}`);
      }
    }
    setProgress(null);
    if (inputRef.current) inputRef.current.value = "";
    if (!ids.length) return;
    const r = await addAlbumImages({ albumId, mediaIds: ids });
    if (!r.ok) toast.error(r.error);
    else {
      toast.success(`${ids.length} photo(s) added`);
      router.refresh();
    }
  };

  const move = (from: number, to: number) =>
    start(async () => {
      const order = images.map((i) => i.id);
      const [it] = order.splice(from, 1);
      order.splice(to, 0, it);
      const r = await reorderAlbumImages({ albumId, orderedIds: order });
      if (!r.ok) toast.error(r.error);
      router.refresh();
    });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <input ref={inputRef} type="file" multiple accept={acceptFor("gallery-image")} className="sr-only" id="album-upload" onChange={(e) => upload(e.target.files)} />
        <Button type="button" onClick={() => inputRef.current?.click()} disabled={Boolean(progress)}>
          {progress ? <Loader2 className="animate-spin" aria-hidden /> : <ImagePlus aria-hidden />}
          {progress ?? "Upload photos"}
        </Button>
        <p className="text-sm text-sand-600">{images.length} photo(s). JPG, PNG or WebP — large phone photos are resized automatically.</p>
      </div>
      {images.length ? (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-busy={pending}>
          {images.map((img, i) => (
            <li key={img.id} className="overflow-hidden rounded-sm border border-sand-200 bg-white">
              <div className="relative aspect-[4/3] bg-sand-100">
                <Image src={img.url} alt={img.altEn || img.captionEn || ""} fill sizes="(min-width: 1024px) 22vw, 45vw" className="object-cover" />
              </div>
              <p className="truncate px-2 pt-2 text-xs text-sand-600">{img.captionEn || img.captionBn || "No caption"}</p>
              <div className="flex items-center justify-between p-1">
                <span className="flex">
                  <button type="button" disabled={i === 0 || pending} onClick={() => move(i, i - 1)} className="grid size-9 place-items-center rounded-xs hover:bg-sand-100 disabled:opacity-30" aria-label="Move earlier"><ArrowUp className="size-4" /></button>
                  <button type="button" disabled={i === images.length - 1 || pending} onClick={() => move(i, i + 1)} className="grid size-9 place-items-center rounded-xs hover:bg-sand-100 disabled:opacity-30" aria-label="Move later"><ArrowDown className="size-4" /></button>
                </span>
                <span className="flex">
                  <CrudDialog
                    title="Edit caption"
                    size="md"
                    action={updateAlbumImage}
                    defaults={{ id: img.id, captionBn: img.captionBn, captionEn: img.captionEn, altBn: img.altBn, altEn: img.altEn }}
                    fields={[
                      { type: "bilingual", name: "caption", label: "Caption" },
                      { type: "bilingual", name: "alt", label: "Alternative text", hint: "Describe the photo for screen-reader users." },
                    ]}
                    trigger={<button type="button" className="grid size-9 place-items-center rounded-xs hover:bg-sand-100" aria-label="Edit caption"><Pencil className="size-4" /></button>}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      window.confirm("Remove this photo from the album?") &&
                      start(async () => {
                        const r = await removeAlbumImage({ id: img.id });
                        if (!r.ok) toast.error(r.error);
                        router.refresh();
                      })
                    }
                    className="grid size-9 place-items-center rounded-xs text-danger-700 hover:bg-danger-50"
                    aria-label="Remove photo"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-md border border-dashed border-sand-300 px-4 py-10 text-center text-sm text-sand-600">No photos yet.</p>
      )}
    </div>
  );
}
