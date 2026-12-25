"use server";

import { revalidatePath } from "next/cache";
import { findDocument } from "@/lib/assets/storage";
import { isUuid } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { todayInIndia } from "@/lib/dates";
import { readFields } from "@/lib/forms/checks";
import { reminderChange, type ReminderChoice } from "@/lib/service/reminder-change";
import {
  checkService, MAX_PARTS, partFields, serviceFields,
  type PartInput, type PartProblems, type ServiceInput, type ServiceProblems,
} from "@/lib/service/validation";
import { createClient } from "@/lib/supabase/server";

export type ServiceExtras = ReminderChoice & {
  /** A receipt that was just uploaded. */
  receipt?: { path: string; name: string };
};
export type ServiceResult =
  | { ok: true; assetId: string }
  | { ok: false; problems?: ServiceProblems; partProblems?: PartProblems };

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
    .eq("id", id).eq("household_id", household.id)
    // A record that is waiting for a decision is approved or declined, not deleted.
    .neq("approval_status", "pending").select("id");
  if (error || data.length === 0) return { ok: false };
  revalidatePath("/", "layout");
  return { ok: true };
}
