"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { HumanCheck } from "@/components/shared/human-check";
import { Alert } from "@/components/ui/alert";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import type { Dictionary, Locale } from "@/lib/i18n";
import { shrinkImage } from "@/lib/client-image";
import { submitAdmissionAction, type FormState } from "@/server/actions/public-actions";
import { FieldRow } from "./contact-form";

type Props = { sessionId: string; classes: { id: string; name: string }[]; locale: Locale; t: Dictionary };

export function AdmissionForm({ sessionId, classes, locale, t }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitAdmissionAction, { status: "idle" });
  const [preparing, setPreparing] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const f = t.admission.form;

  if (state.status === "success") {
    return (
      <div className="flex flex-col items-center border border-success-700/20 bg-success-50 px-6 py-12 text-center" role="status">
        <CheckCircle2 className="size-12 text-success-700" aria-hidden />
        <h2 className="mt-4 font-display text-2xl font-semibold text-success-700">{f.success}</h2>
        {state.reference ? (
          <p className="mt-4 text-sand-800">
            {f.applicationNo}: <strong className="font-mono text-lg tracking-wider">{state.reference}</strong>
          </p>
        ) : null}
        <p className="mt-3 max-w-md text-sm text-sand-700">{f.successBody}</p>
      </div>
    );
  }

  const err = (k: string) => (state.fieldErrors?.[k] ? (k === "documents" && state.code === "file" ? state.fieldErrors[k] : t.errors.invalid) : undefined);
  const general =
    state.status === "error" && state.code !== "invalid" && state.code !== "file"
      ? state.code === "rate_limited" ? t.errors.rateLimited : state.code === "captcha" ? t.errors.captcha : state.code === "closed" ? t.admission.closed : t.errors.generic
      : state.status === "error"
        ? t.errors.invalid
        : null;

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setPreparing(true);
    try {
      const photo = fd.get("photo");
      if (photo instanceof File && photo.size > 0) fd.set("photo", await shrinkImage(photo, { maxEdge: 1200, maxBytes: 800 * 1024 }));
      const docs = fd.getAll("documents").filter((d): d is File => d instanceof File && d.size > 0);
      fd.delete("documents");
      for (const d of docs.slice(0, 3)) fd.append("documents", await shrinkImage(d, { maxEdge: 2000, maxBytes: 900 * 1024 }));
    } finally {
      setPreparing(false);
    }
    startTransition(() => action(fd));
  };
  const busy = pending || preparing;

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-10" encType="multipart/form-data">
      <input type="hidden" name="sessionId" value={sessionId} />
      <p className="text-sm text-sand-700">{f.intro}</p>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-display text-lg font-semibold text-brand-950">{f.applicant}</legend>
        <FieldRow id="a-class" label={f.class} required error={err("classId")} className="sm:col-span-2">
          <NativeSelect id="a-class" name="classId" required defaultValue="">
            <option value="" disabled>—</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </NativeSelect>
        </FieldRow>
        <FieldRow id="a-name-en" label={f.nameEn} required error={err("applicantNameEn")}>
          <Input id="a-name-en" name="applicantNameEn" required minLength={2} maxLength={120} autoComplete="off" lang="en" />
        </FieldRow>
        <FieldRow id="a-name-bn" label={f.nameBn} error={err("applicantNameBn")}>
          <Input id="a-name-bn" name="applicantNameBn" maxLength={120} lang="bn" />
        </FieldRow>
        <FieldRow id="a-dob" label={f.dob} required error={err("dateOfBirth")}>
          <Input id="a-dob" name="dateOfBirth" type="date" required />
        </FieldRow>
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium text-sand-800">{f.gender}<span className="ms-0.5 text-danger-600" aria-hidden>*</span></legend>
          <div className="flex h-10 items-center gap-6">
            {(["MALE", "FEMALE"] as const).map((g) => (
              <label key={g} className="flex items-center gap-2 text-sm">
                <input type="radio" name="gender" value={g} required className="size-4 accent-brand-700" />
                {g === "MALE" ? f.male : f.female}
              </label>
            ))}
          </div>
        </fieldset>
        <FieldRow id="a-brn" label={f.birthRegNo} error={err("birthRegNo")} className="sm:col-span-2">
          <Input id="a-brn" name="birthRegNo" inputMode="numeric" maxLength={20} />
        </FieldRow>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-display text-lg font-semibold text-brand-950">{f.parents}</legend>
        <FieldRow id="a-father" label={f.father} required error={err("fatherName")}>
          <Input id="a-father" name="fatherName" required minLength={2} maxLength={120} />
        </FieldRow>
        <FieldRow id="a-mother" label={f.mother} required error={err("motherName")}>
          <Input id="a-mother" name="motherName" required minLength={2} maxLength={120} />
        </FieldRow>
        <FieldRow id="a-guardian" label={f.guardian} required error={err("guardianName")}>
          <Input id="a-guardian" name="guardianName" required minLength={2} maxLength={120} />
        </FieldRow>
        <FieldRow id="a-relation" label={f.relation} required error={err("guardianRelation")}>
          <Input id="a-relation" name="guardianRelation" required minLength={2} maxLength={60} />
        </FieldRow>
        <FieldRow id="a-phone" label={f.guardianPhone} required error={err("guardianPhone")} hint="01XXXXXXXXX">
          <Input id="a-phone" name="guardianPhone" type="tel" inputMode="tel" required maxLength={16} autoComplete="tel" />
        </FieldRow>
        <FieldRow id="a-email" label={f.guardianEmail} error={err("guardianEmail")}>
          <Input id="a-email" name="guardianEmail" type="email" maxLength={150} autoComplete="email" />
        </FieldRow>
        <FieldRow id="a-address" label={f.address} required error={err("presentAddress")} className="sm:col-span-2">
          <Textarea id="a-address" name="presentAddress" required minLength={5} maxLength={400} rows={3} />
        </FieldRow>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-4 font-display text-lg font-semibold text-brand-950">{f.education}</legend>
        <FieldRow id="a-prev-inst" label={f.previousInstitution} className="sm:col-span-3">
          <Input id="a-prev-inst" name="previousInstitution" maxLength={200} />
        </FieldRow>
        <FieldRow id="a-prev-class" label={f.previousClass}>
          <Input id="a-prev-class" name="previousClass" maxLength={60} />
        </FieldRow>
        <FieldRow id="a-prev-result" label={f.previousResult}>
          <Input id="a-prev-result" name="previousResult" maxLength={60} />
        </FieldRow>
        <FieldRow id="a-additional" label={f.additional} className="sm:col-span-3">
          <Textarea id="a-additional" name="additionalInfo" maxLength={1000} rows={3} />
        </FieldRow>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-display text-lg font-semibold text-brand-950">{f.documents}</legend>
        <FieldRow id="a-photo" label={f.photo} hint="JPG / PNG">
          <Input id="a-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" capture="user" />
        </FieldRow>
        <FieldRow id="a-docs" label={f.documents} hint={f.documentsHint} error={err("documents")}>
          <Input id="a-docs" name="documents" type="file" accept="image/jpeg,image/png,application/pdf" multiple />
        </FieldRow>
      </fieldset>

      <div className="hidden" aria-hidden>
        <label htmlFor="a-website">Website</label>
        <input id="a-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="space-y-4 border-t border-sand-200 pt-6">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="consent" required className="mt-1 size-4 accent-brand-700" />
          <span>{f.consent}</span>
        </label>
        <HumanCheck locale={locale} />
        {general ? <Alert tone="danger">{general}</Alert> : null}
        <button type="submit" disabled={busy} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-brand-700 px-6 font-semibold text-white hover:bg-brand-800 disabled:opacity-60 sm:w-auto">
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : null}
          {busy ? t.common.submitting : f.submit}
        </button>
      </div>
    </form>
  );
}
