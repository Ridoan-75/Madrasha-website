import { eventFields } from "@/components/admin/content/field-sets";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage } from "@/components/admin/page";
import { saveEvent } from "@/server/actions/admin/content-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { categoryOptions } from "@/server/queries/admin";
import { albumOptions } from "@/server/queries/admin-options";

export const metadata = { title: "New event" };

export default async function NewEvent() {
  await requirePagePermission("news.manage");
  const f = eventFields(await categoryOptions("EVENT"), await albumOptions(), null);
  return (
    <AdminPage title="New event" crumbs={[{ label: "Events", href: "/admin/events" }, { label: "New" }]}>
      <DeclarativeForm
        action={saveEvent}
        redirectTo="/admin/events/:id"
        successMessage="Event saved"
        sections={[{ title: "Event", fields: f.content }, { title: "Publication & display", fields: f.settings }]}
        defaults={{ titleBn: "", titleEn: "", summaryBn: "", summaryEn: "", descriptionBn: "", descriptionEn: "", slug: "", startsAt: "", endsAt: "", isAllDay: false, venueBn: "", venueEn: "", categoryId: "", coverImageId: null, albumId: "", status: "DRAFT", publishAt: "", isFeatured: false }}
      />
    </AdminPage>
  );
}
