"use server";

import { revalidatePath } from "next/cache";
import { isUuid } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { readFields, type Problems } from "@/lib/forms/checks";
import { reminderChange, type ReminderChoice } from "@/lib/service/reminder-change";
import { createClient } from "@/lib/supabase/server";
import { getSentRecord } from "@/lib/technicians/data";
import { checkInvite, inviteFields, type InviteField, type InviteInput } from "@/lib/technicians/validation";

export type InviteResult =
  | { ok: true; path: string }
  | { ok: false; problems?: Problems<InviteField>; limited?: boolean };

/** Creates an invitation and returns its link. Only a hash is stored, so this is the one time it can be shown. */
export async function inviteTechnician(raw: InviteInput): Promise<InviteResult> {
  await requireViewer();
  const checked = checkInvite(readFields(raw, inviteFields));
  if (!checked.ok) return checked;
  const { assetId, name, days, history } = checked.invite;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("invite_technician", {
    p_asset_id: assetId, p_name: name, p_access_days: days, p_can_view_history: history,
  });
  if (error) {
    console.error("Invitation not created", error.code);
    return { ok: false, limited: error.hint === "rate_limited" };
  }
  revalidatePath("/technicians");
  return { ok: true, path: `/invite/${data}` };
}

/** Ends access, or cancels an invitation that nobody has accepted yet. */
export async function endAccess(id: string): Promise<{ ok: boolean }> {
  await requireViewer();
  if (!isUuid(id)) return { ok: false };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("end_technician_access", { p_permission_id: id });
  if (error || !data) return { ok: false };
  revalidatePath("/technicians");
  return { ok: true };
}

export type ReviewDecision = { approve: true; choice: ReminderChoice } | { approve: false; note: string };
export type ReviewResult = { ok: true } | { ok: false; changed?: boolean };

/** `version` is the record's updated_at as the customer saw it, so they can't approve something that changed since. */
export async function reviewRecord(id: string, version: string, decision: ReviewDecision): Promise<ReviewResult> {
  await requireViewer();
  if (typeof version !== "string" || typeof decision !== "object" || decision === null) return { ok: false };
  const record = await getSentRecord(id);
  if (!record) return { ok: false };

  const choice = decision.approve === true && typeof decision.choice === "object" && decision.choice !== null ? decision.choice : {};
  const reminder = decision.approve === true ? await reminderChange(record.asset_id, record, choice) : null;
  if (reminder === undefined) return { ok: false };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("review_service_record", {
    p_id: id,
    p_version: version,
    p_approve: decision.approve === true,
    p_note: decision.approve !== true && typeof decision.note === "string" ? decision.note.trim().slice(0, 500) : undefined,
    p_reminder: reminder ?? undefined,
  });
  if (error || data !== "done") {
    if (error) console.error("Service record not reviewed", error.code);
    return { ok: false, changed: data === "changed" };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
