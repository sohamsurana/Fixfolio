"use server";

import { revalidatePath } from "next/cache";
import { isUuid } from "@/lib/assets/validation";
import { requireUser } from "@/lib/auth/user";
import { todayInIndia } from "@/lib/dates";
import { readFields, type Problems } from "@/lib/forms/checks";
import { requireTechnician } from "@/lib/provider/data";
import {
  checkService, MAX_PARTS, partFields, serviceFields, type PartInput, type PartProblems, type ServiceInput, type ServiceProblems,
} from "@/lib/service/validation";
import { isDatabaseBehind } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { businessFields, checkBusiness, type BusinessField, type BusinessInput } from "@/lib/technicians/validation";

export type BusinessResult =
  | { ok: true }
  | { ok: false; problems?: Problems<BusinessField>; needsCategory?: boolean; databaseBehind?: boolean };

/** Sets up or changes the technician's own profile. */
export async function saveBusiness(raw: BusinessInput, rawCategories: string[]): Promise<BusinessResult> {
  await requireUser();
  const checked = checkBusiness(readFields(raw, businessFields), Array.isArray(rawCategories) ? rawCategories : []);
  if (!checked.ok) return checked;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_technician_profile", { p_profile: checked.profile, p_category_ids: checked.categories });
  if (error) {
    console.error("Technician profile not saved", error.code);
    return { ok: false, databaseBehind: isDatabaseBehind(error) };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export type SendResult =
  | { ok: true }
  | { ok: false; problems?: ServiceProblems; partProblems?: PartProblems; reason?: "no_access" | "limited" };

/** Sends a new record for approval, or a corrected one. `input.asset_id` holds the id of the access, not of the asset. */
export async function sendRecord(id: string | null, rawInput: ServiceInput, rawParts: PartInput[]): Promise<SendResult> {
  await requireTechnician();
  if (id !== null && !isUuid(id)) return { ok: false };
  const parts = (Array.isArray(rawParts) ? rawParts : []).slice(0, MAX_PARTS).map((part) => readFields(part, partFields));
  const checked = checkService(readFields(rawInput, serviceFields), parts, todayInIndia());
  if (!checked.ok) return checked;
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_service_record", {
    p_permission_id: checked.assetId,
    // The generated types don't know that this may be null for a new record.
    p_id: id as string,
    p_record: checked.record,
    p_parts: checked.parts,
  });
  if (error) {
    console.error("Record not sent", error.code);
    return { ok: false, reason: error.code === "42501" ? "no_access" : error.hint === "rate_limited" ? "limited" : undefined };
  }
  revalidatePath("/provider", "layout");
  return { ok: true };
}

export async function withdrawRecord(id: string): Promise<{ ok: boolean }> {
  await requireTechnician();
  if (!isUuid(id)) return { ok: false };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("withdraw_service_record", { p_id: id });
  if (error || !data) return { ok: false };
  revalidatePath("/provider", "layout");
  return { ok: true };
}
