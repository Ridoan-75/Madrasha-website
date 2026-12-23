"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import { Controller, useFormContext } from "react-hook-form";
import { fieldError } from "./error-utils";
import { FileText, ImageUp, Loader2, RefreshCw, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { acceptFor, type UploadedMedia, type UploadPurpose } from "@/lib/upload-purposes";
import { uploadFile } from "@/lib/upload-client";
import { cn, formatBytes } from "@/lib/utils";

type Props = {
  name: string;
  label: React.ReactNode;
  purpose: UploadPurpose;
  initial?: UploadedMedia | null;
  hint?: string;
  className?: string;
  aspect?: "square" | "wide" | "portrait" | "auto";
};

/**
 * Upload field bound to a mediaId form value: drag & drop or tap to choose
 * (works with mobile cameras/files), progress bar, preview, replace, remove.
 */
export function MediaField({ name, label, purpose, initial = null, hint, className, aspect = "auto" }: Props) {
  const id = useId();
  const { control, formState } = useFormContext();
  const error = fieldError(formState.errors, name);
  const [media, setMedia] = useState<UploadedMedia | null>(initial);
  const [progress, setProgress] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const aspectClass = { square: "aspect-square", wide: "aspect-[16/9]", portrait: "aspect-[4/5]", auto: "aspect-[4/3]" }[aspect];

  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => {
        const start = async (file: File | undefined) => {
          if (!file) return;
          setProgress(0);
          try {
            const uploaded = await uploadFile(file, purpose, setProgress);
            setMedia(uploaded);
            field.onChange(uploaded.id);
            toast.success("File uploaded");
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Upload failed");
          } finally {
            setProgress(null);
            if (inputRef.current) inputRef.current.value = "";
          }
        };
        const hasValue = Boolean(field.value) && media;
        return (
          <div className={cn("min-w-0 space-y-1.5", className)}>
            <Label htmlFor={id}>{label}</Label>
            <input ref={inputRef} id={id} type="file" accept={acceptFor(purpose)} className="sr-only" onChange={(e) => start(e.target.files?.[0])} aria-describedby={hint ? `${id}-hint` : undefined} />
            {hasValue ? (
              <div className="overflow-hidden rounded-sm border border-sand-200 bg-white">
                {media.kind === "IMAGE" ? (
                  <div className={cn("relative bg-sand-100", aspectClass)}>
                    <Image src={media.url} alt="" fill sizes="320px" className="object-contain" unoptimized={media.url.startsWith("/api/")} />
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-3">
                    <FileText className="size-8 shrink-0 text-danger-700" aria-hidden />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{media.originalName}</p>
                      <p className="text-xs text-sand-500">{formatBytes(media.sizeBytes)}</p>
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap gap-1 border-t border-sand-200 p-1.5">
                  <button type="button" onClick={() => inputRef.current?.click()} disabled={progress !== null} className="inline-flex h-9 items-center gap-1.5 rounded-xs px-2.5 text-sm text-sand-700 hover:bg-sand-100">
                    <RefreshCw className="size-4" aria-hidden /> Replace
                  </button>
                  {media.kind !== "IMAGE" ? (
                    <a href={media.url} target="_blank" rel="noopener" className="inline-flex h-9 items-center rounded-xs px-2.5 text-sm text-sand-700 hover:bg-sand-100">Open</a>
                  ) : null}
                  <button type="button" onClick={() => { field.onChange(null); setMedia(null); }} className="ms-auto inline-flex h-9 items-center gap-1.5 rounded-xs px-2.5 text-sm text-danger-700 hover:bg-danger-50">
                    <Trash2 className="size-4" aria-hidden /> Remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); start(e.dataTransfer.files?.[0]); }}
                disabled={progress !== null}
                className={cn("flex w-full flex-col items-center justify-center gap-2 rounded-sm border-2 border-dashed px-4 py-8 text-center transition-colors", drag ? "border-brand-500 bg-brand-50" : "border-sand-300 bg-sand-25 hover:border-sand-400", error && "border-danger-600")}
              >
                {progress !== null ? <Loader2 className="size-6 animate-spin text-brand-600" aria-hidden /> : purpose.includes("image") || purpose.includes("photo") || purpose === "branding" ? <ImageUp className="size-6 text-sand-400" aria-hidden /> : <UploadCloud className="size-6 text-sand-400" aria-hidden />}
                <span className="text-sm font-medium text-sand-800">{progress !== null ? `Uploading… ${progress}%` : "Choose a file or drag it here"}</span>
                {progress !== null ? (
                  <span className="h-1.5 w-40 overflow-hidden rounded-full bg-sand-200" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress">
                    <span className="block h-full bg-brand-600 transition-[width]" style={{ width: `${progress}%` }} />
                  </span>
                ) : null}
              </button>
            )}
            {hint && !error ? <p id={`${id}-hint`} className="text-xs text-sand-600">{hint}</p> : null}
            {error ? <p role="alert" className="text-xs font-medium text-danger-700">{error}</p> : null}
          </div>
        );
      }}
    />
  );
}
