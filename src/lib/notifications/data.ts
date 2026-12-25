import "server-only";
import { cache } from "react";
import { requireViewer } from "@/lib/auth/viewer";
import { createClient } from "@/lib/supabase/server";

const SHOWN = 100;

export const countUnread = cache(async () => {
  const { id } = await requireViewer();
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("notifications").select("id", { count: "exact", head: true }).eq("user_id", id).is("read_at", null);
  // The count is an extra on every page, so a failure must not take the page down with it.
  if (error) console.error("Notifications could not be counted", error.code);
  return count ?? 0;
});

export async function getNotifications() {
  const { id } = await requireViewer();
  const supabase = await createClient();
  const [list, profile, ready] = await Promise.all([
    supabase
      .from("notifications").select("id, kind, title, link, details, read_at, created_at")
      .eq("user_id", id).order("created_at", { ascending: false }).order("id").limit(SHOWN),
    supabase.from("profiles").select("email_notifications").eq("id", id).single(),
    supabase.rpc("email_reminders_ready"),
  ]);
  const error = list.error ?? profile.error ?? ready.error;
  if (error) throw new Error(`Notifications could not load: ${error.code}`);
  return { notifications: list.data!, wantsEmail: profile.data!.email_notifications, emailReady: ready.data === true };
}

export type NotificationRow = Awaited<ReturnType<typeof getNotifications>>["notifications"][number];
