import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_SIGNED_IN_PATH, safeNextPath } from "@/lib/auth/routes";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const EMAIL_LINK_TYPES: EmailOtpType[] = ["email", "signup", "recovery"];

/**
 * Where links in our emails land. Handles both kinds that Supabase can send:
 *   ?token_hash=&type=  our own templates, which work on any device
 *   ?code=              Supabase's default templates, same browser only
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const goTo = (path: string) => NextResponse.redirect(new URL(path, request.nextUrl.origin));

  if (!isSupabaseConfigured) return goTo("/login");

  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  const code = params.get("code");
  const supabase = await createClient();

  if (tokenHash && type && EMAIL_LINK_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) {
      return goTo(type === "recovery" ? "/reset-password" : safeNextPath(params.get("next")));
    }
    return goTo(type === "recovery" ? "/forgot-password?notice=link-expired" : "/login?notice=link-expired");
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return goTo(safeNextPath(params.get("next")));
    // Supabase has already confirmed the email by now. Only signing in here
    // failed, usually because the link was opened on another device.
    const next = safeNextPath(params.get("next"));
    return goTo(`/login?notice=other-device${next === DEFAULT_SIGNED_IN_PATH ? "" : `&next=${encodeURIComponent(next)}`}`);
  }

  return goTo("/login?notice=link-expired");
}
