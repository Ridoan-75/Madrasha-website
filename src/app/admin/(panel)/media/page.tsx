import Image from "next/image";
import { FileSpreadsheet, FileText, Lock, Pencil, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { CrudDialog } from "@/components/admin/crud-dialog";
import { AdminPagination, FilterBar } from "@/components/admin/data-table";
import { MediaUploader } from "@/components/admin/content/media-uploader";
import { AdminPage, EmptyPanel } from "@/components/admin/page";
import type { Prisma } from "@/generated/prisma/client";
import { formatBytes } from "@/lib/utils";
import { deleteMedia, updateMediaAlt } from "@/server/actions/admin/media-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { pageParams } from "@/server/queries/admin";
import { mediaUrl } from "@/server/storage/media";

export const metadata = { title: "Media library" };

export default async function MediaLibrary(props: PageProps<"/admin/media">) {
  await requirePagePermission("media.manage");
  const { get, page } = pageParams(await props.searchParams);
  const q = get("q");
  const kind = get("kind");
  const take = 48;
  const where: Prisma.MediaAssetWhereInput = {
    deletedAt: null,
    ...(q ? { originalName: { contains: q, mode: "insensitive" } } : {}),
    ...(kind ? { kind: kind as "IMAGE" | "PDF" | "SPREADSHEET" | "CSV" } : {}),
  };
  const [total, rows] = await Promise.all([db.mediaAsset.count({ where }), db.mediaAsset.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * take, take })]);
  return (
    <AdminPage title="Media library" description="All uploaded files. Images are optimised and stripped of location metadata on upload. Files in use cannot be deleted." crumbs={[{ label: "Media" }]} actions={<MediaUploader />}>
      <FilterBar action="/admin/media" q={q} placeholder="Search file names…" filters={[{ name: "kind", label: "Type", value: kind, options: [{ value: "IMAGE", label: "Images" }, { value: "PDF", label: "PDF" }, { value: "SPREADSHEET", label: "Excel" }, { value: "CSV", label: "CSV" }] }]} />
      {rows.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {rows.map((m) => (
            <li key={m.id} className="overflow-hidden rounded-md border border-sand-200 bg-white shadow-card">
              <div className="relative grid aspect-square place-items-center bg-sand-100">
                {m.kind === "IMAGE" && m.visibility === "PUBLIC" ? (
                  <Image src={mediaUrl(m)} alt={m.altEn || m.altBn || ""} fill sizes="200px" className="object-cover" />
                ) : m.kind === "PDF" ? (
                  <FileText className="size-10 text-danger-700" aria-hidden />
                ) : (
                  <FileSpreadsheet className="size-10 text-success-700" aria-hidden />
                )}
                {m.visibility === "PRIVATE" ? <span className="absolute start-2 top-2 inline-flex items-center gap-1 rounded-xs bg-brand-950/80 px-1.5 py-0.5 text-[0.625rem] font-semibold text-white"><Lock className="size-3" aria-hidden /> Private</span> : null}
              </div>
              <div className="space-y-1 p-2">
                <a href={mediaUrl(m)} target="_blank" rel="noopener" className="block truncate text-xs font-medium text-sand-900 hover:underline" title={m.originalName}>{m.originalName}</a>
                <p className="text-[0.6875rem] text-sand-500">{formatBytes(m.sizeBytes)}{m.width ? ` · ${m.width}×${m.height}` : ""}</p>
                <div className="flex justify-end gap-0.5">
                  {m.kind === "IMAGE" ? (
                    <CrudDialog title="Image description" size="md" action={updateMediaAlt} defaults={{ id: m.id, altBn: m.altBn, altEn: m.altEn }} fields={[{ type: "bilingual", name: "alt", label: "Alternative text", hint: "Describe the image for people using screen readers." }]} trigger={<button type="button" className="grid size-9 place-items-center rounded-xs hover:bg-sand-100" aria-label={`Edit description of ${m.originalName}`}><Pencil className="size-4" /></button>} />
                  ) : null}
                  <ConfirmAction action={deleteMedia.bind(null, { id: m.id })} title="Delete this file permanently?" description={`${m.originalName} will be removed from storage. This cannot be undone.`} confirmLabel="Delete file" successMessage="File deleted" trigger={<button type="button" className="grid size-9 place-items-center rounded-xs text-danger-700 hover:bg-danger-50" aria-label={`Delete ${m.originalName}`}><Trash2 className="size-4" /></button>} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyPanel title="No files found" />
      )}
      <AdminPagination basePath="/admin/media" page={page} pageCount={Math.ceil(total / take)} total={total} params={{ q, kind }} />
    </AdminPage>
  );
}
