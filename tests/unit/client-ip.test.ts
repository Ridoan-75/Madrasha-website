import { describe, expect, it, vi } from "vitest";

async function load(env: Record<string, string>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) process.env[k] = v;
  return import("@/server/security/request");
}

describe("client IP resolution", () => {
  it("uses the right-most X-Forwarded-For entry added by the trusted proxy", async () => {
    const { clientIpFrom } = await load({ CLIENT_IP_HEADER: "", TRUSTED_PROXY_COUNT: "1" });
    // A client-supplied fake address in front must be ignored.
    expect(clientIpFrom(new Headers({ "x-forwarded-for": "1.1.1.1, 203.0.113.9" }))).toBe("203.0.113.9");
  });

  it("prefers the platform header when configured (Netlify)", async () => {
    const { clientIpFrom } = await load({ CLIENT_IP_HEADER: "x-nf-client-connection-ip", TRUSTED_PROXY_COUNT: "1" });
    expect(clientIpFrom(new Headers({ "x-nf-client-connection-ip": "198.51.100.4", "x-forwarded-for": "198.51.100.4, 10.0.0.1" }))).toBe("198.51.100.4");
    process.env.CLIENT_IP_HEADER = "";
  });
});
