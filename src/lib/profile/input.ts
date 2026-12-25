import type { Viewer } from "@/lib/auth/viewer";
import type { ProfileInput } from "./validation";

/** The name every new household starts with. The form shows it as blank, not as if someone chose it. */
const DEFAULT_HOUSEHOLD_NAME = "My home";

export function profileInput({ profile, household }: Pick<Viewer, "profile" | "household">): ProfileInput {
  return {
    full_name: profile.full_name ?? "",
    phone: profile.phone?.replace(/^\+91(\d{5})(\d{5})$/, "$1 $2") ?? "",
    state: profile.state ?? "",
    city: profile.city ?? "",
    household_name: household.name === DEFAULT_HOUSEHOLD_NAME ? "" : household.name,
  };
}
