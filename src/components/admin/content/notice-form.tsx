"use client";

import { FormProvider } from "react-hook-form";
import { BilingualField, DateField, FormSection, SelectField, SwitchField, TextField } from "@/components/admin/form/fields";
import { FormActions } from "@/components/admin/form/form-actions";
import { MediaField } from "@/components/admin/form/media-field";
import { MultiMediaField } from "@/components/admin/form/multi-media-field";
import { BilingualRichText } from "@/components/admin/form/rich-text";
import { useServerForm } from "@/components/admin/form/use-server-form";
import type { UploadedMedia } from "@/lib/upload-purposes";
import { saveNotice } from "@/server/actions/admin/content-actions";
import { noticeSchema, type NoticeInput } from "@/validation/admin/content";

export const STATUS_OPTIONS = [
  { value: "DRAFT", label: "Draft — not visible" },
  { value: "PUBLISHED", label: "Published (or scheduled)" },
  { value: "ARCHIVED", label: "Unpublished / archived" },
];

export function NoticeForm({ defaults, categories, attachment, images }: { defaults: NoticeInput; categories: { value: string; label: string }[]; attachment: UploadedMedia | null; images: UploadedMedia[] }) {
  const { form, onSubmit, pending, formError } = useServerForm({
    schema: noticeSchema,
    defaultValues: defaults,
    action: saveNotice,
    successMessage: "Notice saved",
    redirectTo: (d) => (defaults.id ? null : `/admin/notices/${d.id}`),
  });
  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <FormSection title="Notice content" description="Write in Bangla, English or both. Visitors see their language, falling back to the other when empty.">
              <BilingualField name="title" label="Title" required maxLength={300} />
              <BilingualField name="summary" label="Short summary" multiline rows={2} hint="Shown in lists and search results." maxLength={600} />
              <BilingualRichText name="body" label="Full text" />
            </FormSection>
            <FormSection title="Attachments">
              <MediaField name="attachmentId" label="Notice PDF" purpose="public-document" initial={attachment} hint="PDF only. Visitors can view it in the browser or download it." />
              <MultiMediaField name="imageIds" label="Images" purpose="content-image" initial={images} hint="Optional photos shown below the notice. JPG, PNG or WebP." />
            </FormSection>
          </div>
          <div className="space-y-5 lg:col-span-4">
            <FormSection title="Publication">
              <SelectField name="status" label="Status" options={STATUS_OPTIONS} />
              <DateField name="publishAt" label="Publish at" type="datetime-local" hint="Leave empty to publish immediately. A future time schedules the notice (Bangladesh time)." />
              <DateField name="expiresAt" label="Hide after" type="datetime-local" hint="Optional. The notice disappears from the board after this time." />
            </FormSection>
            <FormSection title="Display">
              <SelectField name="categoryId" label="Category" options={categories} placeholder="No category" />
              <SwitchField name="isPinned" label="Pin to top" hint="Pinned notices appear first on the notice board." />
              <SwitchField name="isFeatured" label="Featured" hint="Highlighted on the homepage." />
              <TextField name="slug" label="URL slug" hint="Generated from the title when empty." maxLength={90} />
            </FormSection>
          </div>
        </div>
        <FormActions pending={pending} dirty={form.formState.isDirty} error={formError} isNew={!defaults.id} />
      </form>
    </FormProvider>
  );
}
