import "server-only";
import { cookies } from "next/headers";
import { db } from "@/server/db";
import { randomToken, sha256Hex } from "@/server/security/crypto";

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours of inactivity
const SESSION_REFRESH_MS = 60 * 60 * 1000; // extend at most once an hour
const SESSION_ABSOLUTE_MS = 7 * 24 * 60 * 60 * 1000; // forced re-login after 7 days

export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-madrasa_session" : "madrasa_session";

export async function createSession(userId: string, meta: { ipHash?: string; userAgent?: string }) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.session.create({
    data: { id: sha256Hex(token), userId, expiresAt, ipHash: meta.ipHash, userAgent: meta.userAgent },
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    priority: "high",
  });
}

export async function readSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
}

/** Validate a token and return the session with its user, sliding the expiry. */
export async function validateSessionToken(token: string) {
  if (!token || token.length > 100) return null;
  const id = sha256Hex(token);
  const session = await db.session.findUnique({
    where: { id },
    include: {
      user: {
        include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
      },
    },
  });
  if (!session) return null;
  const now = Date.now();
  const expired = session.expiresAt.getTime() <= now || now - session.createdAt.getTime() > SESSION_ABSOLUTE_MS;
  const userInvalid = session.user.status !== "ACTIVE" || session.user.deletedAt !== null;
  if (expired || userInvalid) {
    await db.session.delete({ where: { id } }).catch(() => {});
    return null;
  }
  if (now - session.lastSeenAt.getTime() > SESSION_REFRESH_MS) {
    await db.session
      .update({ where: { id }, data: { lastSeenAt: new Date(), expiresAt: new Date(now + SESSION_TTL_MS) } })
      .catch(() => {});
  }
  return session;
}

export async function deleteCurrentSession() {
  const token = await readSessionToken();
  if (token) await db.session.deleteMany({ where: { id: sha256Hex(token) } });
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function deleteAllSessionsForUser(userId: string, exceptToken?: string) {
  await db.session.deleteMany({
    where: { userId, ...(exceptToken ? { NOT: { id: sha256Hex(exceptToken) } } : {}) },
  });
}

export async function purgeExpiredSessions() {
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}
