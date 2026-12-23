import { connection } from "next/server";
import type { PermissionKey } from "@/lib/permissions";
import { authorize, AuthorizationError, can } from "@/server/auth/guard";
import { db } from "@/server/db";
import { readMedia } from "@/server/storage/media";

/** Streams a PRIVATE file to authorised staff only. */
export async function GET(request: Request, ctx: RouteContext<"/api/admin/files/[id]">) {
  await connection();
  try {
    const user = await authorize();
    const { id } = await ctx.params;
    const asset = await db.mediaAsset.findUnique({
      where: { id },
      include: { _count: { select: { students: true, resultImports: true, resultDocuments: true, admissionPhotos: true, admissionDocuments: true } } },
    });
    if (!asset || asset.deletedAt) return new Response("Not found", { status: 404 });
    const needed: PermissionKey[] = [];
    if (asset._count.students) needed.push("students.view", "students.manage");
    if (asset._count.resultImports || asset._count.resultDocuments) needed.push("results.manage");
    if (asset._count.admissionPhotos || asset._count.admissionDocuments) needed.push("admissions.review");
    const permitted = needed.length ? can(user, needed) : asset.uploadedById === user.id || can(user, "media.manage");
    if (!permitted) return new Response("Forbidden", { status: 403 });
    const body = await readMedia(asset);
    const download = new URL(request.url).searchParams.has("download");
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(asset.originalName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof AuthorizationError) return new Response("Unauthorized", { status: error.reason === "unauthenticated" ? 401 : 403 });
    console.error("[files] failed", error instanceof Error ? error.message : error);
    return new Response("Error", { status: 500 });
  }
}
