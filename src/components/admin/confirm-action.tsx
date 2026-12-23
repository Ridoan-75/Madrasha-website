"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog } from "radix-ui";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

type Props = {
  action: () => Promise<ActionResult<unknown>>;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  successMessage?: string;
  destructive?: boolean;
  redirectTo?: string;
  trigger: React.ReactNode;
  /** Require typing this word to confirm (for irreversible operations). */
  confirmWord?: string;
};

/** Confirmation dialog for destructive or significant operations. */
export function ConfirmAction({ action, title, description, confirmLabel = "Confirm", successMessage, destructive = true, redirectTo, trigger, confirmWord }: Props) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const run = () =>
    start(async () => {
      const result = await action();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOpen(false);
      if (successMessage) toast.success(successMessage);
      if (redirectTo) router.push(redirectTo);
      else router.refresh();
    });
  return (
    <AlertDialog.Root open={open} onOpenChange={(o) => { setOpen(o); setTyped(""); }}>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-brand-950/55 data-[state=open]:animate-fade-in" />
        <AlertDialog.Content className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md rounded-lg bg-white p-5 shadow-overlay outline-none data-[state=open]:animate-pop-in sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2">
          <AlertDialog.Title className="font-display text-lg font-semibold text-brand-950">{title}</AlertDialog.Title>
          <AlertDialog.Description asChild>
            <div className="mt-2 text-sm text-sand-700">{description}</div>
          </AlertDialog.Description>
          {confirmWord ? (
            <label className="mt-4 block text-sm">
              Type <strong className="font-mono">{confirmWord}</strong> to confirm
              <input value={typed} onChange={(e) => setTyped(e.target.value)} className="mt-1.5 h-10 w-full rounded-sm border border-sand-300 px-3 font-mono" autoComplete="off" />
            </label>
          ) : null}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialog.Cancel className={cn(buttonVariants({ variant: "outline" }))}>Cancel</AlertDialog.Cancel>
            <Button variant={destructive ? "danger" : "primary"} loading={pending} disabled={Boolean(confirmWord) && typed !== confirmWord} onClick={run}>
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

/** Button that runs a Server Action directly (no confirmation). */
export function ActionButton({ action, children, successMessage, variant = "outline", size = "sm", className }: { action: () => Promise<ActionResult<unknown>>; children: React.ReactNode; successMessage?: string; variant?: "outline" | "primary" | "secondary" | "ghost" | "danger-outline"; size?: "sm" | "md"; className?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      loading={pending}
      className={className}
      onClick={() =>
        start(async () => {
          const r = await action();
          if (!r.ok) toast.error(r.error);
          else {
            if (successMessage) toast.success(successMessage);
            router.refresh();
          }
        })
      }
    >
      {children}
    </Button>
  );
}
