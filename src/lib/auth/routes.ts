export const DEFAULT_SIGNED_IN_PATH = "/dashboard";

/** Every private area, including those that later phases add. */
const PRIVATE_PREFIXES = [
  "/dashboard",
  "/assets",
  "/service-history",
  "/reminders",
  "/notifications",
  "/documents",
  "/analytics",
  "/technicians",
  "/provider",
  "/settings",
  "/profile",
  "/subscription",
  "/onboarding",
];

const SIGNED_OUT_ONLY = ["/login", "/register", "/forgot-password"];

export function isPrivatePath(pathname: string) {
  return PRIVATE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function isSignedOutOnlyPath(pathname: string) {
  return SIGNED_OUT_ONLY.includes(pathname);
}

/** Keeps where someone was going while they switch between logging in and signing up. */
export function withNext(page: "/login" | "/register", next: string) {
  return next === DEFAULT_SIGNED_IN_PATH ? page : `${page}?next=${encodeURIComponent(next)}`;
}

/** Accepts only a path on this site, so a crafted link cannot send people elsewhere. */
export function safeNextPath(
  next: string | string[] | null | undefined,
  fallback: string = DEFAULT_SIGNED_IN_PATH,
) {
  if (typeof next !== "string" || !next.startsWith("/")) return fallback;
  const base = "http://internal.invalid";
  try {
    const url = new URL(next, base);
    if (url.origin !== base) return fallback;
    const path = url.pathname + url.search + url.hash;
    // "/.//evil.com" normalises to "//evil.com", which browsers treat as a new site.
    return path.startsWith("//") ? fallback : path;
  } catch {
    return fallback;
  }
}
