import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Content Security Policy.
 * Next.js injects inline bootstrap scripts into statically prerendered pages,
 * so script-src needs 'unsafe-inline' unless every page is rendered
 * dynamically with nonces (which would disable static caching of the public
 * site). The remaining directives are strict: no plugins, no framing of this
 * site, no foreign form targets, and an explicit allow-list of origins.
 */
function csp(extra: { script?: string[]; connect?: string[]; worker?: string[] } = {}) {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", "https://challenges.cloudflare.com", ...(isDev ? ["'unsafe-eval'"] : []), ...(extra.script ?? [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https://res.cloudinary.com"],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", "https://challenges.cloudflare.com", "https://res.cloudinary.com", ...(isDev ? ["ws:"] : []), ...(extra.connect ?? [])],
    "frame-src": ["'self'", "https://challenges.cloudflare.com", "https://www.openstreetmap.org", "https://res.cloudinary.com"],
    "worker-src": ["'self'", "blob:", ...(extra.worker ?? [])],
    "media-src": ["'self'", "https://res.cloudinary.com"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const policy = Object.entries(directives).map(([k, v]) => `${k} ${v.join(" ")}`);
  if (!isDev) policy.push("upgrade-insecure-requests");
  return policy.join("; ");
}

const baseSecurityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  reactStrictMode: true,
  cacheLife: {
    /** Public institutional content. Admin changes invalidate tags immediately;
     *  the revalidate window also picks up scheduled publications. */
    content: { stale: 60, revalidate: 300, expire: 86_400 },
  },
  experimental: {
    globalNotFound: true,
    // Every public page reads the [lang] root param and both locales are
    // prerendered, so the implicit per-page App Shell insight is noise here.
    // Segments can still opt in with `export const instant = true`.
    instantInsights: { validationLevel: "manual-warning" },
    serverActions: {
      // Vercel caps request bodies at 4.5 MB; public admission uploads stay below it.
      bodySizeLimit: "4.5mb",
    },
  },
  images: {
    // Only this institution's own Cloudinary account, so the optimiser cannot be used for other people's images.
    remotePatterns: process.env.CLOUDINARY_CLOUD_NAME
      ? [{ protocol: "https", hostname: "res.cloudinary.com", pathname: `/${process.env.CLOUDINARY_CLOUD_NAME}/**` }]
      : [],
    localPatterns: [{ pathname: "/media/**" }, { pathname: "/images/**" }],
    formats: ["image/avif", "image/webp"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [...baseSecurityHeaders, { key: "Content-Security-Policy", value: csp() }],
      },
      {
        // The admin OCR pipeline (tesseract.js) loads its worker, WASM core and
        // language data from jsDelivr. Allowed on admin routes only.
        source: "/admin/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp({ script: ["https://cdn.jsdelivr.net", "'wasm-unsafe-eval'"], connect: ["https://cdn.jsdelivr.net", "https://tessdata.projectnaptha.com"], worker: ["https://cdn.jsdelivr.net"] }) },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
};

export default nextConfig;
