"use client";

import { useActionState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { HumanCheck } from "@/components/shared/human-check";
import { Alert } from "@/components/ui/alert";
import { Input, Textarea } from "@/components/ui/input";
import type { Dictionary, Locale } from "@/lib/i18n";
import { submitContactAction, type FormState } from "@/server/actions/public-actions";

export function ContactForm({ locale, t }: { locale: Locale; t: Dictionary }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitContactAction, { status: "idle" });
  const c = t.contact;
  if (state.status === "success") {
    return (
      <div className="flex flex-col items-center border border-success-700/20 bg-success-50 px-6 py-10 text-center" role="status">
        <CheckCircle2 className="size-10 text-success-700" aria-hidden />
        <p className="mt-3 font-semibold text-success-700">{c.sent}</p>
      </div>
    );
  }
  const err = (k: string) => {
    const code = state.fieldErrors?.[k];
    if (!code) return undefined;
    return code === "contact-required" ? c.contactRequired : t.errors.invalid;
  };
  const generic =
    state.status === "error" && state.code !== "invalid"
      ? state.code === "rate_limited" ? t.errors.rateLimited : state.code === "captcha" ? t.errors.captcha : t.errors.generic
      : null;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate={false}>
      <FieldRow id="c-name" label={c.name} required error={err("name")} className="sm:col-span-2">
        <Input id="c-name" name="name" required minLength={2} maxLength={100} autoComplete="name" aria-invalid={Boolean(err("name")) || undefined} />
      </FieldRow>
      <FieldRow id="c-email" label={c.yourEmail} error={err("email")}>
        <Input id="c-email" name="email" type="email" maxLength={150} autoComplete="email" aria-invalid={Boolean(err("email")) || undefined} />
      </FieldRow>
      <FieldRow id="c-phone" label={c.yourPhone} error={err("phone")}>
        <Input id="c-phone" name="phone" type="tel" inputMode="tel" maxLength={20} autoComplete="tel" aria-invalid={Boolean(err("phone")) || undefined} />
      </FieldRow>
      <FieldRow id="c-subject" label={c.subject} required error={err("subject")} className="sm:col-span-2">
        <Input id="c-subject" name="subject" required minLength={2} maxLength={150} aria-invalid={Boolean(err("subject")) || undefined} />
      </FieldRow>
      <FieldRow id="c-message" label={c.message} required error={err("message")} className="sm:col-span-2">
        <Textarea id="c-message" name="message" required minLength={10} maxLength={3000} rows={6} aria-invalid={Boolean(err("message")) || undefined} />
      </FieldRow>
      {/* Honeypot: hidden from people, filled by naive bots. */}
      <div className="hidden" aria-hidden>
        <label htmlFor="c-website">Website</label>
        <input id="c-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="sm:col-span-2">
        <HumanCheck locale={locale} />
      </div>
      {generic ? (
        <div className="sm:col-span-2">
          <Alert tone="danger">{generic}</Alert>
        </div>
      ) : null}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-sm bg-brand-700 px-5 font-medium text-white hover:bg-brand-800 disabled:opacity-60">
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
          {pending ? t.common.submitting : c.send}
        </button>
      </div>
    </form>
  );
}

export function FieldRow({ id, label, required, error, hint, className, children }: { id: string; label: string; required?: boolean; error?: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <label htmlFor={id} className="block text-sm font-medium text-sand-800">
        {label}
        {required ? <span className="ms-0.5 text-danger-600" aria-hidden>*</span> : null}
      </label>
      {children}
      {hint && !error ? <p className="text-xs text-sand-600">{hint}</p> : null}
      {error ? <p className="text-xs font-medium text-danger-700" role="alert">{error}</p> : null}
    </div>
  );
}
