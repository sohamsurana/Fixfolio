"use client";

import Link from "next/link";
import { useState } from "react";
import { deleteAccount } from "@/app/(app)/settings/delete-account/actions";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Form } from "@/components/ui/form";
import { Notice } from "@/components/ui/notice";
import type { Messages } from "@/i18n";
import { authErrorMessage } from "@/lib/auth/errors";
import { createClient } from "@/lib/supabase/client";

export function DeleteAccountForm({ t, auth: a, email }: { t: Messages["app"]["deleteAccount"]; auth: Messages["auth"]; email: string }) {
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    setProblem(password ? null : t.passwordRequired);
    setFailed(null);
    if (!password) return;

    setDeleting(true);
    // A fresh login. The database checks how recent it is and refuses without one.
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    if (error) {
      setDeleting(false);
      if (error.code === "invalid_credentials") setProblem(t.passwordWrong);
      else setFailed(authErrorMessage(error, a.errors));
      return;
    }
    const result = await deleteAccount().catch(() => "failed" as const);
    if (result === "deleted") {
      // A full page load, so nothing from the account stays in memory.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      return window.location.assign("/login?notice=account-deleted");
    }
    setDeleting(false);
    setFailed(result === "files_failed" ? t.filesFailed : result === "database_behind" ? t.behind : t.failed);
  }

  return (
    <Form onSubmit={onSubmit} className="space-y-5 rounded-xl border bg-card p-5">
      {failed && <Notice tone="error">{failed}</Notice>}
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
      <Field id="password" label={t.password} error={problem}>
        {(field) => (
          <PasswordInput {...field} name="password" autoComplete="current-password" labels={{ show: a.showPassword, hide: a.hidePassword }} />
        )}
      </Field>
      <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
        <Button asChild variant="outline"><Link href="/settings">{t.cancel}</Link></Button>
        <Button type="submit" variant="destructive" disabled={deleting}>{deleting ? t.submitting : t.submit}</Button>
      </div>
    </Form>
  );
}
