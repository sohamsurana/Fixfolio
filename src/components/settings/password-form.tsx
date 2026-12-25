"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Form } from "@/components/ui/form";
import { Notice } from "@/components/ui/notice";
import type { Messages } from "@/i18n";
import { authErrorMessage, newPasswordErrorMessage } from "@/lib/auth/errors";
import { checkNewPassword } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/client";

export function PasswordForm({ t, auth: a, email }: { t: Messages["app"]["passwordForm"]; auth: Messages["auth"]; email: string }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [problems, setProblems] = useState<{ current?: string | null; password?: string | null }>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const current = String(form.get("current"));
    const password = String(form.get("password"));
    const found = {
      current: current ? null : t.currentRequired,
      password: newPasswordErrorMessage(checkNewPassword(password), a.errors),
    };
    setProblems(found);
    setFailed(null);
    if (found.current || found.password) return;

    setSaving(true);
    const { auth } = createClient();
    // Supabase checks the current password with the change only if the project is set to, so ask here as well.
    const login = await auth.signInWithPassword({ email, password: current });
    const error = login.error ?? (await auth.updateUser({ password, current_password: current })).error;
    if (error) {
      setSaving(false);
      if (error.code === "invalid_credentials") setProblems({ current: t.currentWrong });
      else if (error.code === "same_password" || error.code === "weak_password") setProblems({ password: authErrorMessage(error, a.errors) });
      else setFailed(authErrorMessage(error, a.errors));
      return;
    }
    // Whoever knew the old password should not stay logged in elsewhere.
    await auth.signOut({ scope: "others" });
    toast.success(a.notices["password-changed"]);
    router.push("/settings");
  }

  const labels = { show: a.showPassword, hide: a.hidePassword };
  return (
    <Form onSubmit={onSubmit} className="space-y-5">
      {failed && <Notice tone="error">{failed}</Notice>}
      {/* Lets password managers know whose password is changing. */}
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
      <Field id="current" label={t.current} hint={t.forgot} error={problems.current}>
        {(field) => <PasswordInput {...field} name="current" autoComplete="current-password" labels={labels} />}
      </Field>
      <Field id="password" label={a.newPassword} hint={a.passwordHint} error={problems.password}>
        {(field) => <PasswordInput {...field} name="password" autoComplete="new-password" labels={labels} />}
      </Field>
      <Button type="submit" size="lg" disabled={saving} className="w-full sm:w-auto">{saving ? t.submitting : t.submit}</Button>
    </Form>
  );
}
