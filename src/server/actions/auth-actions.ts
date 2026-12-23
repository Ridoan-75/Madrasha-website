"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/server/db";
import { audit } from "@/server/audit";
import { getCurrentUser } from "@/server/auth/guard";
import { getDummyHash, hashPassword, verifyPassword } from "@/server/auth/password";
import { createSession, deleteAllSessionsForUser, deleteCurrentSession, readSessionToken } from "@/server/auth/session";
import { rateLimitAll, resetRateLimit } from "@/server/security/rate-limit";
import { requestContext } from "@/server/security/request";
import { passwordSchema } from "@/validation/password";

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

export type LoginState = { error?: string; email?: string };

const loginSchema = z.object({
  email: z.email().max(150).transform((v) => v.trim().toLowerCase()),
  password: z.string().min(1).max(200),
});

const GENERIC = "Incorrect email or password.";

/**
 * Staff sign-in. Responses never reveal whether an account exists; failures
 * are throttled per IP and per account, and repeated failures lock the
 * account temporarily. Every attempt is written to the audit log.
 */
export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: "Enter your email and password." };
  const { email, password } = parsed.data;
  const ctx = await requestContext();

  const allowed = await rateLimitAll([
    ["login-ip-15m", ctx.ip, 20, 900],
    ["login-account-15m", email, 10, 900],
  ]);
  if (!allowed) {
    await audit({ action: "auth.login.throttled", entityType: "User", summary: `Sign-in throttled for ${email}` });
    return { error: "Too many sign-in attempts. Please wait 15 minutes and try again.", email };
  }

  const user = await db.user.findUnique({ where: { email } });
  if (!user || user.deletedAt) {
    await verifyPassword(await getDummyHash(), password); // equalise timing
    await audit({ action: "auth.login.failed", entityType: "User", summary: `Failed sign-in for unknown account` });
    return { error: GENERIC, email };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await audit({ actor: user, action: "auth.login.locked", entityType: "User", entityId: user.id, summary: `Sign-in attempt while locked: ${email}` });
    return { error: "This account is temporarily locked after repeated failed attempts. Try again later or contact a Super Admin.", email };
  }
  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid || user.status !== "ACTIVE") {
    const failures = valid ? user.failedLoginCount : user.failedLoginCount + 1;
    await db.user.update({
      where: { id: user.id },
      data: { failedLoginCount: failures, lockedUntil: failures >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null },
    });
    await audit({ actor: user, action: "auth.login.failed", entityType: "User", entityId: user.id, summary: user.status !== "ACTIVE" ? `Sign-in to disabled account ${email}` : `Failed sign-in for ${email}` });
    return { error: GENERIC, email };
  }

  await db.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await resetRateLimit("login-account-15m", email);
  await createSession(user.id, { ipHash: ctx.ipHash, userAgent: ctx.userAgent });
  await audit({ actor: user, action: "auth.login.success", entityType: "User", entityId: user.id, summary: `Signed in: ${email}` });
  redirect(user.mustChangePassword ? "/admin/account/password?required=1" : "/admin");
}

export async function logoutAction() {
  const user = await getCurrentUser();
  await deleteCurrentSession();
  if (user) await audit({ actor: user, action: "auth.logout", entityType: "User", entityId: user.id, summary: `Signed out: ${user.email}` });
  redirect("/admin/login");
}

export type PasswordState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> };

const changeSchema = z
  .object({ current: z.string().min(1).max(200), next: passwordSchema, confirm: z.string() })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Passwords do not match" })
  .refine((v) => v.next !== v.current, { path: ["next"], message: "Choose a password different from the current one" });

export async function changePasswordAction(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  const parsed = changeSchema.safeParse({ current: formData.get("current"), next: formData.get("next"), confirm: formData.get("confirm") });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { fieldErrors };
  }
  const ctx = await requestContext();
  if (!(await rateLimitAll([["password-change", user.id, 10, 3_600]]))) return { error: "Too many attempts. Try again later." };
  const row = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPassword(row.passwordHash, parsed.data.current))) return { fieldErrors: { current: "Current password is incorrect" } };
  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(parsed.data.next), passwordChangedAt: new Date(), mustChangePassword: false },
  });
  // Sign out every other device.
  const token = await readSessionToken();
  await deleteAllSessionsForUser(user.id, token ?? undefined);
  await audit({ actor: user, action: "auth.password.change", entityType: "User", entityId: user.id, summary: `Password changed (${ctx.userAgent.slice(0, 60)})` });
  return { ok: true };
}

export async function signOutOtherSessionsAction() {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  const token = await readSessionToken();
  await deleteAllSessionsForUser(user.id, token ?? undefined);
  await audit({ actor: user, action: "auth.sessions.revoke", entityType: "User", entityId: user.id, summary: "Signed out other sessions" });
}
