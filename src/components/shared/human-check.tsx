"use client";

import Script from "next/script";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

/**
 * Cloudflare Turnstile bot check. Renders nothing unless a site key is
 * configured; the widget adds a hidden "cf-turnstile-response" field to the
 * surrounding form, verified on the server.
 */
export function HumanCheck({ locale }: { locale: "bn" | "en" }) {
  if (!SITE_KEY) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" async defer />
      <div className="cf-turnstile min-h-[65px]" data-sitekey={SITE_KEY} data-language={locale === "bn" ? "bn" : "en"} data-theme="light" />
    </>
  );
}
