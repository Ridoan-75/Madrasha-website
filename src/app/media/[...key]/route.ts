import { connection } from "next/server";
import { db } from "@/server/db";
import { localDriver } from "@/server/storage";

/**
 * Serves PUBLIC files stored on local disk (development / single-server
 * deployments). Private files are never reachable here: the key must belong
 * to a public, non-deleted MediaAsset.
 */
export async function GET(request: Request, ctx: RouteContext<"/media/[...key]">) {
  await connection();
  const { key } = await ctx.params;
  const storageKey = key.join("/");
  if (!storageKey.startsWith("public/") || storageKey.includes("..")) return new Response("Not found", { status: 404 });
  const asset = await db.mediaAsset.findUnique({ where: { storageKey } });
  if (!asset || asset.deletedAt || asset.visibility !== "PUBLIC" || asset.provider !== "LOCAL") return new Response("Not found", { status: 404 });
  const body = await localDriver().readPublic(storageKey);
  if (!body) return new Response("Not found", { status: 404 });
  const download = new URL(request.url).searchParams.has("download");
  const safeName = asset.originalName.replace(/[^\w.\- ]+/g, "_");
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": asset.mimeType,
      "Content-Length": String(body.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(asset.originalName)}`,
      // Content types are verified from magic bytes at upload, so a response can
      // never be sniffed as HTML. (A CSP sandbox would break built-in PDF viewers.)
      ...(asset.kind === "IMAGE" ? { "Content-Security-Policy": "default-src 'none'; sandbox" } : {}),
    },
  });
}
