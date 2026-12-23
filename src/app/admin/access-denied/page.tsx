import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { requirePagePermission } from "@/server/auth/guard";

export const instant = false;
export const metadata = { title: "Access denied" };

export default async function AccessDenied() {
  await requirePagePermission();
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="max-w-md text-center">
        <ShieldAlert className="mx-auto size-12 text-gold-600" aria-hidden />
        <h1 className="mt-4 font-display text-2xl font-semibold text-brand-950">You don’t have access to this area</h1>
        <p className="mt-2 text-sand-600">Your role does not include the permission required for this page. Ask a Super Admin if you need access.</p>
        <Link href="/admin" className="mt-6 inline-flex h-10 items-center rounded-sm bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800">
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}
