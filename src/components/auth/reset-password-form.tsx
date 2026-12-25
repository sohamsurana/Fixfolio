"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import type { Messages } from "@/i18n";
import { authErrorMessage, newPasswordErrorMessage } from "@/lib/auth/errors";
import { checkNewPassword } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/client";
import { useReady } from "@/lib/use-ready";
import { PasswordInput } from "./password-input";

export function ResetPasswordForm({ t }: { t: Messages["auth"] }) {
  const [pending, setPending] = useState(false);
  // Pressed any earlier, the browser would send the form itself and put the password in the address.
  const ready = useReady();
  const [error, setError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    const problem = newPasswordErrorMessage(checkNewPassword(password), t.errors);
    setPasswordError(problem);
    setError(null);
    if (problem) return;

    setPending(true);
    const { auth } = createClient();
    const { error: authError } = await auth.updateUser({ password });
    if (authError) {
      setError(authErrorMessage(authError, t.errors));
      setPending(false);
      return;
    }
    // Whoever knew the old password should not stay logged in elsewhere.
    await auth.signOut({ scope: "others" });
    // A full page load, so nothing rendered before the change is reused.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/dashboard?notice=password-changed");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {error && <Notice tone="error">{error}</Notice>}
      <Field id="password" label={t.newPassword} hint={t.passwordHint} error={passwordError}>
        {(field) => (
          <PasswordInput {...field} name="password" autoComplete="new-password" labels={{ show: t.showPassword, hide: t.hidePassword }} />
        )}
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={!ready || pending}>
        {pending ? t.reset.submitting : t.reset.submit}
      </Button>
    </form>
  );
}
