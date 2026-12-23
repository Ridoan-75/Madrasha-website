"use server";

import { z } from "zod";
import { ALL_PERMISSIONS, isPermissionKey, SUPER_ADMIN_ROLE } from "@/lib/permissions";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { audit } from "@/server/audit";
import { hashPassword } from "@/server/auth/password";
import { deleteAllSessionsForUser } from "@/server/auth/session";
import { db } from "@/server/db";
import { passwordSchema } from "@/validation/password";

const userBase = {
  name: z.string().trim().min(2, "Enter a name").max(100),
  email: z.email().max(150).transform((v) => v.trim().toLowerCase()),
  phone: z.string().trim().max(30).default(""),
  roleIds: z.array(z.string().min(1)).min(1, "Choose at least one role").max(10),
  status: z.enum(["ACTIVE", "DISABLED"]),
};

const createSchema = z.object({ ...userBase, password: passwordSchema, mustChangePassword: z.boolean() });
const updateSchema = z.object({ id: z.string().min(1), ...userBase });

async function superAdminRoleId() {
  const role = await db.role.findUnique({ where: { key: SUPER_ADMIN_ROLE } });
  if (!role) throw new ActionError("System roles are missing. Run the database seed.");
  return role.id;
}

/** Prevent removing or disabling the last active Super Admin. */
async function assertSuperAdminRemains(excludingUserId: string) {
  const roleId = await superAdminRoleId();
  const others = await db.userRole.count({ where: { roleId, userId: { not: excludingUserId }, user: { status: "ACTIVE", deletedAt: null } } });
  if (others === 0) throw new ActionError("At least one active Super Admin must remain.");
}

export const createUser = adminAction({
  permission: "users.manage",
  schema: createSchema,
  handler: async ({ password, roleIds, ...data }, { user }) => {
    if (await db.user.findUnique({ where: { email: data.email } })) throw new ActionError("An account with this email already exists.", { email: "Already in use" });
    const created = await db.user.create({
      data: { ...data, passwordHash: await hashPassword(password), passwordChangedAt: new Date(), createdById: user.id, roles: { create: roleIds.map((roleId) => ({ roleId, assignedById: user.id })) } },
      include: { roles: { include: { role: true } } },
    });
    await audit({ actor: user, action: "user.create", entityType: "User", entityId: created.id, summary: `Created staff account ${created.email} (${created.roles.map((r) => r.role.name).join(", ")})` });
    return { id: created.id };
  },
});

export const updateUser = adminAction({
  permission: "users.manage",
  schema: updateSchema,
  handler: async ({ id, roleIds, ...data }, { user }) => {
    const before = await db.user.findFirst({ where: { id, deletedAt: null }, include: { roles: { include: { role: true } } } });
    if (!before) throw new ActionError("Account not found.");
    const superId = await superAdminRoleId();
    const wasSuper = before.roles.some((r) => r.roleId === superId);
    const willBeSuper = roleIds.includes(superId);
    if ((wasSuper && !willBeSuper) || (wasSuper && data.status === "DISABLED")) await assertSuperAdminRemains(id);
    if (id === user.id && data.status === "DISABLED") throw new ActionError("You cannot disable your own account.");
    if (data.email !== before.email && (await db.user.findUnique({ where: { email: data.email } }))) throw new ActionError("Email already in use.", { email: "Already in use" });
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data });
      await tx.userRole.deleteMany({ where: { userId: id } });
      await tx.userRole.createMany({ data: roleIds.map((roleId) => ({ userId: id, roleId, assignedById: user.id })) });
    });
    if (data.status === "DISABLED") await deleteAllSessionsForUser(id);
    const roles = await db.role.findMany({ where: { id: { in: roleIds } } });
    await audit({ actor: user, action: "user.update", entityType: "User", entityId: id, summary: `Updated account ${data.email}: ${data.status.toLowerCase()}, roles ${roles.map((r) => r.name).join(", ")}` });
  },
});

export const resetUserPassword = adminAction({
  permission: "users.manage",
  schema: z.object({ id: z.string().min(1), password: passwordSchema }),
  handler: async ({ id, password }, { user }) => {
    const u = await db.user.update({ where: { id }, data: { passwordHash: await hashPassword(password), mustChangePassword: true, failedLoginCount: 0, lockedUntil: null, passwordChangedAt: new Date() } });
    await deleteAllSessionsForUser(id);
    await audit({ actor: user, action: "user.password.reset", entityType: "User", entityId: id, summary: `Reset password for ${u.email} (must change at next sign-in)` });
  },
});

export const unlockUser = adminAction({
  permission: "users.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const u = await db.user.update({ where: { id }, data: { failedLoginCount: 0, lockedUntil: null } });
    await audit({ actor: user, action: "user.unlock", entityType: "User", entityId: id, summary: `Unlocked ${u.email}` });
  },
});

export const deleteUser = adminAction({
  permission: "users.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    if (id === user.id) throw new ActionError("You cannot delete your own account.");
    await assertSuperAdminRemains(id);
    const u = await db.user.update({ where: { id }, data: { deletedAt: new Date(), status: "DISABLED", email: `deleted+${id}@invalid.local` } });
    await deleteAllSessionsForUser(id);
    await audit({ actor: user, action: "user.delete", entityType: "User", entityId: id, summary: `Deleted staff account ${u.name}` });
  },
});

export const revokeUserSessions = adminAction({
  permission: "users.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    await deleteAllSessionsForUser(id);
    await audit({ actor: user, action: "user.sessions.revoke", entityType: "User", entityId: id, summary: "Signed the account out of all devices" });
  },
});

const roleSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).default(""),
  permissions: z.array(z.string()).max(ALL_PERMISSIONS.length),
});

export const saveRole = adminAction({
  permission: "roles.manage",
  schema: roleSchema,
  handler: async ({ id, name, description, permissions }, { user }) => {
    const keys = permissions.filter(isPermissionKey);
    const existing = id ? await db.role.findUnique({ where: { id } }) : null;
    if (existing?.key === SUPER_ADMIN_ROLE) throw new ActionError("The Super Admin role always has every permission.");
    const perms = await db.permission.findMany({ where: { key: { in: keys } } });
    const role = await db.$transaction(async (tx) => {
      const r = existing
        ? await tx.role.update({ where: { id: existing.id }, data: { name, description } })
        : await tx.role.create({ data: { key: `CUSTOM_${Date.now().toString(36).toUpperCase()}`, name, description, isSystem: false } });
      await tx.rolePermission.deleteMany({ where: { roleId: r.id } });
      await tx.rolePermission.createMany({ data: perms.map((p) => ({ roleId: r.id, permissionId: p.id })) });
      return r;
    });
    await audit({ actor: user, action: existing ? "role.update" : "role.create", entityType: "Role", entityId: role.id, summary: `Saved role ${role.name} with ${perms.length} permission(s)`, metadata: { permissions: keys } });
    return { id: role.id };
  },
});

export const deleteRole = adminAction({
  permission: "roles.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const r = await db.role.findUnique({ where: { id }, include: { _count: { select: { users: true } } } });
    if (!r) throw new ActionError("Role not found.");
    if (r.isSystem) throw new ActionError("System roles cannot be deleted.");
    if (r._count.users) throw new ActionError("Remove this role from all accounts first.");
    await db.role.delete({ where: { id } });
    await audit({ actor: user, action: "role.delete", entityType: "Role", entityId: id, summary: `Deleted role ${r.name}` });
  },
});
