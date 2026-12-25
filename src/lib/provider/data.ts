import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isUuid } from "@/lib/assets/validation";
import { getCurrentUser, requireUser } from "@/lib/auth/user";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

/** The signed-in person's technician profile, or null if they don't have one. */
export const getTechnician = cache(async () => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("technicians")
    .select("id, business_name, contact_phone, contact_email, about, city, state, service_areas, technician_services(category_id)")
    .eq("user_id", user.id).maybeSingle();
  if (error) throw new Error(`Technician profile could not load: ${error.code}`);
  return data;
});

export type Technician = NonNullable<Awaited<ReturnType<typeof getTechnician>>>;

/** Call at the top of every page and action for technicians. New ones set up their business first. */
export async function requireTechnician() {
  await requireUser();
  const technician = await getTechnician();
  if (!technician) redirect("/provider/profile");
  return technician;
}

/** The assets that customers let this technician see right now. The database decides which. */
export const listCustomerAssets = cache(async () => {
  await requireTechnician();
  const supabase = await createClient();
  const rows = await fetchAll((from, to) => supabase.rpc("technician_assets").range(from, to));
  type Row = Omit<(typeof rows)[number], "model_number" | "serial_number"> & Record<"model_number" | "serial_number", string | null>;
  return rows as Row[];
});

export type CustomerAsset = Awaited<ReturnType<typeof listCustomerAssets>>[number];

export async function getCustomerAsset(permissionId: string) {
  if (!isUuid(permissionId)) return null;
  return (await listCustomerAssets()).find((asset) => asset.permission_id === permissionId) ?? null;
}

export async function getAssetHistory(permissionId: string) {
  await requireTechnician();
  const supabase = await createClient();
  const rows = await fetchAll((from, to) => supabase.rpc("technician_asset_history", { p_permission_id: permissionId }).range(from, to));
  return rows as (Omit<(typeof rows)[number], "description"> & { description: string | null })[];
}

export type SentPart = { name: string; quantity: number; unit_cost: number | null };

/** Everything this technician has sent. `permission_id` is null once they no longer have access. */
export const listSentRecords = cache(async () => {
  await requireTechnician();
  const supabase = await createClient();
  const rows = await fetchAll((from, to) => supabase.rpc("technician_records").range(from, to));
  type Empty = "permission_id" | "customer_name" | "asset_name" | "description" | "notes" | "next_service_date" | "review_note" | "reviewed_at";
  return rows as (Omit<(typeof rows)[number], Empty | "parts"> & Record<Empty, string | null> & { parts: SentPart[] })[];
});

export type ProviderRecord = Awaited<ReturnType<typeof listSentRecords>>[number];
