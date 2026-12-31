import "server-only";
import { requireViewer } from "@/lib/auth/viewer";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { getTechnician, listSentRecords } from "@/lib/provider/data";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Whole tables, so that a column added later is in the download without anyone remembering it. */
const HOUSEHOLD_TABLES = {
  assets: "*, category:asset_categories(name)",
  warranties: "*",
  service_records: "*, parts:service_parts(*)",
  maintenance_reminders: "*",
  documents: "*",
  access_permissions: "*",
  // The link's hash and the stored copy stay on the server.
  resale_passports:
    "id, asset_id, created_at, consented_at, expires_at, revoked_at, include_serial_number, include_purchase_price, include_service_costs, include_documents",
  audit_logs: "*",
} as const;

const readHousehold = (supabase: Supabase, table: keyof typeof HOUSEHOLD_TABLES, householdId: string) =>
  fetchAll<Record<string, unknown>>((from, to) =>
    supabase
      .from(table as "assets").select(HOUSEHOLD_TABLES[table] as "*").eq("household_id", householdId)
      .order("created_at").order("id").range(from, to));

/** Everything saved about the signed-in person and their household. Any failure stops it, so it is never quietly incomplete. */
export async function collectMyData() {
  const viewer = await requireViewer();
  const supabase = await createClient();
  const own = (table: "notifications" | "push_devices" | "subscriptions" | "payments") =>
    fetchAll<Record<string, unknown>>((from, to) =>
      supabase.from(table as "notifications").select((table === "push_devices" ? "id, created_at" : "*") as "*").eq("user_id", viewer.id).order("created_at").order("id").range(from, to));

  const tables = Object.keys(HOUSEHOLD_TABLES) as (keyof typeof HOUSEHOLD_TABLES)[];
  const [profile, household, technician, notifications, devices, subscriptions, payments, ...rows] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", viewer.id).single(),
    supabase.from("households").select("*").eq("id", viewer.household.id).single(),
    getTechnician(),
    own("notifications"), own("push_devices"), own("subscriptions"), own("payments"),
    ...tables.map((table) => readHousehold(supabase, table, viewer.household.id)),
  ]);
  const error = profile.error ?? household.error;
  if (error) throw new Error(`Account could not be exported: ${error.code}`);

  return {
    format: "fixfolio-export",
    version: 1,
    exported_at: new Date().toISOString(),
    account: { id: viewer.id, email: viewer.email },
    profile: profile.data,
    household: household.data,
    ...Object.fromEntries(tables.map((table, index) => [table, rows[index]])),
    notifications,
    // Without the address and keys, which would let anyone who has the file send to the device.
    alert_devices: devices,
    subscriptions,
    payments,
    technician: technician && { profile: technician, sent_records: await listSentRecords() },
  };
}
