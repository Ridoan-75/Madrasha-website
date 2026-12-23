import { notFound } from "next/navigation";
import { eventFields } from "@/components/admin/content/field-sets";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage } from "@/components/admin/page";
import { toDateTimeLocalValue } from "@/lib/i18n/format";
import { saveEvent } from "@/server/actions/admin/content-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, categoryOptions, media, publishAtValue } from "@/server/queries/admin";
import { albumOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Edit event" };

export default async function EditEvent(props: PageProps<"/admin/events/[id]">) {
  await requirePagePermission("news.manage");
  const { id } = await props.params;
  const e = await db.event.findFirst({ where: { id, deletedAt: null }, include: { coverImage: true } });
  if (!e) notFound();
  const f = eventFields(await categoryOptions("EVENT"), await albumOptions(), media(e.coverImage));
  return (
    <AdminPage title={bilingual(e.titleBn, e.titleEn)} crumbs={[{ label: "Events", href: "/admin/events" }, { label: "Edit" }]}>
      <DeclarativeForm
        action={saveEvent}
        successMessage="Event saved"
        sections={[{ title: "Event", fields: f.content }, { title: "Publication & display", fields: f.settings }]}
        defaults={{ id: e.id, titleBn: e.titleBn, titleEn: e.titleEn, summaryBn: e.summaryBn, summaryEn: e.summaryEn, descriptionBn: e.descriptionBn, descriptionEn: e.descriptionEn, slug: e.slug, startsAt: toDateTimeLocalValue(e.startsAt), endsAt: e.endsAt ? toDateTimeLocalValue(e.endsAt) : "", isAllDay: e.isAllDay, venueBn: e.venueBn, venueEn: e.venueEn, categoryId: e.categoryId ?? "", coverImageId: e.coverImageId, albumId: e.albumId ?? "", status: e.status, publishAt: publishAtValue(e.status, e.publishedAt), isFeatured: e.isFeatured }}
      />
    </AdminPage>
  );
}
