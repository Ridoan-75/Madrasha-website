import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { ALL_PERMISSIONS, isPermissionKey, SUPER_ADMIN_ROLE, type PermissionKey } from "@/lib/permissions";
import { readSessionToken, validateSessionToken } from "./session";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  roleKeys: string[];
  roleNames: string[];
  permissions: PermissionKey[];
  isSuperAdmin: boolean;
  mustChangePassword: boolean;
};

export class AuthorizationError extends Error {
  constructor(public readonly reason: "unauthenticated" | "forbidden" | "password") {
    super(
      reason === "unauthenticated"
        ? "Your session has expired. Please sign in again."
        : reason === "password"
          ? "Change your temporary password before continuing."
          : "You do not have permission to perform this action.",
    );
  }
}

/** The signed-in staff member for this request (memoised per request). */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const token = await readSessionToken();
  if (!token) return null;
  const session = await validateSessionToken(token);
  if (!session) return null;
  const { user } = session;
  const roleKeys = user.roles.map((r) => r.role.key);
  const isSuperAdmin = roleKeys.includes(SUPER_ADMIN_ROLE);
  const granted = new Set<PermissionKey>();
  if (isSuperAdmin) ALL_PERMISSIONS.forEach((p) => granted.add(p));
  for (const ur of user.roles) {
    for (const rp of ur.role.permissions) {
      if (isPermissionKey(rp.permission.key)) granted.add(rp.permission.key);
    }
  }
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    roleKeys,
    roleNames: user.roles.map((r) => r.role.name),
    permissions: [...granted],
    isSuperAdmin,
    mustChangePassword: user.mustChangePassword,
  };
});

export function can(user: AuthUser | null, permission: PermissionKey | PermissionKey[]): boolean {
  if (!user) return false;
  const required = Array.isArray(permission) ? permission : [permission];
  return required.some((p) => user.permissions.includes(p));
}

/**
 * Guard for admin pages. Redirects to sign-in when there is no valid session
 * and to the access-denied page when the permission is missing.
 * Accepts several permissions: any one of them grants access.
 */
export async function requirePagePermission(permission?: PermissionKey | PermissionKey[]): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  if (user.mustChangePassword) redirect("/admin/account/password?required=1");
  if (permission && !can(user, permission)) redirect("/admin/access-denied");
  return user;
}

/** Signed-in check for the admin shell layout (no password-change redirect, avoiding a loop). */
export async function requireSignedIn(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  return user;
}

/** Guard for Server Actions and Route Handlers. Throws AuthorizationError. */
export async function authorize(permission?: PermissionKey | PermissionKey[]): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthorizationError("unauthenticated");
  if (user.mustChangePassword) throw new AuthorizationError("password");
  if (permission && !can(user, permission)) throw new AuthorizationError("forbidden");
  return user;
}
