"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Notice } from "@/components/ui/notice";
import type { Messages } from "@/i18n";
import { saveProfile } from "@/lib/profile/actions";
import { checkProfile, profileFields, type ProfileField, type ProfileInput, type ProfileProblems } from "@/lib/profile/validation";
import { HomeFields, PersonFields } from "./profile-fields";

export function ProfileForm({ t, common, email, initial }: {
  t: Messages["app"]["profile"];
  common: Messages["app"]["common"];
  email: string;
  initial: ProfileInput;
}) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [problems, setProblems] = useState<ProfileProblems>({});
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  function onChange(field: ProfileField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  }

  function show(found: ProfileProblems) {
    setProblems(found);
    const first = profileFields.find((field) => found[field]);
    if (first) document.getElementById(first)?.focus();
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFailed(false);
    const checked = checkProfile(values);
    if (!checked.ok) return show(checked.problems);
    setSaving(true);
    const result = await saveProfile(values).catch(() => ({ ok: false as const, problems: undefined }));
    setSaving(false);
    if (result.ok) {
      toast.success(t.saved);
      router.refresh();
    } else if (result.problems) show(result.problems);
    else setFailed(true);
  }

  const shared = { t, values, problems, onChange };
  return (
    <Form onSubmit={onSubmit} className="space-y-5">
      {failed && <Notice tone="error">{common.failed}</Notice>}
      <PersonFields {...shared} email={email} />
      <HomeFields {...shared} />
      <Button type="submit" size="lg" disabled={saving} className="w-full sm:w-auto">{saving ? common.saving : common.save}</Button>
    </Form>
  );
}
