import type { FormSectionDef } from "@/components/admin/declarative-form";
import { publicationFields } from "./field-sets";

export const SITE_PAGE_SECTIONS: FormSectionDef[] = [
  {
    title: "Page",
    fields: [
      { type: "bilingual", name: "title", label: "Title", required: true },
      { type: "bilingual", name: "summary", label: "Summary", multiline: true, rows: 2 },
      { type: "richtext", name: "body", label: "Content" },
    ],
  },
  {
    title: "Publication",
    fields: [
      ...publicationFields,
      { type: "text", name: "slug", label: "URL slug", hint: "The page lives at /bn/pages/<slug>." },
      { type: "number", name: "sortOrder", label: "Order", step: "1" },
      { type: "switch", name: "showInFooter", label: "Link in footer", span: 2 },
    ],
  },
  {
    title: "Search engines",
    fields: [
      { type: "bilingual", name: "seoTitle", label: "SEO title" },
      { type: "bilingual", name: "seoDescription", label: "SEO description", multiline: true, rows: 2 },
    ],
  },
];
