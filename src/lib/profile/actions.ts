"use server";

import { getViewer } from "@/lib/auth/viewer";
import { createClient } from "@/lib/supabase/server";
import { checkProfile, profileFields, type ProfileInput, type ProfileProblems } from "./validation";

export type ProfileResult = { ok: true } | { ok: false; problems?: ProfileProblems };

/** Used by onboarding and by the profile page. The first save also finishes onboarding. */
export async function saveProfile(raw: ProfileInput): Promise<ProfileResult> {
  const viewer = await getViewer();
  const source = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const input = Object.fromEntries(
    profileFields.map((field) => [field, typeof source[field] === "string" ? source[field] : ""]),
  ) as ProfileInput;
  const checked = checkProfile(input);
  if (!checked.ok) return checked;

  const supabase = await createClient();
  if (checked.householdName && checked.householdName !== viewer.household.name) {
    const { error } = await supabase.from("households").update({ name: checked.householdName }).eq("id", viewer.household.id);
    if (error) return { ok: false };
  }
  // Last, so that onboarding counts as finished only when everything is saved.
  const { error } = await supabase
    .from("profiles")
    .update({ ...checked.profile, onboarded_at: viewer.profile.onboarded_at ?? new Date().toISOString() })
    .eq("id", viewer.id);
  if (error) return { ok: false };
  return { ok: true };
}
