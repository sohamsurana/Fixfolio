import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  DEFAULT_SIGNED_IN_PATH,
  isPrivatePath,
  isSignedOutOnlyPath,
} from "@/lib/auth/routes";
import { isSupabaseConfigured, supabaseEnv } from "@/lib/env";

/**
 * Keeps the session fresh and turns people away from pages they cannot use.
 * This is a convenience: pages check the user again, and the database's access
 * rules have the final say.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!isSupabaseConfigured) {
    return isPrivatePath(pathname)
      ? NextResponse.redirect(new URL("/login", request.url))
      : NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const { url, publishableKey } = supabaseEnv();
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data);

  let target: URL | null = null;
  if (!isSignedIn && isPrivatePath(pathname)) {
    target = new URL("/login", request.url);
    target.searchParams.set("next", pathname + search);
  } else if (isSignedIn && isSignedOutOnlyPath(pathname)) {
    target = new URL(DEFAULT_SIGNED_IN_PATH, request.url);
  }
  if (!target) return response;

  // Carry over any refreshed session, or the browser would lose it.
  const redirect = NextResponse.redirect(target);
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}

export const config = {
  // Only pages where a session matters. Public pages stay fast and cacheable.
  matcher: [
    "/dashboard/:path*",
    "/assets/:path*",
    "/service-history/:path*",
    "/reminders/:path*",
    "/notifications/:path*",
    "/documents/:path*",
    "/analytics/:path*",
    "/technicians/:path*",
    "/provider/:path*",
    "/invite/:path*",
    "/settings/:path*",
    "/profile/:path*",
    "/subscription/:path*",
    "/onboarding/:path*",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
  ],
};
