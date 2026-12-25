import "server-only";
import { requireViewer } from "@/lib/auth/viewer";
import { listDocuments } from "@/lib/documents/data";
import { createClient } from "@/lib/supabase/server";

export type PlanName = "free" | "premium" | "technician";

/**
 * The person's plan. Only the server can write subscriptions, so this is safe to trust. No live row
 * means the free plan. Nothing depends on it yet: limits start only once there is a way to upgrade.
 */
export async function getPlan(): Promise<{ name: PlanName; until: string | null }> {
  const { id } = await requireViewer();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subscriptions").select("plan, current_period_end")
    .eq("user_id", id).in("status", ["active", "past_due"])
    .order("current_period_end", { ascending: false, nullsFirst: true });
  if (error) throw new Error(`Plan could not load: ${error.code}`);
  // Someone can have both. The household's plan is the one this page is about.
  const live = data.find((row) => row.plan === "premium") ?? data[0];
  return live ? { name: live.plan as PlanName, until: live.current_period_end } : { name: "free", until: null };
}

/** What the household has stored, for comparing with the plan's limits. */
export async function getUsage() {
  const { household } = await requireViewer();
  const supabase = await createClient();
  const [assets, documents] = await Promise.all([
    supabase.from("assets").select("id", { count: "exact", head: true }).eq("household_id", household.id),
    listDocuments(),
  ]);
  if (assets.error) throw new Error(`Usage could not load: ${assets.error.code}`);
  return { assets: assets.count ?? 0, documentBytes: documents.reduce((sum, { size_bytes }) => sum + size_bytes, 0) };
}
