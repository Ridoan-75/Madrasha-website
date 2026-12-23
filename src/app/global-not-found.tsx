import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { fontVariables } from "@/lib/fonts";

export const metadata: Metadata = { title: "404 — Page not found", robots: { index: false } };

/** Used for URLs that match no route at all. */
export default function GlobalNotFound() {
  return (
    <html lang="bn" className={fontVariables}>
      <body className="grid min-h-dvh place-items-center bg-sand-50 p-6 text-center">
        <main>
          <p className="font-display text-6xl font-semibold text-brand-900">404</p>
          <h1 className="mt-3 font-display text-2xl text-brand-950">পৃষ্ঠাটি পাওয়া যায়নি · Page not found</h1>
          <Link href="/" className="mt-8 inline-flex h-11 items-center rounded-sm bg-brand-700 px-5 font-medium text-white">
            প্রচ্ছদ · Home
          </Link>
        </main>
      </body>
    </html>
  );
}
