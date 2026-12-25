import "server-only";
import { getMessages } from "@/i18n";
import { getReminder } from "@/lib/reminders/data";
import { afterDone } from "@/lib/reminders/schedule";

export type ReminderChoice = {
  /** The reminder that this work settles. */
  reminderId?: string;
  /** Set a reminder for the next recommended service date. */
  remindNext?: boolean;
};

/** What should happen to a reminder now that this work is recorded. Null means nothing, undefined that it can't be done. */
export async function reminderChange(assetId: string, record: { service_date: string; next_service_date: string | null }, choice: ReminderChoice) {
  const next = choice.remindNext === true ? record.next_service_date : null;
  if (choice.reminderId) {
    const reminder = await getReminder(choice.reminderId);
    if (!reminder || reminder.asset_id !== assetId) return undefined;
    // The date a technician recommended wins over the usual interval.
    const progress = next
      ? { due_date: next, completed_at: null, last_done_on: record.service_date }
      : afterDone(reminder, record.service_date);
    return { id: reminder.id, ...progress };
  }
  return next ? { title: getMessages().app.service.nextReminderTitle, due_date: next } : null;
}
