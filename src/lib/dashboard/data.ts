import "server-only";
import { COUNTED_RECORDS, listAssets } from "@/lib/assets/data";
import { requireViewer } from "@/lib/auth/viewer";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

const ACTIVITY_TYPES = ["assets", "documents", "warranties", "service_records"];
const ACTIVITY_ROWS = 8;

export async function getDashboard() {
  const { household } = await requireViewer();
  const supabase = await createClient();
  const [assets, records, reminders, activity] = await Promise.all([
    listAssets(),
    fetchAll((from, to) =>
      supabase
        .from("service_records")
        .select("service_date, service_type, total_amount")
        .eq("household_id", household.id)
        .in("approval_status", COUNTED_RECORDS)
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from("maintenance_reminders")
        .select("id, asset_id, title, due_date")
        .eq("household_id", household.id)
        .eq("kind", "maintenance")
        .is("completed_at", null)
        .order("id")
        .range(from, to),
    ),
    supabase
      .from("audit_logs")
      .select("id, action, entity_type, entity_id, metadata, created_at")
      .eq("household_id", household.id)
      .in("entity_type", ACTIVITY_TYPES)
      // Deleting an asset also deletes its papers. One line is enough for that.
      .or("entity_type.eq.assets,action.neq.deleted")
      .order("created_at", { ascending: false })
      .limit(ACTIVITY_ROWS),
  ]);
  if (activity.error) throw new Error(`Activity could not load: ${activity.error.code}`);

  const names = new Map(assets.map((asset) => [asset.id, asset.name]));
  return {
    assets,
    records,
    reminders,
    activity: activity.data.map((row) => {
      const related = row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata) ? row.metadata.asset_id : null;
      const assetId = row.entity_type === "assets" ? row.entity_id : typeof related === "string" ? related : null;
      const assetName = assetId ? names.get(assetId) ?? null : null;
      return { id: row.id, action: row.action, type: row.entity_type, at: row.created_at, assetId: assetName ? assetId : null, assetName };
    }),
  };
}
