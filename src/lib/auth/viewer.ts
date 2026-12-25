import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { requireUser } from "@/lib/auth/user";
import { createClient } from "@/lib/supabase/server";

/** The signed-in person with their profile and household. Sends visitors to log in. */
export const getViewer = cache(async () => {
  const user = await requireUser();
  const supabase = await createClient();
  const [profile, household] = await Promise.all([
    supabase.from("profiles").select("full_name, phone, city, state, onboarded_at").eq("id", user.id).single(),
    supabase.from("households").select("id, name").eq("owner_id", user.id).order("created_at").limit(1).single(),
  ]);
  const error = profile.error ?? household.error;
  if (error) throw new Error(`Account could not load: ${error.code}`);
  return { ...user, profile: profile.data!, household: household.data! };
});

export type Viewer = Awaited<ReturnType<typeof getViewer>>;

/** Call at the top of every page and action in the app. New accounts finish onboarding first. */
export async function requireViewer() {
  const viewer = await getViewer();
  if (!viewer.profile.onboarded_at) redirect("/onboarding");
  return viewer;
}
