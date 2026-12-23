import { redirect } from "next/navigation";
import { Panel } from "@/components/admin/page";
import { Alert } from "@/components/ui/alert";
import { getCurrentUser } from "@/server/auth/guard";
import { PasswordForm } from "./password-form";

export const metadata = { title: "Change password" };

export default async function ChangePassword(props: PageProps<"/admin/account/password">) {
  // Deliberately not requirePagePermission(): that would redirect here in a loop when a change is required.
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  const sp = await props.searchParams;
  return (
    <main className="mx-auto max-w-lg px-3 pt-8 sm:px-5">
      <h1 className="mb-4 font-display text-2xl font-semibold text-brand-950">Change password</h1>
      {sp.required || user.mustChangePassword ? <Alert tone="warning" className="mb-4" title="Choose a new password">Your account was given a temporary password. Set your own password to continue.</Alert> : null}
      <Panel>
        <PasswordForm />
      </Panel>
    </main>
  );
}
