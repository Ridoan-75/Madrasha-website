import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { BrandMark } from "@/components/public/brand";
import { GeometricPattern } from "@/components/public/ornament";
import { getCurrentUser } from "@/server/auth/guard";
import { getSiteSettings } from "@/server/queries/site";
import { LoginForm } from "./login-form";

export const instant = false;
export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const [user, settings] = await Promise.all([getCurrentUser(), getSiteSettings()]);
  if (user) redirect("/admin");
  const name = settings.nameEn || settings.nameBn;
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="on-dark relative hidden overflow-hidden bg-brand-950 text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <GeometricPattern id="login-pattern" className="text-gold-300" opacity={0.22} />
        <div className="relative flex items-center gap-4">
          <BrandMark logo={settings.logo} name={name} className="size-14 bg-white/5" />
          <div>
            <p className="font-display text-xl font-semibold">{settings.nameBn}</p>
            <p className="text-sm text-white/70">{settings.nameEn}</p>
          </div>
        </div>
        <div className="relative max-w-md">
          <p className="eyebrow !text-gold-300">Administration</p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-tight">Madrasa management system</h1>
          <p className="mt-4 text-white/70">Website content, academic records, examinations and results — managed securely by authorised staff.</p>
        </div>
        <p className="relative text-xs text-white/50">Access is restricted to authorised staff. All activity is logged.</p>
      </aside>
      <main className="flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <BrandMark logo={settings.logo} name={name} className="size-12" />
            <div className="min-w-0">
              <p className="truncate font-display font-semibold text-brand-900">{settings.nameBn}</p>
              <p className="truncate text-sm text-sand-600">{settings.nameEn}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-gold-700">
            <Lock className="size-4" aria-hidden />
            <span className="text-xs font-semibold uppercase tracking-widest">Staff sign in</span>
          </div>
          <h2 className="mt-2 font-display text-3xl font-semibold text-brand-950">Welcome back</h2>
          <p className="mt-2 text-sm text-sand-600">Sign in with the account provided by your administrator. There is no public registration.</p>
          <div className="mt-8">
            <LoginForm />
          </div>
        </div>
      </main>
    </div>
  );
}
