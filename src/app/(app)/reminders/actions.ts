"use server";

import { revalidatePath } from "next/cache";
import { isUuid } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { isPlainDate, todayInIndia } from "@/lib/dates";
import { readFields } from "@/lib/forms/checks";
import { getReminder } from "@/lib/reminders/data";
import { afterDone, readAlerts, type Progress } from "@/lib/reminders/schedule";
import { checkReminder, reminderFields, type ReminderInput, type ReminderProblems } from "@/lib/reminders/validation";
import { createClient } from "@/lib/supabase/server";

export type ReminderResult = { ok: true } | { ok: false; problems?: ReminderProblems };

export async function saveReminder(id: string | null, rawInput: ReminderInput, rawAlerts: number[]): Promise<ReminderResult> {
  const { household } = await requireViewer();
  if (id !== null && !isUuid(id)) return { ok: false };
  const checked = checkReminder(readFields(rawInput, reminderFields));
  if (!checked.ok) return checked;
  const values = { ...checked.reminder, notify_days_before: readAlerts(rawAlerts) };
  const supabase = await createClient();
  const { data, error } = id === null
    ? await supabase.from("maintenance_reminders").insert({ ...values, household_id: household.id, asset_id: checked.assetId }).select("id")
    // Giving a finished reminder a new date opens it again.
    : await supabase.from("maintenance_reminders").update({ ...values, completed_at: null }).eq("id", id).eq("household_id", household.id).select("id");
  if (error || data.length === 0) {
    console.error("Reminder not saved", error?.code);
    return { ok: false };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

async function setProgress(id: string, progress: Progress) {
  const { household } = await requireViewer();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("maintenance_reminders").update(progress).eq("id", id).eq("household_id", household.id).select("id");
  if (error || data.length === 0) return false;
  revalidatePath("/", "layout");
  return true;
}

export type DoneResult = { ok: false } | { ok: true; before: Progress; after: Progress };

export async function completeReminder(id: string): Promise<DoneResult> {
  const reminder = await getReminder(id);
  // A second tap must not push the date on twice.
  if (!reminder || reminder.completed_at) return { ok: false };
  const after = afterDone(reminder, todayInIndia());
  const { due_date, completed_at, last_done_on } = reminder;
  return (await setProgress(id, after)) ? { ok: true, before: { due_date, completed_at, last_done_on }, after } : { ok: false };
}

/** Undoes completeReminder. */
export async function restoreReminder(id: string, before: Progress): Promise<{ ok: boolean }> {
  const valid = isUuid(id) && typeof before === "object" && before !== null
    && typeof before.due_date === "string" && isPlainDate(before.due_date)
    && (before.last_done_on === null || (typeof before.last_done_on === "string" && isPlainDate(before.last_done_on)));
  if (!valid) return { ok: false };
  return { ok: await setProgress(id, { due_date: before.due_date, completed_at: null, last_done_on: before.last_done_on }) };
}

export async function deleteReminder(id: string): Promise<{ ok: boolean }> {
  const { household } = await requireViewer();
  if (!isUuid(id)) return { ok: false };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("maintenance_reminders").delete().eq("id", id).eq("household_id", household.id).select("id");
  if (error || data.length === 0) return { ok: false };
  revalidatePath("/", "layout");
  return { ok: true };
}
