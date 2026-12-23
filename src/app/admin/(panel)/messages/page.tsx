import { Mail, Phone, Trash2 } from "lucide-react";
import { ActionButton, ConfirmAction } from "@/components/admin/confirm-action";
import { AdminPagination, FilterBar, StatusBadge } from "@/components/admin/data-table";
import { AdminPage, EmptyPanel } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import type { Prisma } from "@/generated/prisma/client";
import { formatDateTime } from "@/lib/i18n/format";
import { deleteMessage, setMessageStatus } from "@/server/actions/admin/message-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { pageParams } from "@/server/queries/admin";

export const metadata = { title: "Messages" };

export default async function MessagesAdmin(props: PageProps<"/admin/messages">) {
  await requirePagePermission("messages.manage");
  const { get, page, skip, take } = pageParams(await props.searchParams);
  const q = get("q");
  const status = get("status");
  const where: Prisma.ContactMessageWhereInput = {
    ...(status ? { status: status as "NEW" | "READ" | "REPLIED" | "ARCHIVED" } : { status: { not: "ARCHIVED" } }),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { subject: { contains: q, mode: "insensitive" } }, { message: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [total, rows] = await Promise.all([db.contactMessage.count({ where }), db.contactMessage.findMany({ where, orderBy: { createdAt: "desc" }, skip, take })]);
  return (
    <AdminPage title="Contact messages" description="Messages sent from the public contact form." crumbs={[{ label: "Messages" }]}>
      <FilterBar action="/admin/messages" q={q} filters={[{ name: "status", label: "Status", value: status, options: [{ value: "NEW", label: "New" }, { value: "READ", label: "Read" }, { value: "REPLIED", label: "Replied" }, { value: "ARCHIVED", label: "Archived" }] }]} />
      {rows.length ? (
        <ul className="space-y-3">
          {rows.map((m) => (
            <li key={m.id} className={`rounded-md border bg-white p-4 shadow-card ${m.status === "NEW" ? "border-info-700/30" : "border-sand-200"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-sand-900">{m.subject}</p>
                  <p className="text-sm text-sand-600">{m.name} · {formatDateTime(m.createdAt, "en", { month: "short", hour: "numeric", minute: "2-digit" })}</p>
                </div>
                <StatusBadge status={m.status} />
              </div>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-sand-800">{m.message}</p>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                {m.email ? <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`} className="inline-flex items-center gap-1.5 text-brand-700 hover:underline"><Mail className="size-4" aria-hidden />{m.email}</a> : null}
                {m.phone ? <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1.5 text-brand-700 hover:underline"><Phone className="size-4" aria-hidden />{m.phone}</a> : null}
              </div>
              <div className="mt-3 flex flex-wrap gap-2 border-t border-sand-100 pt-3">
                {m.status !== "READ" ? <ActionButton action={setMessageStatus.bind(null, { id: m.id, status: "READ" })}>Mark read</ActionButton> : null}
                {m.status !== "REPLIED" ? <ActionButton action={setMessageStatus.bind(null, { id: m.id, status: "REPLIED" })}>Mark replied</ActionButton> : null}
                {m.status !== "ARCHIVED" ? <ActionButton action={setMessageStatus.bind(null, { id: m.id, status: "ARCHIVED" })} variant="ghost">Archive</ActionButton> : null}
                <ConfirmAction action={deleteMessage.bind(null, { id: m.id })} title="Delete this message?" description="This cannot be undone." confirmLabel="Delete" trigger={<Button size="sm" variant="ghost" className="ms-auto text-danger-700"><Trash2 aria-hidden /> Delete</Button>} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyPanel title="No messages" />
      )}
      <AdminPagination basePath="/admin/messages" page={page} pageCount={Math.ceil(total / take)} total={total} params={{ q, status }} />
    </AdminPage>
  );
}
