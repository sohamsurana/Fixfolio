"use server";

import { revalidatePath } from "next/cache";
import { requireTechnician } from "@/lib/provider/data";
import { createClient } from "@/lib/supabase/server";
import { isInvitationToken } from "@/lib/technicians/validation";

/** `id` is null when the link has stopped working since the page was opened. */
export async function acceptInvitation(token: string): Promise<{ ok: true; id: string | null } | { ok: false }> {
  await requireTechnician();
  if (!isInvitationToken(token)) return { ok: true, id: null };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invitation", { p_token: token });
  if (error) {
    console.error("Invitation not accepted", error.code);
    return { ok: false };
  }
  revalidatePath("/provider", "layout");
  return { ok: true, id: data };
}
