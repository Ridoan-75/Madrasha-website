"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, FormProvider, useForm, useFormContext, type FieldValues } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import type { ActionResult } from "@/lib/action-result";
import type { UploadedMedia, UploadPurpose } from "@/lib/upload-purposes";
import { BilingualField, CheckboxField, DateField, FormGrid, NumberField, SelectField, SwitchField, TextAreaField, TextField } from "./form/fields";
import { MediaField } from "./form/media-field";
import { BilingualRichText } from "./form/rich-text";

export type FieldDef =
  | { type: "text"; name: string; label: string; required?: boolean; hint?: string; inputType?: string; span?: 2 }
  | { type: "textarea"; name: string; label: string; required?: boolean; hint?: string; rows?: number; span?: 2 }
  | { type: "number"; name: string; label: string; required?: boolean; hint?: string; step?: string; span?: 2 }
  | { type: "date"; name: string; label: string; required?: boolean; hint?: string; dateType?: "date" | "datetime-local" | "time"; span?: 2 }
  | { type: "select"; name: string; label: string; required?: boolean; hint?: string; options: { value: string; label: string }[]; placeholder?: string; span?: 2 }
  | { type: "switch"; name: string; label: string; hint?: string; span?: 2 }
  | { type: "checkbox"; name: string; label: string; span?: 2 }
  | { type: "bilingual"; name: string; label: string; required?: boolean; hint?: string; multiline?: boolean; rows?: number }
  | { type: "richtext"; name: string; label: string; hint?: string }
  | { type: "checkboxes"; name: string; label: string; hint?: string; options: { value: string; label: string; description?: string }[]; groups?: boolean }
  | { type: "media"; name: string; label: string; purpose: UploadPurpose; hint?: string; initial?: UploadedMedia | null; aspect?: "square" | "wide" | "portrait" | "auto"; span?: 2 };

/** Renders a list of declarative field definitions inside a FormProvider. */
export function DeclarativeFields({ fields }: { fields: FieldDef[] }) {
  const span = (f: { span?: 2 }) => (f.span === 2 ? "md:col-span-2" : undefined);
  return (
    <FormGrid>
      {fields.map((f) => {
        switch (f.type) {
          case "text":
            return <TextField key={f.name} name={f.name} label={f.label} required={f.required} hint={f.hint} type={f.inputType} className={span(f)} />;
          case "textarea":
            return <TextAreaField key={f.name} name={f.name} label={f.label} required={f.required} hint={f.hint} rows={f.rows} className={span(f)} />;
          case "number":
            return <NumberField key={f.name} name={f.name} label={f.label} required={f.required} hint={f.hint} step={f.step} className={span(f)} />;
          case "date":
            return <DateField key={f.name} name={f.name} label={f.label} required={f.required} hint={f.hint} type={f.dateType} className={span(f)} />;
          case "select":
            return <SelectField key={f.name} name={f.name} label={f.label} required={f.required} hint={f.hint} options={f.options} placeholder={f.placeholder} className={span(f)} />;
          case "switch":
            return <SwitchField key={f.name} name={f.name} label={f.label} hint={f.hint} className={span(f)} />;
          case "checkbox":
            return <CheckboxField key={f.name} name={f.name} label={f.label} className={span(f)} />;
          case "bilingual":
            return <BilingualField key={f.name} name={f.name} label={f.label} required={f.required} hint={f.hint} multiline={f.multiline} rows={f.rows} className="md:col-span-2" />;
          case "richtext":
            return (
              <div key={f.name} className="md:col-span-2">
                <BilingualRichText name={f.name} label={f.label} hint={f.hint} />
              </div>
            );
          case "checkboxes":
            return <CheckboxGroup key={f.name} name={f.name} label={f.label} hint={f.hint} options={f.options} />;
          case "media":
            return <MediaField key={f.name} name={f.name} label={f.label} purpose={f.purpose} hint={f.hint} initial={f.initial} aspect={f.aspect} className={span(f)} />;
        }
      })}
    </FormGrid>
  );
}

function CheckboxGroup({ name, label, hint, options }: { name: string; label: string; hint?: string; options: { value: string; label: string; description?: string }[] }) {
  const { control } = useFormContext();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const value: string[] = Array.isArray(field.value) ? field.value : [];
        return (
          <fieldset className="md:col-span-2">
            <legend className="text-sm font-medium text-sand-800">{label}</legend>
            {hint ? <p className="mt-0.5 text-xs text-sand-600">{hint}</p> : null}
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {options.map((o) => (
                <label key={o.value} className="flex items-start gap-2.5 rounded-sm border border-sand-200 px-3 py-2 text-sm hover:bg-sand-25">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0 accent-brand-700"
                    checked={value.includes(o.value)}
                    onChange={(e) => field.onChange(e.target.checked ? [...value, o.value] : value.filter((v) => v !== o.value))}
                  />
                  <span><span className="font-medium text-sand-900">{o.label}</span>{o.description ? <span className="block text-xs text-sand-600">{o.description}</span> : null}</span>
                </label>
              ))}
            </div>
            {fieldState.error?.message ? <p role="alert" className="mt-1 text-xs font-medium text-danger-700">{fieldState.error.message}</p> : null}
          </fieldset>
        );
      }}
    />
  );
}

type Props<T extends FieldValues> = {
  title: string;
  description?: string;
  fields: FieldDef[];
  defaults: T;
  action: (values: T) => Promise<ActionResult<unknown>>;
  trigger: React.ReactNode;
  submitLabel?: string;
  successMessage?: string;
  size?: "sm" | "md" | "lg" | "xl";
};

/** Create/edit dialog for configuration entities. Validation runs on the server. */
export function CrudDialog<T extends FieldValues>({ title, description, fields, defaults, action, trigger, submitLabel = "Save", successMessage = "Saved", size = "lg" }: Props<T>) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const form = useForm<T>({ defaultValues: defaults as never });

  const submit = form.handleSubmit(() =>
    start(async () => {
      setError(null);
      const result = await action(form.getValues());
      if (!result.ok) {
        setError(result.error);
        Object.entries(result.fieldErrors ?? {}).forEach(([k, message]) => form.setError(k as never, { type: "server", message }));
        return;
      }
      toast.success(successMessage);
      setOpen(false);
      form.reset(defaults);
      router.refresh();
    }),
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o && form.formState.isDirty && !pending && !window.confirm("Discard unsaved changes?")) return;
        setOpen(o);
        if (!o) {
          form.reset(defaults);
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={title} description={description} size={size}>
        <FormProvider {...form}>
          <form onSubmit={submit} noValidate className="space-y-4">
            {error ? <Alert tone="danger">{error}</Alert> : null}
            <DeclarativeFields fields={fields} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={pending}>{submitLabel}</Button>
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
}
