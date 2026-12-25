import { isIndianState } from "@/content/india";
import { isUuid } from "@/lib/assets/validation";
import { checkEmail } from "@/lib/auth/validation";
import { fieldChecker, type Problems } from "@/lib/forms/checks";
import { normaliseIndianMobile } from "@/lib/profile/validation";

/** Inviting a technician ---------------------------------------------------- */

export const accessDayChoices = [7, 30, 90, 180] as const;
export type AccessDays = (typeof accessDayChoices)[number];
export const inviteFields = ["asset_id", "name", "days", "history"] as const;
export type InviteField = (typeof inviteFields)[number];
export type InviteInput = Record<InviteField, string>;

export function checkInvite(input: InviteInput):
  | { ok: true; invite: { assetId: string; name: string; days: AccessDays; history: boolean } }
  | { ok: false; problems: Problems<InviteField> } {
  const check = fieldChecker(input);
  if (!isUuid(input.asset_id)) check.report("asset_id", "required");
  const name = check.text("name", 120);
  if (!name) check.report("name", "required");
  const days = accessDayChoices.find((choice) => String(choice) === input.days);
  if (!days) check.report("days", "choice_invalid");
  if (check.hasProblems() || !name || !days) return { ok: false, problems: check.problems };
  return { ok: true, invite: { assetId: input.asset_id, name, days, history: input.history === "yes" } };
}

export type AccessState = "active" | "waiting" | "expired" | "cancelled" | "ended";

/** Worked out from the times, the same way the database does it. */
export function accessState(
  access: { accepted_at: string | null; expires_at: string; revoked_at: string | null }, now: Date,
): AccessState {
  const running = Date.parse(access.expires_at) > now.getTime();
  if (access.accepted_at) return !access.revoked_at && running ? "active" : "ended";
  if (access.revoked_at) return "cancelled";
  return running ? "waiting" : "expired";
}

/** The day access stopped: when it was ended or when its time ran out, whichever came first. */
export function endedAt(access: { expires_at: string; revoked_at: string | null }) {
  return access.revoked_at && Date.parse(access.revoked_at) < Date.parse(access.expires_at) ? access.revoked_at : access.expires_at;
}

/** Links look like this. Anything else can be refused without asking the database. */
export const isInvitationToken = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);

/** The technician's profile --------------------------------------------------- */

export const businessFields = ["business_name", "contact_phone", "contact_email", "state", "city", "service_areas", "about"] as const;
export type BusinessField = (typeof businessFields)[number];
export type BusinessInput = Record<BusinessField, string>;

const MAX_AREAS = 50;
const MAX_CATEGORIES = 50;

export function checkBusiness(input: BusinessInput, categoryIds: string[]) {
  const check = fieldChecker(input);
  const name = check.text("business_name", 160);
  if (!name) check.report("business_name", "required");
  const phone = normaliseIndianMobile(input.contact_phone);
  if (!phone) check.report("contact_phone", "mobile_invalid");
  const email = input.contact_email.trim();
  if (email && checkEmail(email)) check.report("contact_email", "email_invalid");
  if (!isIndianState(input.state)) check.report("state", "choice_invalid");
  const city = check.text("city", 80);
  if (!city) check.report("city", "required");
  const areas = [...new Set(input.service_areas.split(/[,\n]/).map((area) => area.trim()).filter(Boolean))];
  if (areas.length > MAX_AREAS || areas.some((area) => area.length > 80)) check.report("service_areas", "too_long");
  const about = check.text("about", 2000);
  const categories = [...new Set(categoryIds.filter(isUuid))].slice(0, MAX_CATEGORIES);

  if (check.hasProblems() || categories.length === 0 || !phone) {
    return { ok: false as const, problems: check.problems, needsCategory: categories.length === 0 };
  }
  return {
    ok: true as const,
    profile: { business_name: name, contact_phone: phone, contact_email: email || null, state: input.state, city, service_areas: areas, about },
    categories,
  };
}
