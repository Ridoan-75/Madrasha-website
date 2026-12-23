"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { uploadFile } from "@/lib/upload-client";

/** Upload images or PDFs straight into the media library. */
export function MediaUploader() {
  const ref = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const router = useRouter();
  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    let ok = 0;
    for (const [i, f] of Array.from(files).entries()) {
      setStatus(`Uploading ${i + 1}/${files.length}`);
      try {
        await uploadFile(f, f.type === "application/pdf" ? "public-document" : "content-image");
        ok++;
      } catch (e) {
        toast.error(`${f.name}: ${e instanceof Error ? e.message : "failed"}`);
      }
    }
    setStatus(null);
    if (ref.current) ref.current.value = "";
    if (ok) {
      toast.success(`${ok} file(s) uploaded`);
      router.refresh();
    }
  };
  return (
    <>
      <input ref={ref} type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" id="media-upload" onChange={(e) => onFiles(e.target.files)} />
      <Button type="button" onClick={() => ref.current?.click()} disabled={Boolean(status)}>
        {status ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
        {status ?? "Upload files"}
      </Button>
    </>
  );
}
