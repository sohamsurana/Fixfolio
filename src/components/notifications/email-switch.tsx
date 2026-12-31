"use client";

import { useState } from "react";
import { toast } from "sonner";
import { setEmailReminders } from "@/app/(app)/notifications/actions";
import { SwitchRow } from "./switch-row";

export function EmailSwitch({ initial, label, hint, messages }: {
  initial: boolean; label: string; hint: string; messages: { on: string; off: string; failed: string };
}) {
  const [on, setOn] = useState(initial);
  const [saving, setSaving] = useState(false);

  async function change(next: boolean) {
    setOn(next);
    setSaving(true);
    const { ok } = await setEmailReminders(next).catch(() => ({ ok: false }));
    setSaving(false);
    if (ok) return toast.success(next ? messages.on : messages.off);
    setOn(!next);
    toast.error(messages.failed);
  }

  return <SwitchRow id="email-reminders" label={label} hint={hint} checked={on} disabled={saving} onChange={change} />;
}
