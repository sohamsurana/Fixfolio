"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { fill, type Messages } from "@/i18n";
import { authErrorMessage, emailErrorMessage } from "@/lib/auth/errors";
import { checkEmail } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/client";
import { useReady } from "@/lib/use-ready";

export function ForgotPasswordForm({ t, disabled }: { t: Messages["auth"]; disabled: boolean }) {
  const [pending, setPending] = useState(false);
  const ready = useReady();
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email")).trim();
    const problem = emailErrorMessage(checkEmail(email), t.errors);
    setEmailError(problem);
    setError(null);
    if (problem) return;

    setPending(true);
    const { error: authError } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/confirm?next=/reset-password`,
    });
    setPending(false);
    if (authError) setError(authErrorMessage(authError, t.errors, { sendsEmail: true }));
    else setSentTo(email);
  }

  if (sentTo) return <Notice tone="success"><span className="break-words">{fill(t.forgot.sent, { email: sentTo })}</span></Notice>;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <p className="leading-relaxed text-slate-600">{t.forgot.body}</p>
      {error && <Notice tone="error">{error}</Notice>}
      <Field id="email" label={t.email} error={emailError}>
        {(field) => <Input {...field} name="email" type="email" autoComplete="email" autoCapitalize="none" />}
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={!ready || pending || disabled}>
        {pending ? t.forgot.submitting : t.forgot.submit}
      </Button>
    </form>
  );
}
