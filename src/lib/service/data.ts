import "server-only";
import { isUuid } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

export const SERVICE_COLUMNS = `id, asset_id, service_date, service_type, description, provider_name, provider_phone,
  labour_charges, parts_cost, other_charges, total_amount, next_service_date, notes, source, approval_status,
  service_parts(id, name, quantity, unit_cost), documents(id, file_name)` as const;

/** Every service record in the household, newest first. */
export async function listServiceRecords() {
  const { household } = await requireViewer();
  const supabase = await createClient();
  return fetchAll((from, to) =>
    supabase
      .from("service_records")
      .select(`${SERVICE_COLUMNS}, asset:assets!inner(id, name, brand)`)
      .eq("household_id", household.id)
      .order("service_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
}

export type ServiceRecordWithAsset = Awaited<ReturnType<typeof listServiceRecords>>[number];
export type ServiceRecord = Omit<ServiceRecordWithAsset, "asset">;

/** A record the household wrote itself. A technician's record can't be edited, so it isn't returned. */
export async function getOwnServiceRecord(id: string) {
  const { household } = await requireViewer();
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_records").select(SERVICE_COLUMNS)
    .eq("id", id).eq("household_id", household.id).eq("source", "customer").maybeSingle();
  if (error) throw new Error(`Service record could not load: ${error.code}`);
  return data;
}
