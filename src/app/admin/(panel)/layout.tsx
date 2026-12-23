import { BrandMark } from "@/components/public/brand";
import { BottomNav, Topbar } from "@/components/admin/shell/topbar";
import { SidebarNav } from "@/components/admin/shell/sidebar";
import { requireSignedIn } from "@/server/auth/guard";
import { getPendingTasks } from "@/server/services/pending";
import { getSiteSettings } from "@/server/queries/site";

export const instant = false;

/** Authenticated admin shell. Every page inside also enforces its own permission. */
export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireSignedIn();
  const [settings, pending] = await Promise.all([getSiteSettings(), getPendingTasks(user)]);
  const institution = settings.nameEn || settings.nameBn;
  return (
    <div className="min-h-dvh lg:ps-64">
      <aside className="on-dark fixed inset-y-0 start-0 z-40 hidden w-64 flex-col bg-brand-950 text-white lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-4">
          <BrandMark logo={settings.logo} name={institution} className="size-9 ring-2" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{institution}</p>
            <p className="text-[0.6875rem] uppercase tracking-widest text-gold-300/80">Administration</p>
          </div>
        </div>
        <SidebarNav permissions={user.permissions} />
        <div className="border-t border-white/10 px-4 py-3 text-xs text-white/45">Signed in as {user.email}</div>
      </aside>
      <Topbar user={{ name: user.name, email: user.email, roleNames: user.roleNames }} permissions={user.permissions} pending={pending} institution={institution} />
      <div className="pb-24 lg:pb-12">{children}</div>
      <BottomNav permissions={user.permissions} />
    </div>
  );
}
