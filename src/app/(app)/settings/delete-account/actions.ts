"use server";

import { removeHouseholdFiles } from "@/lib/assets/storage";
import { requireViewer } from "@/lib/auth/viewer";
import { isDatabaseBehind } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

export type DeleteResult = "deleted" | "failed" | "files_failed" | "database_behind";

/**
 * Deletes the signed-in person's account and everything in it. The database
 * decides: it wants a login from the last few minutes, and it refuses while any
 * file is left, so the first call also proves the login before a file is touched.
 */
export async function deleteAccount(): Promise<DeleteResult> {
  const { household } = await requireViewer();
  const supabase = await createClient();
  let { data, error } = await supabase.rpc("delete_my_account");
  const filesWereLeft = !error && data === "files_left";
  if (filesWereLeft) {
    if (!(await removeHouseholdFiles(supabase, household.id))) return "files_failed";
    ({ data, error } = await supabase.rpc("delete_my_account"));
  }
  if (isDatabaseBehind(error)) return "database_behind";
  if (error || data !== "deleted") {
    console.error("Account not deleted", error?.code ?? data);
    return filesWereLeft ? "files_failed" : "failed";
  }
  // The account is gone, so this only clears the login from the browser.
  await supabase.auth.signOut({ scope: "local" });
  return "deleted";
}
