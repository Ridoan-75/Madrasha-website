"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { loginAction, type LoginState } from "@/server/actions/auth-actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="space-y-5">
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      <div className="space-y-1.5">
        <label htmlFor="email" className="text-sm font-medium text-sand-800">Email</label>
        <Input id="email" name="email" type="email" autoComplete="username" required defaultValue={state.email} className="h-11" autoFocus />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="password" className="text-sm font-medium text-sand-800">Password</label>
        <div className="relative">
          <Input id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required className="h-11 pe-11" />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute end-1 top-1 grid size-9 place-items-center rounded-xs text-sand-500 hover:bg-sand-100" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>
      <button type="submit" disabled={pending} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-brand-700 font-semibold text-white hover:bg-brand-800 disabled:opacity-60">
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LogIn className="size-4" aria-hidden />}
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
