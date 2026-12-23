"use client";

import { useId } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { fieldError } from "./error-utils";
import { Checkbox, controlClass, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

type Base = { name: string; label: React.ReactNode; hint?: React.ReactNode; required?: boolean; className?: string; disabled?: boolean };

function useFieldError(name: string): string | undefined {
  const { formState } = useFormContext();
  return fieldError(formState.errors, name);
}

function Wrapper({ id, label, hint, error, required, className, children }: { id: string; label: React.ReactNode; hint?: React.ReactNode; error?: string; required?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={id}>
        {label}
        {required ? <span className="ms-0.5 text-danger-600" aria-hidden>*</span> : null}
      </Label>
      {children}
      {hint && !error ? <p id={`${id}-hint`} className="text-xs leading-relaxed text-sand-600">{hint}</p> : null}
      {error ? <p id={`${id}-error`} role="alert" className="text-xs font-medium text-danger-700">{error}</p> : null}
    </div>
  );
}

function aria(id: string, hint: unknown, error: string | undefined) {
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": [hint && !error ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined,
  } as const;
}

export function TextField({ name, label, hint, required, className, disabled, type = "text", placeholder, inputMode, autoComplete, lang, maxLength }: Base & { type?: string; placeholder?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]; autoComplete?: string; lang?: string; maxLength?: number }) {
  const id = useId();
  const { register } = useFormContext();
  const error = useFieldError(name);
  return (
    <Wrapper id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <Input id={id} type={type} placeholder={placeholder} inputMode={inputMode} autoComplete={autoComplete} lang={lang} maxLength={maxLength} disabled={disabled} {...aria(id, hint, error)} {...register(name)} />
    </Wrapper>
  );
}

export function NumberField({ name, label, hint, required, className, disabled, step = "any", min, max }: Base & { step?: string; min?: number; max?: number }) {
  const id = useId();
  const { register } = useFormContext();
  const error = useFieldError(name);
  return (
    <Wrapper id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <Input id={id} type="number" inputMode="decimal" step={step} min={min} max={max} disabled={disabled} className="tabular" {...aria(id, hint, error)} {...register(name)} />
    </Wrapper>
  );
}

export function TextAreaField({ name, label, hint, required, className, disabled, rows = 3, lang, maxLength }: Base & { rows?: number; lang?: string; maxLength?: number }) {
  const id = useId();
  const { register } = useFormContext();
  const error = useFieldError(name);
  return (
    <Wrapper id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <Textarea id={id} rows={rows} lang={lang} maxLength={maxLength} disabled={disabled} {...aria(id, hint, error)} {...register(name)} />
    </Wrapper>
  );
}

export function SelectField({ name, label, hint, required, className, disabled, options, placeholder }: Base & { options: { value: string; label: string }[]; placeholder?: string }) {
  const id = useId();
  const { register } = useFormContext();
  const error = useFieldError(name);
  return (
    <Wrapper id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <NativeSelect id={id} disabled={disabled} {...aria(id, hint, error)} {...register(name)}>
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </NativeSelect>
    </Wrapper>
  );
}

export function DateField({ name, label, hint, required, className, disabled, type = "date" }: Base & { type?: "date" | "datetime-local" | "time" }) {
  const id = useId();
  const { register } = useFormContext();
  const error = useFieldError(name);
  return (
    <Wrapper id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <Input id={id} type={type} disabled={disabled} {...aria(id, hint, error)} {...register(name)} />
    </Wrapper>
  );
}

export function SwitchField({ name, label, hint, className, disabled }: Omit<Base, "required">) {
  const id = useId();
  const { control } = useFormContext();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className={cn("flex items-start justify-between gap-4 rounded-sm border border-sand-200 bg-sand-25 px-3.5 py-3", className)}>
          <div className="min-w-0">
            <label htmlFor={id} className="text-sm font-medium text-sand-900">{label}</label>
            {hint ? <p id={`${id}-hint`} className="mt-0.5 text-xs text-sand-600">{hint}</p> : null}
          </div>
          <Switch id={id} checked={Boolean(field.value)} onCheckedChange={field.onChange} disabled={disabled} aria-describedby={hint ? `${id}-hint` : undefined} />
        </div>
      )}
    />
  );
}

export function CheckboxField({ name, label, className, disabled }: { name: string; label: React.ReactNode; className?: string; disabled?: boolean }) {
  const id = useId();
  const { register } = useFormContext();
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <Checkbox id={id} disabled={disabled} {...register(name)} />
      <label htmlFor={id} className="text-sm text-sand-800">{label}</label>
    </div>
  );
}

/** Bangla + English pair for one content field. */
export function BilingualField({ name, label, hint, required, multiline, rows = 3, className, maxLength }: { name: string; label: string; hint?: string; required?: boolean; multiline?: boolean; rows?: number; className?: string; maxLength?: number }) {
  const Comp = multiline ? TextAreaField : TextField;
  return (
    <fieldset className={cn("grid gap-3 md:grid-cols-2", className)}>
      <legend className="sr-only">{label}</legend>
      <Comp name={`${name}Bn`} label={<>{label} <span className="font-normal text-sand-500">· বাংলা</span></>} lang="bn" required={required} rows={rows} hint={hint} maxLength={maxLength} />
      <Comp name={`${name}En`} label={<>{label} <span className="font-normal text-sand-500">· English</span></>} lang="en" rows={rows} maxLength={maxLength} />
    </fieldset>
  );
}

export function FormGrid({ children, cols = 2, className }: { children: React.ReactNode; cols?: 1 | 2 | 3 | 4; className?: string }) {
  const map = { 1: "", 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "md:grid-cols-2 lg:grid-cols-4" };
  return <div className={cn("grid gap-4", map[cols], className)}>{children}</div>;
}

export function FormSection({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-md border border-sand-200 bg-white shadow-card", className)}>
      <header className="border-b border-sand-200 px-4 py-3.5 sm:px-5">
        <h2 className="font-semibold text-sand-900">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-sand-600">{description}</p> : null}
      </header>
      <div className="space-y-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}

export { controlClass };
