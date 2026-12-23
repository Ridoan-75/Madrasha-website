"use server";

import { z } from "zod";
import { adminAction, idSchema } from "@/server/action";
import { audit } from "@/server/audit";
import { db } from "@/server/db";

export const setMessageStatus = adminAction({
  permission: "messages.manage",
  schema: z.object({ id: z.string().min(1), status: z.enum(["NEW", "READ", "REPLIED", "ARCHIVED"]) }),
  handler: async ({ id, status }, { user }) => {
    await db.contactMessage.update({ where: { id }, data: { status, handledById: user.id, handledAt: new Date() } });
  },
});

export const deleteMessage = adminAction({
  permission: "messages.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    await db.contactMessage.delete({ where: { id } });
    await audit({ actor: user, action: "message.delete", entityType: "ContactMessage", entityId: id, summary: "Deleted a contact message" });
  },
});
