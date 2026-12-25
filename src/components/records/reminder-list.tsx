import { Pencil } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fill, plural, type Messages } from "@/i18n";
import { daysBetween } from "@/lib/dates";
import { formatDate, formatINR } from "@/lib/format";
import type { Reminder } from "@/lib/reminders/data";
import { reminderState } from "@/lib/reminders/schedule";
import { DeleteRecord } from "./delete-record";
import { MarkDone } from "./mark-done";

type T = Pick<Messages["app"], "reminders" | "records" | "common" | "units">;
type Row = Reminder & { asset?: { id: string; name: string } };

export function ReminderList({ reminders, today, t }: { reminders: Row[]; today: string; t: T }) {
  const r = t.reminders;
  return (
    <ul className="divide-y border-y">
      {reminders.map((reminder) => {
        const state = reminderState(reminder, today);
        const days = daysBetween(today, reminder.due_date);
        const unit = reminder.repeat_unit as keyof typeof r.every | null;
        const facts = [
          state === "done" ? fill(r.doneOn, { date: formatDate(reminder.last_done_on ?? reminder.completed_at!) }) : fill(r.due, { date: formatDate(reminder.due_date) }),
          unit && reminder.repeat_every && plural(r.every[unit], reminder.repeat_every),
          state !== "done" && reminder.last_done_on && fill(r.lastDone, { date: formatDate(reminder.last_done_on) }),
          reminder.estimated_cost !== null && fill(r.costAbout, { amount: formatINR(reminder.estimated_cost) }),
        ].filter(Boolean);
        return (
          <li key={reminder.id} className="flex items-start gap-3 py-3.5">
            {state === "done"
              ? <span className="size-11 shrink-0" />
              : <MarkDone id={reminder.id} label={fill(r.markDoneLabel, { title: reminder.title })} t={r} />}
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="font-medium [overflow-wrap:anywhere]">{reminder.title}</span>
                {state === "overdue" && <Badge tone="danger">{fill(r.overdue, { days: plural(t.units.day, -days) })}</Badge>}
                {state === "soon" && <Badge tone="warning">{days === 0 ? r.today : fill(r.inDays, { days: plural(t.units.day, days) })}</Badge>}
              </p>
              {reminder.asset && <Link href={`/assets/${reminder.asset.id}?tab=maintenance`} className="block w-fit max-w-full text-sm text-slate-600 [overflow-wrap:anywhere] hover:underline">{reminder.asset.name}</Link>}
              <p className="text-sm tabular-nums text-muted-foreground">{facts.join(" · ")}</p>
            </div>
            <div className="flex shrink-0">
              <Button asChild variant="ghost" size="icon">
                <Link href={`/reminders/${reminder.id}/edit${reminder.asset ? "" : "?from=asset"}`} aria-label={fill(r.editLabel, { title: reminder.title })}><Pencil aria-hidden /></Link>
              </Button>
              <DeleteRecord
                kind="reminder" id={reminder.id} label={fill(r.deleteLabel, { title: reminder.title })} done={r.deleted}
                labels={{ title: r.deleteTitle, body: fill(r.deleteBody, { title: reminder.title }), confirm: r.deleteConfirm, working: t.records.deleting, cancel: t.common.cancel, failed: t.records.deleteFailed }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
