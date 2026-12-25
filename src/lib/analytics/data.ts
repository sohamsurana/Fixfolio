import "server-only";
import { COUNTED_RECORDS } from "@/lib/assets/data";
import { requireViewer } from "@/lib/auth/viewer";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

export async function getCosts() {
  const { household } = await requireViewer();
  const supabase = await createClient();
  const [assets, records, reminders] = await Promise.all([
    fetchAll((from, to) =>
      supabase
        .from("assets")
        .select("id, name, purchase_date, purchase_price, category:asset_categories!inner(slug, name)")
        .eq("household_id", household.id)
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from("service_records")
        .select("asset_id, service_date, service_type, labour_charges, parts_cost, other_charges, total_amount")
        .eq("household_id", household.id)
        .in("approval_status", COUNTED_RECORDS)
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from("maintenance_reminders")
        .select("id, asset_id, title, due_date, estimated_cost")
        .eq("household_id", household.id)
        .eq("kind", "maintenance")
        .is("completed_at", null)
        .order("id")
        .range(from, to),
    ),
  ]);
  return { assets, records, reminders };
}
