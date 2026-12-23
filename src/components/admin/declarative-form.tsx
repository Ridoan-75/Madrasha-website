"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FormProvider, useForm, type FieldValues } from "react-hook-form";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action-result";
import { DeclarativeFields, type FieldDef } from "./crud-dialog";
import { FormSection } from "./form/fields";
import { FormActions } from "./form/form-actions";

export type FormSectionDef = { title: string; description?: string; fields: FieldDef[] };

/** Full-page form assembled from declarative sections; validated on the server. */
export function DeclarativeForm<T extends FieldValues>({ sections, defaults, action, successMessage = "Changes saved", submitLabel, redirectTo, layout = "stack" }: { sections: FormSectionDef[]; defaults: T; action: (values: T) => Promise<ActionResult<{ id?: string } | undefined | unknown>>; successMessage?: string; submitLabel?: string; redirectTo?: string; layout?: "stack" | "two-column" }) {
  const form = useForm<T>({ defaultValues: defaults as never });
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const submit = form.handleSubmit(() =>
    start(async () => {
      setError(null);
      const values = form.getValues();
      const result = await action(values);
      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        Object.entries(result.fieldErrors ?? {}).forEach(([k, message]) => form.setError(k as never, { type: "server", message }));
        return;
      }
      form.reset(values);
      toast.success(successMessage);
      const id = result.data && typeof result.data === "object" && "id" in result.data ? String((result.data as { id?: string }).id ?? "") : "";
      if (redirectTo) router.push(redirectTo.replace(":id", id));
      else router.refresh();
    }),
  );
  return (
    <FormProvider {...form}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <div className={layout === "two-column" ? "grid gap-5 xl:grid-cols-2" : "space-y-5"}>
          {sections.map((s) => (
            <FormSection key={s.title} title={s.title} description={s.description}>
              <DeclarativeFields fields={s.fields} />
            </FormSection>
          ))}
        </div>
        <FormActions pending={pending} dirty={form.formState.isDirty} error={error} submitLabel={submitLabel} isNew={Boolean(redirectTo)} />
      </form>
    </FormProvider>
  );
}
