"use server";

import { z } from "zod";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { audit } from "@/server/audit";
import { invalidate, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { mediaUsageCount } from "@/server/services/media-usage";
import { destroyMedia } from "@/server/storage/media";

export const updateMediaAlt = adminAction({
  permission: "media.manage",
  schema: z.object({ id: z.string().min(1), altBn: z.string().max(300), altEn: z.string().max(300) }),
  handler: async ({ id, altBn, altEn }) => {
    await db.mediaAsset.update({ where: { id }, data: { altBn, altEn } });
    invalidate(TAGS.home, TAGS.news, TAGS.events, TAGS.gallery, TAGS.notices, TAGS.about, TAGS.staff, TAGS.settings);
  },
});

/** Delete a file only when nothing references it — prevents broken pages. */
export const deleteMedia = adminAction({
  permission: "media.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const asset = await db.mediaAsset.findUnique({ where: { id } });
    if (!asset) throw new ActionError("File not found.");
    const used = await mediaUsageCount(id);
    if (used > 0) throw new ActionError(`This file is used in ${used} place(s). Remove it from those records first.`);
    await destroyMedia(asset);
    await audit({ actor: user, action: "media.delete", entityType: "MediaAsset", entityId: id, summary: `Deleted file ${asset.originalName}` });
  },
});
