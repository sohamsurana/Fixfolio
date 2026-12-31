"use server";

import { revalidatePath } from "next/cache";
import { isUuid } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { readFields } from "@/lib/forms/checks";
import { createClient } from "@/lib/supabase/server";

/** Marks one notification as read, or all of them when no id is given. */
export async function markRead(id?: string): Promise<{ ok: boolean }> {
  const viewer = await requireViewer();
  if (id !== undefined && !isUuid(id)) return { ok: false };
  const supabase = await createClient();
  const unread = supabase
    .from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", viewer.id).is("read_at", null);
  const { error } = await (id === undefined ? unread : unread.eq("id", id));
  if (error) return { ok: false };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setEmailReminders(on: boolean): Promise<{ ok: boolean }> {
  const viewer = await requireViewer();
  if (typeof on !== "boolean") return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ email_notifications: on }).eq("id", viewer.id);
  if (error) return { ok: false };
  revalidatePath("/notifications");
  revalidatePath("/settings");
  return { ok: true };
}

/** What a browser gives us so that an alert can reach it. The database checks each part. */
export async function savePushDevice(device: { endpoint: string; p256dh: string; auth: string }): Promise<{ ok: boolean }> {
  await requireViewer();
  const { endpoint, p256dh, auth } = readFields(device, ["endpoint", "p256dh", "auth"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_device", { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth });
  if (error) console.error("Device not saved", error.code);
  return { ok: !error };
}

export async function removePushDevice(endpoint: string): Promise<{ ok: boolean }> {
  await requireViewer();
  if (typeof endpoint !== "string") return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_push_device", { p_endpoint: endpoint });
  return { ok: !error };
}
