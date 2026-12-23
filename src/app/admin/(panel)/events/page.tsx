import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { AdminPagination, DataTable, FilterBar, PublishBadge, RowLink } from "@/components/admin/data-table";
import { AdminPage } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import type { Prisma } from "@/generated/prisma/client";
import { formatDateTime } from "@/lib/i18n/format";
import { deleteEvent } from "@/server/actions/admin/content-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, pageParams } from "@/server/queries/admin";

export const metadata = { title: "Events" };

export default async function EventsAdmin(props: PageProps<"/admin/events">) {
  await requirePagePermission("news.manage");
  const { get, page, skip, take } = pageParams(await props.searchParams);
  const q = get("q");
  const where: Prisma.EventWhereInput = { deletedAt: null, ...(q ? { OR: [{ titleBn: { contains: q, mode: "insensitive" } }, { titleEn: { contains: q, mode: "insensitive" } }] } : {}) };
  const [total, rows] = await Promise.all([db.event.count({ where }), db.event.findMany({ where, orderBy: { startsAt: "desc" }, skip, take })]);
  const now = new Date();
  return (
    <AdminPage title="Events" crumbs={[{ label: "Events" }]} actions={<Button asChild><Link href="/admin/events/new"><Plus aria-hidden /> New event</Link></Button>}>
      <FilterBar action="/admin/events" q={q} />
      <DataTable
        caption="Events"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No events yet."
        columns={[
          { key: "title", header: "Event", mobile: "primary", cell: (r) => <RowLink href={`/admin/events/${r.id}`}>{bilingual(r.titleBn, r.titleEn)}</RowLink> },
          { key: "when", header: "Starts", cell: (r) => formatDateTime(r.startsAt, "en", { month: "short", hour: "numeric", minute: "2-digit" }) },
          { key: "status", header: "Status", cell: (r) => <PublishBadge status={r.status} publishedAt={r.publishedAt} now={now} /> },
        ]}
        actions={(r) => (
          <>
            <Button asChild size="sm" variant="ghost"><Link href={`/admin/events/${r.id}`}><Pencil aria-hidden /> Edit</Link></Button>
            <ConfirmAction action={deleteEvent.bind(null, { id: r.id })} title="Delete this event?" description="It will be removed from the website." confirmLabel="Delete" successMessage="Event deleted" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Delete</Button>} />
          </>
        )}
      />
      <AdminPagination basePath="/admin/events" page={page} pageCount={Math.ceil(total / take)} total={total} params={{ q }} />
    </AdminPage>
  );
}
