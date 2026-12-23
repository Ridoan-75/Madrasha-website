import "server-only";
import { db } from "@/server/db";
import { hmacHex } from "./crypto";

export type RateLimitResult = { allowed: boolean; remaining: number; resetAt: Date };

/**
 * Fixed-window rate limiter backed by PostgreSQL so limits hold across all
 * serverless instances. A single atomic upsert per check.
 */
export async function rateLimit(bucket: string, identifier: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const key = `${bucket}:${hmacHex(identifier, "rate-limit")}`;
  const rows = await db.$queryRaw<{ count: number; resetAt: Date }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt")
    VALUES (${key}, 1, now() + make_interval(secs => ${windowSeconds}))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" <= now() THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" <= now() THEN now() + make_interval(secs => ${windowSeconds}) ELSE "RateLimit"."resetAt" END
    RETURNING "count", "resetAt"
  `;
  const row = rows[0];
  return { allowed: row.count <= limit, remaining: Math.max(0, limit - row.count), resetAt: row.resetAt };
}

/** Check several limits; all must pass. Every limit is incremented. */
export async function rateLimitAll(checks: Array<[bucket: string, identifier: string, limit: number, windowSeconds: number]>): Promise<boolean> {
  const results = await Promise.all(checks.map((c) => rateLimit(...c)));
  return results.every((r) => r.allowed);
}

export async function resetRateLimit(bucket: string, identifier: string) {
  const key = `${bucket}:${hmacHex(identifier, "rate-limit")}`;
  await db.rateLimit.deleteMany({ where: { key } });
}

export async function purgeExpiredRateLimits() {
  await db.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } });
}
