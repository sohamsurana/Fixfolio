"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import type { Messages } from "@/i18n";
import { authErrorMessage, emailErrorMessage } from "@/lib/auth/errors";
import { checkEmail } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/client";
import { useReady } from "@/lib/use-ready";
import { PasswordInput } from "./password-input";

export function LoginForm({ t, next, disabled }: { t: Messages["auth"]; next: string; disabled: boolean }) {
  const [pending, setPending] = useState(false);
  // Pressed any earlier, the browser would send the form itself and put the password in the address.
  const ready = useReady();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string | null; password?: string | null }>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));

    const problems = {
      email: emailErrorMessage(checkEmail(email), t.errors),
      password: password ? null : t.errors.passwordRequired,
    };
    setFieldErrors(problems);
    setError(null);
    if (problems.email || problems.password) return;

    setPending(true);
    const { error: authError } = await createClient().auth.signInWithPassword({ email, password });
    if (authError) {
      setError(authErrorMessage(authError, t.errors));
      setPending(false);
      return;
    }
    // A full page load, so nothing rendered before login is reused.
    window.location.assign(next);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {error && <Notice tone="error">{error}</Notice>}
      <Field id="email" label={t.email} error={fieldErrors.email}>
        {(field) => <Input {...field} name="email" type="email" autoComplete="email" autoCapitalize="none" />}
      </Field>
      <Field
        id="password"
        label={t.password}
        error={fieldErrors.password}
        action={
          <Link href="/forgot-password" className="text-sm font-medium text-brand hover:underline">
            {t.login.forgot}
          </Link>
        }
      >
        {(field) => (
          <PasswordInput {...field} name="password" autoComplete="current-password" labels={{ show: t.showPassword, hide: t.hidePassword }} />
        )}
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={!ready || pending || disabled}>
        {pending ? t.login.submitting : t.login.submit}
      </Button>
    </form>
  );
}
