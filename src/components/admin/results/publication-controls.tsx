"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, EyeOff, Send, ShieldAlert, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { changePublication } from "@/server/actions/admin/results-actions";

type Action = "review" | "publish" | "unpublish" | "withhold" | "draft";
const COPY: Record<Action, { title: string; body: string; label: string; reason?: boolean; danger?: boolean }> = {
  review: { title: "Send for publication review?", body: "Marks stay editable. A staff member with publication rights can then publish.", label: "Send for review" },
  publish: { title: "Publish these results?", body: "Every student in this class will be able to find their result by examination, year, class, roll and registration number. Make sure the marks have been checked against the original records.", label: "Publish results" },
  unpublish: { title: "Unpublish these results?", body: "Students will no longer find these results online. The marks are kept.", label: "Unpublish", reason: true, danger: true },
  withhold: { title: "Withhold these results?", body: "Results are hidden from the public with a recorded reason.", label: "Withhold", reason: true, danger: true },
  draft: { title: "Return to draft?", body: "The results go back to draft for further editing.", label: "Return to draft" },
};

export function PublicationControls({ examinationClassId, status, canPublish, blockers, warnings }: { examinationClassId: string; status: string; canPublish: boolean; blockers: string[]; warnings: string[] }) {
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const run = () =>
    start(async () => {
      if (!action) return;
      const r = await changePublication({ examinationClassId, action, reason });
      if (!r.ok) return void toast.error(r.error);
      toast.success(action === "publish" ? "Results published" : "Status updated");
      setAction(null);
      setReason("");
      router.refresh();
    });
  const copy = action ? COPY[action] : null;
  return (
    <div className="space-y-3">
      {blockers.length ? (
        <Alert tone="warning" title="Not ready to publish">
          <ul className="list-disc ps-4">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
        </Alert>
      ) : status !== "PUBLISHED" ? (
        <Alert tone="success" title="Ready for publication">All required checks pass.</Alert>
      ) : null}
      {warnings.length ? (
        <Alert tone="info" title="Please check">
          <ul className="list-disc ps-4">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </Alert>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {status === "DRAFT" || status === "WITHHELD" ? <Button variant="outline" onClick={() => setAction("review")}><Send aria-hidden /> Send for review</Button> : null}
        {status === "IN_REVIEW" ? <Button variant="outline" onClick={() => setAction("draft")}><Undo2 aria-hidden /> Back to draft</Button> : null}
        {canPublish && status !== "PUBLISHED" ? <Button onClick={() => setAction("publish")} disabled={blockers.length > 0}><CheckCircle2 aria-hidden /> Publish results</Button> : null}
        {canPublish && status === "PUBLISHED" ? <Button variant="danger-outline" onClick={() => setAction("unpublish")}><EyeOff aria-hidden /> Unpublish</Button> : null}
        {canPublish && status !== "WITHHELD" ? <Button variant="ghost" onClick={() => setAction("withhold")}><ShieldAlert aria-hidden /> Withhold</Button> : null}
        {!canPublish ? <p className="self-center text-sm text-sand-600">Publishing requires the “publish results” permission.</p> : null}
      </div>
      <Dialog open={Boolean(action)} onOpenChange={(o) => !o && setAction(null)}>
        {copy ? (
          <DialogContent title={copy.title} size="md">
            <p className="text-sm text-sand-700">{copy.body}</p>
            {copy.reason ? (
              <label className="mt-4 block text-sm font-medium">Reason (recorded in the audit log)
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className="mt-1" />
              </label>
            ) : null}
            <DialogFooter>
              <Button variant="outline" onClick={() => setAction(null)}>Cancel</Button>
              <Button variant={copy.danger ? "danger" : "primary"} loading={pending} disabled={copy.reason && !reason.trim()} onClick={run}>{copy.label}</Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
