"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { changePasswordAction, type PasswordState } from "@/server/actions/auth-actions";

export function PasswordForm() {
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePasswordAction, {});
  const router = useRouter();
  useEffect(() => {
    if (state.ok) {
      toast.success("Password changed. Other devices have been signed out.");
      router.push("/admin");
    }
  }, [state.ok, router]);
  const field = (name: "current" | "next" | "confirm", label: string, autoComplete: string, hint?: string) => (
    <div className="space-y-1.5">
      <label htmlFor={`pw-${name}`} className="text-sm font-medium text-sand-800">{label}</label>
      <Input id={`pw-${name}`} name={name} type="password" autoComplete={autoComplete} required aria-invalid={Boolean(state.fieldErrors?.[name]) || undefined} aria-describedby={`pw-${name}-msg`} />
      <p id={`pw-${name}-msg`} className={state.fieldErrors?.[name] ? "text-xs font-medium text-danger-700" : "text-xs text-sand-600"}>{state.fieldErrors?.[name] ?? hint}</p>
    </div>
  );
  return (
    <form action={action} className="space-y-4">
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      {field("current", "Current password", "current-password")}
      {field("next", "New password", "new-password", "At least 12 characters. A memorable passphrase works well.")}
      {field("confirm", "Confirm new password", "new-password")}
      <Button type="submit" loading={pending}>Change password</Button>
    </form>
  );
}
