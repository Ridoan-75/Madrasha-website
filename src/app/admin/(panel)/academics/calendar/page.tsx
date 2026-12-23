import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { CrudDialog, type FieldDef } from "@/components/admin/crud-dialog";
import { DataTable, StatusBadge } from "@/components/admin/data-table";
import { AdminPage, Panel } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { formatDateOnly, toDateInputValue } from "@/lib/i18n/format";
import { deleteCalendarEvent, saveCalendarEvent } from "@/server/actions/admin/academic-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual } from "@/server/queries/admin";
import { yearOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Academic calendar" };

export default async function CalendarAdmin() {
  await requirePagePermission("academics.manage");
  const [rows, years] = await Promise.all([db.calendarEvent.findMany({ orderBy: { startsOn: "desc" }, take: 300, include: { academicYear: true } }), yearOptions()]);
  const current = await db.academicYear.findFirst({ where: { isCurrent: true } });
  const fields: FieldDef[] = [
    { type: "bilingual", name: "title", label: "Title", required: true },
    { type: "select", name: "type", label: "Type", options: [{ value: "HOLIDAY", label: "Holiday" }, { value: "EXAM", label: "Examination" }, { value: "ACADEMIC", label: "Academic" }, { value: "EVENT", label: "Event" }, { value: "OTHER", label: "Other" }] },
    { type: "select", name: "academicYearId", label: "Academic year", options: years, placeholder: "Any year" },
    { type: "date", name: "startsOn", label: "From", required: true },
    { type: "date", name: "endsOn", label: "To (optional)" },
    { type: "bilingual", name: "description", label: "Details", multiline: true, rows: 2 },
    { type: "switch", name: "isPublished", label: "Show on website", span: 2 },
  ];
  return (
    <AdminPage title="Academic calendar & holidays" crumbs={[{ label: "Academic setup", href: "/admin/academics" }, { label: "Calendar" }]} actions={<CrudDialog title="New calendar entry" fields={fields} action={saveCalendarEvent} defaults={{ titleBn: "", titleEn: "", descriptionBn: "", descriptionEn: "", type: "HOLIDAY", academicYearId: current?.id ?? "", startsOn: "", endsOn: "", isPublished: true }} trigger={<Button><Plus aria-hidden /> New entry</Button>} />}>
      <Panel bodyClassName="p-0 sm:p-0">
        <DataTable
          caption="Calendar entries"
          rows={rows}
          rowKey={(r) => r.id}
          empty="No calendar entries yet."
          columns={[
            { key: "title", header: "Title", mobile: "primary", cell: (r) => <span className="font-medium">{bilingual(r.titleBn, r.titleEn)}</span> },
            { key: "date", header: "Dates", cell: (r) => `${formatDateOnly(r.startsOn, "en", "short")}${r.endsOn ? ` – ${formatDateOnly(r.endsOn, "en", "short")}` : ""}` },
            { key: "type", header: "Type", cell: (r) => r.type.toLowerCase() },
            { key: "year", header: "Year", cell: (r) => r.academicYear?.name ?? "—" },
            { key: "status", header: "Visible", cell: (r) => <StatusBadge status={r.isPublished ? "PUBLISHED" : "DRAFT"} /> },
          ]}
          actions={(r) => (
            <>
              <CrudDialog title="Edit calendar entry" fields={fields} action={saveCalendarEvent} defaults={{ id: r.id, titleBn: r.titleBn, titleEn: r.titleEn, descriptionBn: r.descriptionBn, descriptionEn: r.descriptionEn, type: r.type, academicYearId: r.academicYearId ?? "", startsOn: toDateInputValue(r.startsOn), endsOn: r.endsOn ? toDateInputValue(r.endsOn) : "", isPublished: r.isPublished }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />
              <ConfirmAction action={deleteCalendarEvent.bind(null, { id: r.id })} title="Delete this entry?" description="It will be removed from the public calendar." confirmLabel="Delete" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Delete</Button>} />
            </>
          )}
        />
      </Panel>
    </AdminPage>
  );
}
