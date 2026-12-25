"use server";

import { revalidatePath } from "next/cache";
import { isUuid } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { previewPassport, type PassportPreview } from "@/lib/passports/data";
import { isPassportDays, readPassportOptions, type PassportDays, type PassportOptions } from "@/lib/passports/report";
import { createClient } from "@/lib/supabase/server";

export async function loadPreview(assetId: string, options: PassportOptions): Promise<PassportPreview | null> {
  const preview = await previewPassport(assetId, readPassportOptions(options));
  return preview === "database_behind" ? null : preview;
}

export type PassportResult = { ok: true; path: string } | { ok: false; reason?: "changed" | "limited" };

/**
 * Creates a passport and returns its link. Only a hash is stored, so this is the one time it can be
 * shown. `fingerprint` comes from the preview, so nobody shares a report they haven't looked at.
 */
export async function createPassport(
  assetId: string, options: PassportOptions, days: PassportDays, fingerprint: string, consent: boolean,
): Promise<PassportResult> {
  await requireViewer();
  if (!isUuid(assetId) || !isPassportDays(days) || typeof fingerprint !== "string" || consent !== true) return { ok: false };
  const share = readPassportOptions(options);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_resale_passport", {
    p_asset_id: assetId, p_serial: share.serial, p_price: share.price, p_costs: share.costs, p_documents: share.documents,
    p_days: days, p_fingerprint: fingerprint, p_consent: true,
  });
  if (error) {
    console.error("Passport not created", error.code);
    return { ok: false, reason: error.hint === "rate_limited" ? "limited" : undefined };
  }
  if (!data) return { ok: false, reason: "changed" };
  revalidatePath(`/assets/${assetId}`);
  return { ok: true, path: `/passport/${data}` };
}

/** The link stops working at once, and the shared copy is wiped. */
export async function stopPassport(id: string): Promise<{ ok: boolean }> {
  await requireViewer();
  if (!isUuid(id)) return { ok: false };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("stop_resale_passport", { p_id: id });
  if (error || !data) return { ok: false };
  revalidatePath("/assets", "layout");
  return { ok: true };
}
