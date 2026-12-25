"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import type { Messages } from "@/i18n";
import { sendContactMessage, type ContactState } from "./actions";

const initial: ContactState = { status: "idle" };

export function ContactForm({ t }: { t: Messages["contact"] }) {
  const [state, action, pending] = useActionState(sendContactMessage, initial);

  if (state.status === "sent") return <Notice tone="success">{state.message}</Notice>;

  return (
    <form action={action} noValidate className="space-y-5">
      {state.message && <Notice tone="error">{state.message}</Notice>}
      <Field id="name" label={t.name} error={state.fieldErrors?.name?.[0]}>
        {(field) => <Input {...field} name="name" autoComplete="name" maxLength={120} defaultValue={state.values?.name} />}
      </Field>
      <Field id="email" label={t.email} error={state.fieldErrors?.email?.[0]}>
        {(field) => <Input {...field} name="email" type="email" autoComplete="email" maxLength={254} defaultValue={state.values?.email} />}
      </Field>
      <Field id="message" label={t.message} hint={t.messageHint} error={state.fieldErrors?.message?.[0]}>
        {(field) => <Textarea {...field} name="message" maxLength={4000} defaultValue={state.values?.message} />}
      </Field>
      <div className="hidden" aria-hidden>
        <label>Company <input name="company" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <Button type="submit" size="lg" disabled={pending}>{pending ? t.submitting : t.submit}</Button>
    </form>
  );
}
