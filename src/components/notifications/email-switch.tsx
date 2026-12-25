"use client";

import { Switch } from "radix-ui";
import { useState } from "react";
import { toast } from "sonner";
import { setEmailReminders } from "@/app/(app)/notifications/actions";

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

  return (
    <div className="flex items-start justify-between gap-5 rounded-xl border bg-card p-5">
      <div className="min-w-0">
        <label htmlFor="email-reminders" className="font-medium">{label}</label>
        <p id="email-reminders-hint" className="mt-0.5 text-sm leading-relaxed text-slate-600 [overflow-wrap:anywhere]">{hint}</p>
      </div>
      <Switch.Root
        id="email-reminders" checked={on} onCheckedChange={change} disabled={saving} aria-describedby="email-reminders-hint"
        className="relative h-7 w-12 shrink-0 rounded-full bg-slate-400 transition-colors duration-150 ease-out after:absolute after:-inset-2 data-[state=checked]:bg-brand"
      >
        <Switch.Thumb className="block size-6 translate-x-0.5 rounded-full bg-white data-[state=checked]:bg-primary-foreground shadow-sm transition-transform duration-150 ease-out data-[state=checked]:translate-x-[1.375rem]" />
      </Switch.Root>
    </div>
  );
}
