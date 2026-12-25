"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { completeReminder, restoreReminder } from "@/app/(app)/reminders/actions";
import { fill, type Messages } from "@/i18n";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/** One tap, with a way back, instead of asking first. */
export function MarkDone({ id, label, t }: { id: string; label: string; t: Messages["app"]["reminders"] }) {
  const [working, setWorking] = useState(false);

  async function done() {
    setWorking(true);
    const result = await completeReminder(id).catch(() => ({ ok: false as const }));
    setWorking(false);
    if (!result.ok) return toast.error(t.failed);
    toast.success(result.after.completed_at ? t.doneOnce : fill(t.done, { date: formatDate(result.after.due_date) }), {
      duration: 8000,
      action: {
        label: t.undo,
        onClick: async () => {
          const { ok } = await restoreReminder(id, result.before).catch(() => ({ ok: false }));
          if (ok) toast.success(t.undone);
          else toast.error(t.failed);
        },
      },
    });
  }

  return (
    <button type="button" onClick={done} disabled={working} aria-label={label} title={t.markDone} className="group/done grid size-11 shrink-0 select-none place-items-center rounded-lg">
      <span className={cn(
        "grid size-6 place-items-center rounded-full border-2 border-slate-400 text-transparent transition-[background-color,border-color,color,transform] duration-150 ease-out",
        "group-active/done:scale-90 [@media(hover:hover)]:group-hover/done:border-success [@media(hover:hover)]:group-hover/done:text-success",
        working && "border-success bg-success text-white!",
      )}>
        <Check className="size-3.5" strokeWidth={3} aria-hidden />
      </span>
    </button>
  );
}
