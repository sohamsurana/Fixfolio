"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { HomeFields, PersonFields } from "@/components/app/profile-fields";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Notice } from "@/components/ui/notice";
import { fill, type Messages } from "@/i18n";
import { saveProfile } from "@/lib/profile/actions";
import { checkProfile, type ProfileField, type ProfileInput, type ProfileProblems } from "@/lib/profile/validation";
import { cn } from "@/lib/utils";

const fieldsByStep: ProfileField[][] = [["full_name", "phone"], ["state", "city", "household_name"], []];

export function OnboardingForm({ t, email, initial }: {
  t: Pick<Messages["app"], "onboarding" | "profile" | "common">;
  email: string;
  initial: ProfileInput;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [values, setValues] = useState(initial);
  const [problems, setProblems] = useState<ProfileProblems>({});
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const { steps, points } = t.onboarding;
  const isLast = step === steps.length - 1;

  useEffect(() => {
    // Tells screen readers about the new step, without stealing focus on the first load.
    if (moved.current) heading.current?.focus();
  }, [step]);

  function goTo(next: number) {
    moved.current = true;
    setFailed(false);
    setStep(next);
  }

  function onChange(field: ProfileField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  }

  /** Shows what is wrong and moves to it. Returns false if nothing up to that step is wrong. */
  function showProblems(found: ProfileProblems, upTo: number) {
    const badStep = fieldsByStep.findIndex((fields, index) => index <= upTo && fields.some((field) => found[field]));
    if (badStep === -1) return false;
    // Only this step's problems. Nobody has seen the later fields yet.
    const bad = fieldsByStep[badStep].filter((field) => found[field]);
    setProblems(Object.fromEntries(bad.map((field) => [field, found[field]])));
    if (badStep !== step) goTo(badStep);
    requestAnimationFrame(() => document.getElementById(bad[0])?.focus());
    return true;
  }

  async function finish(destination: string) {
    setSaving(true);
    setFailed(false);
    const result = await saveProfile(values).catch(() => ({ ok: false as const, problems: undefined }));
    if (result.ok) {
      router.replace(destination);
      return;
    }
    setSaving(false);
    if (!result.problems || !showProblems(result.problems, steps.length)) setFailed(true);
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const checked = checkProfile(values);
    if (!checked.ok && showProblems(checked.problems, step)) return;
    if (isLast) void finish("/assets/new");
    else goTo(step + 1);
  }

  return (
    <Form onSubmit={onSubmit}>
      <ol className="flex gap-2" aria-hidden>
        {steps.map((item, index) => (
          <li key={item.name} className="flex-1">
            <span className={cn("block h-1 rounded-full transition-colors duration-200", index <= step ? "bg-brand" : "bg-slate-200")} />
            <span className={cn("mt-2 flex items-center gap-1 text-sm", index === step ? "font-medium" : "text-muted-foreground")}>
              {index < step && <Check className="size-3.5 text-brand" />}{item.name}
            </span>
          </li>
        ))}
      </ol>
      <p className="sr-only" role="status">{fill(t.onboarding.progress, { step: step + 1, total: steps.length })}</p>

      <h1 ref={heading} tabIndex={-1} className="mt-8 text-2xl font-semibold outline-none sm:text-3xl">{steps[step].title}</h1>
      <p className="mt-2 leading-relaxed text-slate-600">{steps[step].body}</p>

      <div className="mt-7 space-y-5">
        {failed && <Notice tone="error">{t.common.failed}</Notice>}
        {step === 0 && <PersonFields t={t.profile} values={values} problems={problems} onChange={onChange} email={email} />}
        {step === 1 && <HomeFields t={t.profile} values={values} problems={problems} onChange={onChange} />}
        {isLast && (
          <dl className="divide-y border-y">
            {points.map((point) => (
              <div key={point.title} className="py-4">
                <dt className="font-medium">{point.title}</dt>
                <dd className="mt-0.5 leading-relaxed text-slate-600">{point.body}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {isLast ? (
        <div className="mt-8 grid gap-2.5">
          <Button type="submit" size="lg" disabled={saving}>{saving ? t.onboarding.finishing : t.onboarding.addFirst}</Button>
          <Button type="button" size="lg" variant="outline" disabled={saving} onClick={() => finish("/dashboard")}>{t.onboarding.goToDashboard}</Button>
          <Button type="button" variant="ghost" disabled={saving} onClick={() => goTo(step - 1)}>{t.common.back}</Button>
        </div>
      ) : (
        <div className="mt-8 flex gap-2.5">
          {step > 0 && <Button type="button" size="lg" variant="outline" onClick={() => goTo(step - 1)}>{t.common.back}</Button>}
          <Button type="submit" size="lg" className="flex-1">{t.onboarding.next}</Button>
        </div>
      )}
    </Form>
  );
}
