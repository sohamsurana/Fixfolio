import "server-only";
import { isUuid } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

export const REMINDER_COLUMNS =
  "id, asset_id, title, due_date, repeat_every, repeat_unit, notify_days_before, estimated_cost, completed_at, last_done_on, kind, is_service_interval";

/** Every maintenance reminder in the household, the nearest due date first. */
export async function listReminders() {
  const { household } = await requireViewer();
  const supabase = await createClient();
  return fetchAll((from, to) =>
    supabase
      .from("maintenance_reminders")
      .select(`${REMINDER_COLUMNS}, asset:assets!inner(id, name)`)
      .eq("household_id", household.id)
      .eq("kind", "maintenance")
      .order("due_date")
      .order("id")
      .range(from, to),
  );
}

export async function getReminder(id: string) {
  const { household } = await requireViewer();
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("maintenance_reminders").select(REMINDER_COLUMNS)
    .eq("id", id).eq("household_id", household.id).eq("kind", "maintenance").maybeSingle();
  if (error) throw new Error(`Reminder could not load: ${error.code}`);
  return data;
}

export type Reminder = NonNullable<Awaited<ReturnType<typeof getReminder>>>;
