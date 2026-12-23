import "server-only";
import { headers } from "next/headers";
import { env } from "@/lib/env";
import { hmacHex } from "./crypto";

/**
 * Resolve the client IP from proxy headers.
 * • CLIENT_IP_HEADER names a header the hosting platform sets itself and
 *   overwrites on every request (Netlify: x-nf-client-connection-ip). Use it
 *   only on such platforms, otherwise clients could spoof it.
 * • Otherwise, with TRUSTED_PROXY_COUNT=1 (Vercel, a single nginx) we take the
 *   right-most X-Forwarded-For address added by our own proxy, which a client
 *   cannot spoof by sending its own X-Forwarded-For header.
 */
export function clientIpFrom(h: Headers): string {
  const platformHeader = env().CLIENT_IP_HEADER;
  if (platformHeader) {
    const value = h.get(platformHeader)?.split(",")[0]?.trim();
    if (value) return value;
  }
  const trusted = env().TRUSTED_PROXY_COUNT;
  const forwarded = h.get("x-forwarded-for");
  if (forwarded && trusted > 0) {
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    const index = Math.max(0, parts.length - trusted);
    if (parts[index]) return parts[index];
  }
  return h.get("x-real-ip") ?? "unknown";
}

export async function requestContext() {
  const h = await headers();
  const ip = clientIpFrom(h);
  return {
    ip,
    ipHash: hmacHex(ip, "ip"),
    userAgent: (h.get("user-agent") ?? "").slice(0, 300),
  };
}

/**
 * CSRF defence for Route Handlers that change state. Server Actions already
 * compare Origin and Host; Route Handlers must do it themselves.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
