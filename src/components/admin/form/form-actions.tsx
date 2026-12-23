"use client";

import { Save } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useUnsavedChangesWarning } from "./use-server-form";

/** Save bar: sticky at the bottom on mobile (above the tab bar), inline on desktop. */
export function FormActions({ pending, dirty, error, submitLabel = "Save changes", secondary, isNew = false }: { pending: boolean; dirty: boolean; error?: string | null; submitLabel?: string; secondary?: React.ReactNode; isNew?: boolean }) {
  useUnsavedChangesWarning(dirty && !pending);
  return (
    <div className="sticky bottom-16 z-20 -mx-3 border-t border-sand-200 bg-white/95 px-3 py-3 backdrop-blur sm:-mx-5 sm:px-5 lg:static lg:mx-0 lg:rounded-md lg:border lg:px-5 lg:shadow-card">
      {error ? <Alert tone="danger" className="mb-3">{error}</Alert> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-sand-600" aria-live="polite">{isNew ? (dirty ? "Not saved yet." : "Fill in the form, then save.") : dirty ? "You have unsaved changes." : "All changes saved."}</p>
        <div className="flex flex-wrap gap-2">
          {secondary}
          <Button type="submit" loading={pending}>
            {!pending ? <Save aria-hidden /> : null}
            {submitLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
