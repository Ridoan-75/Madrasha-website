"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ScanText } from "lucide-react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { submitOcrText } from "@/server/actions/admin/results-actions";

/**
 * Optional OCR for scanned result PDFs, run entirely in the administrator's
 * browser (no student data is sent to third parties). The Tesseract engine and
 * language data (English + Bangla) are downloaded from jsDelivr on first use.
 */
export function OcrRunner({ importId, fileUrl }: { importId: string; fileUrl: string }) {
  const [status, setStatus] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const router = useRouter();

  const run = async () => {
    try {
      setStatus("Loading PDF…");
      const res = await fetch(fileUrl, { credentials: "same-origin" });
      if (!res.ok) throw new Error("Could not load the PDF");
      const bytes = new Uint8Array(await res.arrayBuffer());
      const [{ getDocumentProxy }, { createWorker }] = await Promise.all([import("unpdf"), import("tesseract.js")]);
      const pdf = await getDocumentProxy(bytes);
      setStatus("Starting OCR engine (first run downloads ~15 MB)…");
      const worker = await createWorker(["eng", "ben"], 1, {
        logger: (m: { status: string; progress: number }) => {
          if (m.status === "recognizing text") setProgress(Math.round(m.progress * 100));
        },
      });
      const pages: string[] = [];
      try {
        for (let i = 1; i <= Math.min(pdf.numPages, 40); i++) {
          setStatus(`Reading page ${i} of ${pdf.numPages}…`);
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 2.2 });
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Canvas is not available in this browser");
          await page.render({ canvasContext: ctx, canvas, viewport }).promise;
          const { data } = await worker.recognize(canvas);
          pages.push(data.text);
        }
      } finally {
        await worker.terminate();
      }
      setStatus("Sending recognised text for parsing…");
      const r = await submitOcrText({ importId, pages });
      if (!r.ok) throw new Error(r.error);
      toast.success(`OCR found ${r.data.rows} candidate row(s). Review every value.`);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "OCR failed");
    } finally {
      setStatus(null);
      setProgress(0);
    }
  };

  return (
    <Alert tone="warning" title="Scanned PDF — no text layer" action={<Button onClick={run} disabled={Boolean(status)}>{status ? <Loader2 className="animate-spin" aria-hidden /> : <ScanText aria-hidden />}Run OCR</Button>}>
      <p>OCR (optical character recognition) reads the scanned pages in your browser. It is often wrong about digits, so every roll, registration number and mark must be checked. For reliable results, type the marks into the CSV/Excel template instead.</p>
      {status ? <p className="mt-2 font-medium" aria-live="polite">{status}{progress ? ` ${progress}%` : ""}</p> : null}
    </Alert>
  );
}
