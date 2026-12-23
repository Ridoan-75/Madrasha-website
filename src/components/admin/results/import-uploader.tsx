"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { acceptFor } from "@/lib/upload-purposes";
import { uploadFile } from "@/lib/upload-client";
import { createResultImport } from "@/server/actions/admin/results-actions";

/** Upload a CSV, Excel or PDF result file and open its review screen. */
export function ResultImportUploader({ examinationClassId }: { examinationClassId: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setProgress(0);
    try {
      const media = await uploadFile(file, "result-import", setProgress);
      setProgress(null);
      start(async () => {
        const r = await createResultImport({ examinationClassId, fileId: media.id });
        if (!r.ok) return void toast.error(r.error);
        router.push(`/admin/results/imports/${r.data.id}`);
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
      setProgress(null);
    } finally {
      if (ref.current) ref.current.value = "";
    }
  };
  return (
    <>
      <input ref={ref} type="file" accept={acceptFor("result-import")} className="sr-only" id="result-file" onChange={(e) => onFile(e.target.files?.[0])} />
      <Button type="button" onClick={() => ref.current?.click()} disabled={progress !== null || pending}>
        {progress !== null || pending ? <Loader2 className="animate-spin" aria-hidden /> : <FileUp aria-hidden />}
        {progress !== null ? `Uploading ${progress}%` : pending ? "Reading file…" : "Upload CSV, Excel or PDF"}
      </Button>
    </>
  );
}
