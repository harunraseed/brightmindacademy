"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  changePassword,
  confirmEmailLink,
  requestPasswordReset,
  setNewPassword,
  type FormState,
} from "@/lib/actions/account";
import { PasswordInput, PasswordRules } from "./password-input";

function Alert({ state }: { state: FormState }) {
  if (state.error)
    return (
      <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
        {state.error}
      </p>
    );
  if (state.success)
    return (
      <p role="status" className="flex gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
        {state.success}
      </p>
    );
  return null;
}

function FieldError({ msg }: { msg?: string }) {
  return msg ? (
    <p role="alert" className="text-xs font-medium text-destructive">
      {msg}
    </p>
  ) : null;
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestPasswordReset, {});
  if (state.success) {
    return (
      <div className="space-y-5">
        <Alert state={state} />
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            defaultValue={state.email}
            placeholder="you@example.com"
            className="h-11 pl-9 sm:h-11"
          />
        </div>
      </div>
      <Alert state={state} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        Send reset link
      </Button>
      <p className="text-center text-sm">
        <Link href="/login" className="font-medium text-primary hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ConfirmLinkForm({ tokenHash, code, type, next }: { tokenHash?: string; code?: string; type?: string; next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(confirmEmailLink, {});
  if (!tokenHash && !code) {
    return (
      <div className="space-y-4">
        <Alert state={{ error: "This link is incomplete. Please open the link from your email again." }} />
        <Button asChild variant="outline" className="w-full">
          <Link href="/forgot-password">Ask for a new link</Link>
        </Button>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token_hash" value={tokenHash ?? ""} />
      <input type="hidden" name="code" value={code ?? ""} />
      <input type="hidden" name="type" value={type ?? "recovery"} />
      <input type="hidden" name="next" value={next ?? "/reset-password"} />
      <Alert state={state} />
      {state.error ? (
        <Button asChild variant="outline" className="w-full">
          <Link href="/forgot-password">Ask for a new link</Link>
        </Button>
      ) : (
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Continue
        </Button>
      )}
    </form>
  );
}

export function NewPasswordForm({ submitLabel = "Save new password" }: { submitLabel?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(setNewPassword, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="password">New password</Label>
        <PasswordInput id="password" name="password" autoComplete="new-password" invalid={!!state.fieldErrors?.password} />
        <FieldError msg={state.fieldErrors?.password} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirm">Type it again</Label>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" invalid={!!state.fieldErrors?.confirm} />
        <FieldError msg={state.fieldErrors?.confirm} />
      </div>
      <PasswordRules />
      <Alert state={state} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        {submitLabel}
      </Button>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, {});
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);
  return (
    <form ref={formRef} action={action} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="current">Current password</Label>
        <PasswordInput id="current" name="current" invalid={!!state.fieldErrors?.current} />
        <FieldError msg={state.fieldErrors?.current} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="password">New password</Label>
          <PasswordInput id="password" name="password" autoComplete="new-password" invalid={!!state.fieldErrors?.password} />
          <FieldError msg={state.fieldErrors?.password} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">Type it again</Label>
          <PasswordInput id="confirm" name="confirm" autoComplete="new-password" invalid={!!state.fieldErrors?.confirm} />
          <FieldError msg={state.fieldErrors?.confirm} />
        </div>
      </div>
      <PasswordRules />
      <Alert state={state} />
      <Button type="submit" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        Change password
      </Button>
    </form>
  );
}
