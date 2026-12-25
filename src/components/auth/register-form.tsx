"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { fill, type Messages } from "@/i18n";
import { authErrorMessage, emailErrorMessage, newPasswordErrorMessage } from "@/lib/auth/errors";
import { checkEmail, checkFullName, checkNewPassword } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/client";
import { useReady } from "@/lib/use-ready";
import { PasswordInput } from "./password-input";

const RESEND_WAIT_SECONDS = 60;

const confirmUrl = (next: string) => `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}`;

type Problems = { name?: string | null; email?: string | null; password?: string | null; consent?: string | null };

export function RegisterForm({
  t,
  legal,
  next,
  disabled,
}: {
  t: Messages["auth"];
  legal: { terms: string; privacy: string };
  /** Where to go once the account is confirmed. */
  next: string;
  disabled: boolean;
}) {
  const [pending, setPending] = useState(false);
  // Pressed any earlier, the browser would send the form itself and put the password in the address.
  const ready = useReady();
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<Problems>({});
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));

    const nameError = checkFullName(name);
    const found: Problems = {
      name: nameError && (nameError === "required" ? t.errors.nameRequired : t.errors.nameTooLong),
      email: emailErrorMessage(checkEmail(email), t.errors),
      password: newPasswordErrorMessage(checkNewPassword(password), t.errors),
      consent: form.get("consent") ? null : t.register.consentRequired,
    };
    setProblems(found);
    setError(null);
    if (Object.values(found).some(Boolean)) return;

    setPending(true);
    const { data, error: authError } = await createClient().auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: confirmUrl(next),
        data: { full_name: name, terms_accepted_at: new Date().toISOString() },
      },
    });
    if (authError) {
      setError(authErrorMessage(authError, t.errors, { sendsEmail: true }));
      setPending(false);
      return;
    }
    // Supabase returns a session straight away only if email confirmation is switched off.
    if (data.session) {
      window.location.assign(next);
      return;
    }
    // Shown for addresses that already have an account too, so this page
    // can't be used to find out who is registered.
    setSentTo(email);
    setPending(false);
  }

  if (sentTo) return <CheckEmail t={t} email={sentTo} next={next} onBack={() => setSentTo(null)} />;

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">{t.register.title}</h1>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {error && <Notice tone="error">{error}</Notice>}
        <Field id="name" label={t.fullName} error={problems.name}>
          {(field) => <Input {...field} name="name" autoComplete="name" />}
        </Field>
        <Field id="email" label={t.email} error={problems.email}>
          {(field) => <Input {...field} name="email" type="email" autoComplete="email" autoCapitalize="none" />}
        </Field>
        <Field id="password" label={t.password} hint={t.passwordHint} error={problems.password}>
          {(field) => (
            <PasswordInput {...field} name="password" autoComplete="new-password" labels={{ show: t.showPassword, hide: t.hidePassword }} />
          )}
        </Field>
        <div>
          <div className="flex gap-3">
            <input
              id="consent"
              name="consent"
              type="checkbox"
              aria-invalid={problems.consent ? true : undefined}
              aria-describedby={problems.consent ? "consent-message" : undefined}
              className="mt-0.5 size-5 shrink-0 accent-primary"
            />
            <label htmlFor="consent" className="text-sm leading-relaxed">
              {t.register.consentBefore}{" "}
              <Link href="/terms" target="_blank" className="font-medium text-brand underline underline-offset-2">{legal.terms}</Link>{" "}
              {t.register.consentBetween}{" "}
              <Link href="/privacy" target="_blank" className="font-medium text-brand underline underline-offset-2">{legal.privacy}</Link>
              {t.register.consentAfter}
            </label>
          </div>
          {problems.consent && <p id="consent-message" className="mt-1.5 text-sm text-destructive-foreground">{problems.consent}</p>}
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={!ready || pending || disabled}>
          {pending ? t.register.submitting : t.register.submit}
        </Button>
      </form>
    </>
  );
}

function CheckEmail({ t, email, next, onBack }: { t: Messages["auth"]; email: string; next: string; onBack: () => void }) {
  const [wait, setWait] = useState(RESEND_WAIT_SECONDS);
  const [result, setResult] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function resend() {
    setWait(RESEND_WAIT_SECONDS);
    setResult(null);
    const { error } = await createClient().auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: confirmUrl(next) },
    });
    setResult(error ? { tone: "error", text: authErrorMessage(error, t.errors, { sendsEmail: true }) } : { tone: "success", text: t.register.resent });
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t.register.checkTitle}</h1>
      <p className="break-words leading-relaxed text-slate-700">{fill(t.register.checkBody, { email })}</p>
      <p className="text-sm leading-relaxed text-muted-foreground">{t.register.checkHelp}</p>
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
      <div className="flex flex-col gap-2 pt-2">
        <Button variant="outline" onClick={resend} disabled={wait > 0} className="tabular-nums">
          {wait > 0 ? fill(t.register.resendIn, { seconds: wait }) : t.register.resend}
        </Button>
        <Button variant="ghost" onClick={onBack}>{t.register.useAnother}</Button>
      </div>
    </div>
  );
}
