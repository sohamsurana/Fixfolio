import "server-only";
import { isUuid } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { isSupabaseConfigured } from "@/lib/env";
import { isDatabaseBehind } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { isInvitationToken } from "@/lib/technicians/validation";
import type { PassportOptions, PassportReport } from "./report";

/** The links to this asset's history that work right now, newest first. */
export async function listPassports(assetId: string) {
  const { household } = await requireViewer();
  if (!isUuid(assetId)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resale_passports")
    .select("id, created_at, expires_at, include_serial_number, include_purchase_price, include_service_costs, include_documents")
    .eq("asset_id", assetId).eq("household_id", household.id)
    .is("revoked_at", null).gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Passports could not load: ${error.code}`);
  return data;
}

export type Passport = Awaited<ReturnType<typeof listPassports>>[number];
export type PassportPreview = { report: PassportReport; fingerprint: string };

/** Exactly what a buyer would see, straight from the database. */
export async function previewPassport(assetId: string, options: PassportOptions): Promise<PassportPreview | "database_behind" | null> {
  await requireViewer();
  if (!isUuid(assetId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("preview_resale_passport", {
    p_asset_id: assetId, p_serial: options.serial, p_price: options.price, p_costs: options.costs, p_documents: options.documents,
  });
  if (isDatabaseBehind(error)) return "database_behind";
  if (error) {
    console.error("Passport preview failed", error.code);
    return null;
  }
  return data[0] as PassportPreview;
}

/** What someone holding a link sees, or null if the link doesn't work. Needs no login. */
export async function openPassport(token: string) {
  // Links look the same as invitation links. Anything else can be refused without asking the database.
  if (!isSupabaseConfigured || !isInvitationToken(token)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("view_resale_passport", { p_token: token });
  if (isDatabaseBehind(error)) return null;
  if (error) throw new Error(`Passport could not load: ${error.code}`);
  const row = data[0];
  return row ? { ...row, report: row.report as PassportReport } : null;
}
