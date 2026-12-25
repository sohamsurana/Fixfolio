"use server";

import { revalidatePath } from "next/cache";
import { getMessages } from "@/i18n";
import { findDocument } from "@/lib/assets/storage";
import { isUuid } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { todayInIndia } from "@/lib/dates";
import { readFields } from "@/lib/forms/checks";
import { getReminder } from "@/lib/reminders/data";
import { afterDone } from "@/lib/reminders/schedule";
import {
  checkService, MAX_PARTS, partFields, serviceFields,
  type PartInput, type PartProblems, type ServiceInput, type ServiceProblems, type ServiceValues,
} from "@/lib/service/validation";
import { createClient } from "@/lib/supabase/server";

export type ServiceExtras = {
  /** A receipt that was just uploaded. */
  receipt?: { path: string; name: string };
  /** The reminder that this work settles. */
  reminderId?: string;
  /** Set a reminder for the next recommended service date. */
  remindNext?: boolean;
};
export type ServiceResult =
  | { ok: true; assetId: string }
  | { ok: false; problems?: ServiceProblems; partProblems?: PartProblems };

/** What should happen to a reminder now that this work is recorded. Null means nothing. */
async function reminderChange(assetId: string, record: ServiceValues, extras: ServiceExtras) {
  const next = extras.remindNext === true ? record.next_service_date : null;
  if (extras.reminderId) {
    const reminder = await getReminder(extras.reminderId);
    if (!reminder || reminder.asset_id !== assetId) return undefined;
    // The date a technician recommended wins over the usual interval.
    const progress = next
      ? { due_date: next, completed_at: null, last_done_on: record.service_date }
      : afterDone(reminder, record.service_date);
    return { id: reminder.id, ...progress };
  }
  return next ? { title: getMessages().app.service.nextReminderTitle, due_date: next } : null;
}

export async function saveServiceRecord(
  id: string | null, rawInput: ServiceInput, rawParts: PartInput[], rawExtras: ServiceExtras,
): Promise<ServiceResult> {
  const { household } = await requireViewer();
  if (id !== null && !isUuid(id)) return { ok: false };
  const parts = (Array.isArray(rawParts) ? rawParts : []).slice(0, MAX_PARTS).map((part) => readFields(part, partFields));
  const checked = checkService(readFields(rawInput, serviceFields), parts, todayInIndia());
  if (!checked.ok) return checked;

  const extras: ServiceExtras = typeof rawExtras === "object" && rawExtras !== null ? rawExtras : {};
  const supabase = await createClient();
  const [receipt, reminder] = await Promise.all([
    extras.receipt ? findDocument(supabase, household.id, extras.receipt) : null,
    // Reminders are settled once, when the work is first recorded.
    id === null ? reminderChange(checked.assetId, checked.record, extras) : null,
  ]);
  if ((extras.receipt && !receipt) || reminder === undefined) return { ok: false };

  const { error } = await supabase.rpc("save_service_record", {
    // The generated types don't know that this may be null for a new record.
    p_id: id as string,
    p_asset_id: checked.assetId,
    p_record: checked.record,
    p_parts: checked.parts,
    p_receipt: receipt ?? undefined,
    p_reminder: reminder ?? undefined,
  });
  if (error) {
    console.error("Service record not saved", error.code);
    return { ok: false };
  }
  revalidatePath("/", "layout");
  return { ok: true, assetId: checked.assetId };
}

export async function deleteServiceRecord(id: string): Promise<{ ok: boolean }> {
  const { household } = await requireViewer();
  if (!isUuid(id)) return { ok: false };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_records").delete()
    .eq("id", id).eq("household_id", household.id).eq("source", "customer").select("id");
  if (error || data.length === 0) return { ok: false };
  revalidatePath("/", "layout");
  return { ok: true };
}
