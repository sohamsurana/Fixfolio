import "server-only";
import { isUuid } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { SERVICE_COLUMNS } from "@/lib/service/data";
import { isDatabaseBehind } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { accessState } from "./validation";

/** Everyone the household has invited, newest first. Null if the database is behind this version. */
export async function listTechnicians() {
  await requireViewer();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("household_technicians");
  if (isDatabaseBehind(error)) return null;
  if (error) throw new Error(`Technicians could not load: ${error.code}`);
  const now = new Date();
  // The generated types don't know which columns can be empty.
  type Row = Omit<(typeof data)[number], "invite_name" | "accepted_at" | "revoked_at" | "business_name" | "contact_phone" | "contact_email" | "city" | "state">
    & Record<"invite_name" | "accepted_at" | "revoked_at" | "business_name" | "contact_phone" | "contact_email" | "city" | "state", string | null>;
  return (data as Row[]).map((row) => ({ ...row, access: accessState(row, now) }));
}

export type TechnicianAccess = NonNullable<Awaited<ReturnType<typeof listTechnicians>>>[number];

/** Records that technicians have sent and nobody has decided on, oldest first. */
export async function listPendingRecords() {
  const { household } = await requireViewer();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_records")
    .select("id, service_date, service_type, description, provider_name, total_amount, asset:assets!inner(id, name)")
    .eq("household_id", household.id).eq("approval_status", "pending")
    .order("created_at").limit(100);
  if (error) throw new Error(`Waiting records could not load: ${error.code}`);
  return data;
}

/** A record that a technician sent to this household. */
export async function getSentRecord(id: string) {
  const { household } = await requireViewer();
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_records").select(`${SERVICE_COLUMNS}, updated_at, reviewed_at, asset:assets!inner(id, name)`)
    .eq("id", id).eq("household_id", household.id).eq("source", "technician").maybeSingle();
  if (error) throw new Error(`Service record could not load: ${error.code}`);
  return data;
}

export type SentRecord = NonNullable<Awaited<ReturnType<typeof getSentRecord>>>;
