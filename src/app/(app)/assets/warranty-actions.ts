"use server";

import { revalidatePath } from "next/cache";
import { isUuid } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { readFields } from "@/lib/forms/checks";
import { readAlerts } from "@/lib/reminders/schedule";
import { createClient } from "@/lib/supabase/server";
import { checkWarranty, warrantyFields, type WarrantyInput, type WarrantyProblems } from "@/lib/warranties/validation";

export type WarrantyResult = { ok: true } | { ok: false; problems?: WarrantyProblems };

export async function saveWarranty(
  assetId: string, id: string | null, rawInput: WarrantyInput, rawAlerts: number[],
): Promise<WarrantyResult> {
  const { household } = await requireViewer();
  if (!isUuid(assetId) || (id !== null && !isUuid(id))) return { ok: false };
  const checked = checkWarranty(readFields(rawInput, warrantyFields));
  if (!checked.ok) return checked;
  const values = { ...checked.warranty, notify_days_before: readAlerts(rawAlerts) };
  const supabase = await createClient();
  const { data, error } = id === null
    ? await supabase.from("warranties").insert({ ...values, household_id: household.id, asset_id: assetId }).select("id")
    : await supabase.from("warranties").update(values).eq("id", id).eq("asset_id", assetId).eq("household_id", household.id).select("id");
  if (error || data.length === 0) {
    console.error("Warranty not saved", error?.code);
    return { ok: false };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteWarranty(id: string): Promise<{ ok: boolean }> {
  const { household } = await requireViewer();
  if (!isUuid(id)) return { ok: false };
  const supabase = await createClient();
  const { data, error } = await supabase.from("warranties").delete().eq("id", id).eq("household_id", household.id).select("id");
  if (error || data.length === 0) return { ok: false };
  revalidatePath("/", "layout");
  return { ok: true };
}
