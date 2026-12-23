"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, type DefaultValues, type FieldValues, type Path, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { z } from "zod";
import type { ActionResult } from "@/lib/action-result";

type Options<TIn extends FieldValues, TOut, R> = {
  schema: z.ZodType<TOut, TIn>;
  defaultValues: DefaultValues<TIn>;
  action: (values: TIn) => Promise<ActionResult<R>>;
  successMessage?: string;
  onSuccess?: (data: R) => void;
  /** Navigate after success (e.g. to the edit page of a created record). */
  redirectTo?: (data: R) => string | null;
  /** Keep values but clear the dirty state after saving (default true). */
  resetOnSuccess?: boolean;
};

/**
 * React Hook Form wired to a Server Action. Validates in the browser with the
 * same Zod schema the server uses, sends raw values, then maps server-side
 * field errors back onto the inputs.
 */
export function useServerForm<TIn extends FieldValues, TOut, R = unknown>(opts: Options<TIn, TOut, R>) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<TIn, unknown, TOut>({
    resolver: zodResolver(opts.schema) as Resolver<TIn, unknown, TOut>,
    defaultValues: opts.defaultValues,
    mode: "onTouched",
  });

  const onSubmit = form.handleSubmit(() => {
    setFormError(null);
    const values = form.getValues();
    startTransition(async () => {
      const result = await opts.action(values);
      if (!result.ok) {
        if (result.fieldErrors) {
          for (const [key, message] of Object.entries(result.fieldErrors)) {
            form.setError(key as Path<TIn>, { type: "server", message });
          }
        }
        setFormError(result.error);
        toast.error(result.error);
        if (result.code === "unauthenticated") router.push("/admin/login");
        return;
      }
      if (opts.resetOnSuccess !== false) form.reset(values);
      if (opts.successMessage) toast.success(opts.successMessage);
      opts.onSuccess?.(result.data);
      const to = opts.redirectTo?.(result.data);
      if (to) router.push(to);
      else router.refresh();
    });
  }, () => {
    setFormError("Please correct the highlighted fields.");
  });

  return { form, onSubmit, pending, formError };
}

/** Warn before leaving the page with unsaved changes. */
export function useUnsavedChangesWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    // Intercept in-app link clicks too.
    const onClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
      if (anchor.origin !== window.location.origin) return;
      if (!window.confirm("You have unsaved changes. Leave this page and discard them?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", handler);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);
}
