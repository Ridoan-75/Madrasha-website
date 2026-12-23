import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "@/server/auth/password";
import { getCurrentUser, authorize } from "@/server/auth/guard";
import { SESSION_COOKIE } from "@/server/auth/session";
import { db } from "@/server/db";
import { loginAction } from "@/server/actions/auth-actions";
import { cookieJar } from "../support/setup";
import { uid } from "../support/fixtures";

const PASSWORD = "correct-horse-battery-42";

async function form(email: string, password: string) {
  const fd = new FormData();
  fd.set("email", email);
  fd.set("password", password);
  return fd;
}

async function login(email: string, password: string) {
  try {
    return await loginAction({}, await form(email, password));
  } catch (e) {
    return { redirect: String((e as { digest?: string }).digest ?? e) };
  }
}

describe("staff sign-in", () => {
  let email: string;
  beforeAll(async () => {
    const editor = await db.role.findUniqueOrThrow({ where: { key: "EDITOR" } });
    email = `${uid("user")}@example.com`;
    await db.user.create({ data: { email, name: "Editor Test", passwordHash: await hashPassword(PASSWORD), roles: { create: { roleId: editor.id } } } });
  });
  beforeEach(async () => {
    cookieJar.clear();
    await db.rateLimit.deleteMany();
  });

  it("uses the same message for unknown accounts and wrong passwords", async () => {
    const unknown = await login("nobody@example.com", PASSWORD);
    const wrong = await login(email, "wrong-password-1");
    expect(unknown).toEqual({ error: "Incorrect email or password.", email: "nobody@example.com" });
    expect(wrong).toEqual({ error: "Incorrect email or password.", email });
  });

  it("creates an HTTP-only session and redirects on success", async () => {
    await db.user.update({ where: { email }, data: { failedLoginCount: 0, lockedUntil: null } });
    const r = await login(email, PASSWORD);
    expect(r).toMatchObject({ redirect: expect.stringContaining("NEXT_REDIRECT;/admin") });
    const token = cookieJar.get(SESSION_COOKIE);
    expect(token).toBeTruthy();
    const stored = await db.session.findMany({ where: { user: { email } } });
    expect(stored.some((s) => s.id === token)).toBe(false); // only the hash is stored
    const user = await getCurrentUser();
    expect(user?.email).toBe(email);
    expect(user?.permissions).toContain("notices.manage");
    expect(user?.permissions).not.toContain("users.manage");
    await expect(authorize("users.manage")).rejects.toMatchObject({ reason: "forbidden" });
    await expect(authorize("notices.manage")).resolves.toMatchObject({ email });
  });

  it("locks the account after repeated failures", async () => {
    await db.user.update({ where: { email }, data: { failedLoginCount: 0, lockedUntil: null } });
    for (let i = 0; i < 5; i++) await login(email, `wrong-${i}-password`);
    const locked = await login(email, PASSWORD);
    expect(locked).toMatchObject({ error: expect.stringMatching(/temporarily locked/) });
    const audit = await db.auditLog.count({ where: { action: "auth.login.failed", summary: { contains: email } } });
    expect(audit).toBeGreaterThanOrEqual(5);
  });

  it("rejects disabled accounts with the generic message", async () => {
    await db.user.update({ where: { email }, data: { failedLoginCount: 0, lockedUntil: null, status: "DISABLED" } });
    expect(await login(email, PASSWORD)).toMatchObject({ error: "Incorrect email or password." });
    await db.user.update({ where: { email }, data: { status: "ACTIVE" } });
  });

  it("blocks actions until a temporary password is changed", async () => {
    await db.user.update({ where: { email }, data: { failedLoginCount: 0, lockedUntil: null, mustChangePassword: true } });
    await login(email, PASSWORD);
    await expect(authorize("notices.manage")).rejects.toMatchObject({ reason: "password" });
    await db.user.update({ where: { email }, data: { mustChangePassword: false } });
  });

  it("ignores tampered or unknown session tokens", async () => {
    cookieJar.set(SESSION_COOKIE, "forged-token-value");
    expect(await getCurrentUser()).toBeNull();
    await expect(authorize()).rejects.toMatchObject({ reason: "unauthenticated" });
  });
});
