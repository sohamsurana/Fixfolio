import { checkFullName } from "@/lib/auth/validation";
import { isIndianState } from "@/content/india";

export const profileFields = ["full_name", "phone", "state", "city", "household_name"] as const;
export type ProfileField = (typeof profileFields)[number];
export type ProfileInput = Record<ProfileField, string>;
export type ProfileProblem = "required" | "too_long" | "phone_invalid" | "state_required" | "city_required";
export type ProfileProblems = Partial<Record<ProfileField, ProfileProblem>>;
export type ProfileValues = { full_name: string; phone: string; state: string; city: string };

/** Turns "98765 43210", "098765-43210" or "+91 98765 43210" into +919876543210, or null. */
export function normaliseIndianMobile(text: string) {
  const digits = text.replace(/[\s()-]/g, "");
  const match = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(digits);
  return match ? `+91${match[1]}` : null;
}

export function checkProfile(input: ProfileInput):
  | { ok: true; profile: ProfileValues; householdName: string | null }
  | { ok: false; problems: ProfileProblems } {
  const problems: ProfileProblems = {};
  const name = checkFullName(input.full_name);
  if (name) problems.full_name = name;
  const phone = normaliseIndianMobile(input.phone);
  if (!phone) problems.phone = "phone_invalid";
  if (!isIndianState(input.state)) problems.state = "state_required";
  const city = input.city.trim();
  if (!city) problems.city = "city_required";
  else if (city.length > 80) problems.city = "too_long";
  const household = input.household_name.trim();
  if (household.length > 120) problems.household_name = "too_long";

  if (Object.keys(problems).length > 0 || !phone) return { ok: false, problems };
  return {
    ok: true,
    profile: { full_name: input.full_name.trim(), phone, state: input.state, city },
    householdName: household || null,
  };
}
