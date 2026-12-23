import type { FieldDef } from "@/components/admin/crud-dialog";
import type { UploadedMedia } from "@/lib/upload-purposes";

export const STATUS_OPTIONS = [
  { value: "DRAFT", label: "Draft — not visible" },
  { value: "PUBLISHED", label: "Published (or scheduled)" },
  { value: "ARCHIVED", label: "Unpublished / archived" },
];

export const publicationFields: FieldDef[] = [
  { type: "select", name: "status", label: "Status", options: STATUS_OPTIONS },
  { type: "date", name: "publishAt", label: "Publish at", dateType: "datetime-local", hint: "Empty = immediately. A future time schedules publication (Bangladesh time)." },
];

export function newsFields(categories: { value: string; label: string }[], cover: UploadedMedia | null): { content: FieldDef[]; settings: FieldDef[] } {
  return {
    content: [
      { type: "bilingual", name: "title", label: "Title", required: true },
      { type: "bilingual", name: "excerpt", label: "Excerpt", multiline: true, rows: 2, hint: "Short summary for lists and sharing." },
      { type: "richtext", name: "body", label: "Article" },
    ],
    settings: [
      { type: "media", name: "coverImageId", label: "Cover image", purpose: "content-image", initial: cover, aspect: "wide", span: 2 },
      ...publicationFields,
      { type: "select", name: "categoryId", label: "Category", options: categories, placeholder: "No category" },
      { type: "text", name: "slug", label: "URL slug", hint: "Generated from the title when empty." },
      { type: "switch", name: "isFeatured", label: "Featured on homepage", span: 2 },
    ],
  };
}

export function eventFields(categories: { value: string; label: string }[], albums: { value: string; label: string }[], cover: UploadedMedia | null): { content: FieldDef[]; settings: FieldDef[] } {
  return {
    content: [
      { type: "bilingual", name: "title", label: "Event name", required: true },
      { type: "bilingual", name: "summary", label: "Summary", multiline: true, rows: 2 },
      { type: "richtext", name: "description", label: "Details" },
      { type: "date", name: "startsAt", label: "Starts", dateType: "datetime-local", required: true },
      { type: "date", name: "endsAt", label: "Ends", dateType: "datetime-local" },
      { type: "switch", name: "isAllDay", label: "All-day event", hint: "Show dates only, without times.", span: 2 },
      { type: "bilingual", name: "venue", label: "Venue" },
    ],
    settings: [
      { type: "media", name: "coverImageId", label: "Cover image", purpose: "content-image", initial: cover, aspect: "wide", span: 2 },
      { type: "select", name: "albumId", label: "Photo album", options: albums, placeholder: "No album", hint: "Show photos from a gallery album on the event page." },
      { type: "select", name: "categoryId", label: "Category", options: categories, placeholder: "No category" },
      ...publicationFields,
      { type: "text", name: "slug", label: "URL slug", hint: "Generated from the name when empty." },
      { type: "switch", name: "isFeatured", label: "Featured", span: 2 },
    ],
  };
}

export function albumFields(categories: { value: string; label: string }[], cover: UploadedMedia | null): FieldDef[] {
  return [
    { type: "bilingual", name: "title", label: "Album title", required: true },
    { type: "bilingual", name: "description", label: "Description", multiline: true, rows: 2 },
    { type: "date", name: "eventDate", label: "Date of photos" },
    { type: "select", name: "categoryId", label: "Category", options: categories, placeholder: "No category" },
    ...publicationFields,
    { type: "text", name: "slug", label: "URL slug" },
    { type: "media", name: "coverImageId", label: "Cover image", purpose: "gallery-image", initial: cover, hint: "Defaults to the first photo.", span: 2 },
  ];
}
