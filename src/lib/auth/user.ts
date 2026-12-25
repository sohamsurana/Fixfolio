import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** The verified user, or null. Never trust an id sent by the browser instead. */
export const getCurrentUser = cache(async () => {
  // Who is signed in depends on the visitor, so never decide it at build time.
  await connection();
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;
  const { sub, email, amr = [] } = data.claims;
  // How this session began: a typed password, or a link from an email.
  const usedPassword = amr.some((entry) => (typeof entry === "string" ? entry : entry.method) === "password");
  return { id: sub, email: email ?? "", usedPassword };
});

/** Call at the top of every private page and action. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
