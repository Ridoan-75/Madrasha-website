import { connection } from "next/server";
import { isUploadPurpose, UPLOAD_PURPOSES } from "@/lib/upload-purposes";
import { ActionError } from "@/server/action";
import { audit } from "@/server/audit";
import { authorize, AuthorizationError } from "@/server/auth/guard";
import { rateLimit } from "@/server/security/rate-limit";
import { isSameOrigin } from "@/server/security/request";
import { storeFile, toUploadedMedia } from "@/server/storage/media";

/** Authenticated, permission-checked, CSRF-protected file upload. */
export async function POST(request: Request) {
  await connection();
  if (!isSameOrigin(request) || request.headers.get("x-requested-with") !== "madrasa-admin") {
    return Response.json({ error: "Invalid request origin." }, { status: 403 });
  }
  try {
    const form = await request.formData();
    const purpose = String(form.get("purpose") ?? "");
    const file = form.get("file");
    if (!isUploadPurpose(purpose)) return Response.json({ error: "Unknown upload type." }, { status: 400 });
    const def = UPLOAD_PURPOSES[purpose];
    if (def.permissions.length === 0) return Response.json({ error: "Not allowed." }, { status: 403 });
    const user = await authorize([...def.permissions]);
    const limit = await rateLimit("upload-user", user.id, 150, 600);
    if (!limit.allowed) return Response.json({ error: "Too many uploads. Please wait a few minutes." }, { status: 429 });
    if (!(file instanceof File)) return Response.json({ error: "No file received." }, { status: 400 });

    const asset = await storeFile({ buffer: Buffer.from(await file.arrayBuffer()), originalName: file.name, purpose, uploadedById: user.id });
    await audit({ actor: user, action: "media.upload", entityType: "MediaAsset", entityId: asset.id, summary: `Uploaded ${asset.originalName} (${purpose})` });
    return Response.json({ ok: true, media: toUploadedMedia(asset) });
  } catch (error) {
    if (error instanceof AuthorizationError) return Response.json({ error: error.message }, { status: error.reason === "unauthenticated" ? 401 : 403 });
    if (error instanceof ActionError) return Response.json({ error: error.message }, { status: 422 });
    console.error("[upload] failed", error instanceof Error ? error.message : error);
    return Response.json({ error: "Upload failed. Please try again." }, { status: 500 });
  }
}
