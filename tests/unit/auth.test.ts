import { AuthRetryableFetchError } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { getMessages } from "@/i18n";
import { authErrorMessage } from "@/lib/auth/errors";
import { isPrivatePath, isSignedOutOnlyPath, safeNextPath } from "@/lib/auth/routes";
import { checkEmail, checkFullName, checkNewPassword } from "@/lib/auth/validation";
import { config } from "@/proxy";

describe("safeNextPath", () => {
  it.each(["/assets", "/assets/1?tab=documents#top"])("keeps %s", (path) => {
    expect(safeNextPath(path)).toBe(path);
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/.//evil.example",
    "javascript:alert(1)",
    "",
    null,
    undefined,
    ["/assets", "/x"],
  ])("falls back for %j", (value) => {
    expect(safeNextPath(value)).toBe("/dashboard");
  });
});

describe("route protection", () => {
  it.each(["/dashboard", "/assets", "/assets/new", "/subscription"])("%s is private", (path) => {
    expect(isPrivatePath(path)).toBe(true);
  });

  it.each(["/", "/pricing", "/login", "/assetsfoo", "/reset-password"])("%s is not", (path) => {
    expect(isPrivatePath(path)).toBe(false);
  });

  it("turns signed-in people away from the login page only", () => {
    expect(isSignedOutOnlyPath("/login")).toBe(true);
    expect(isSignedOutOnlyPath("/reset-password")).toBe(false);
  });

  it("runs the proxy on every private area", () => {
    const areas = config.matcher.map((pattern) => pattern.replace("/:path*", ""));
    for (const area of areas.filter((path) => !["/login", "/register", "/forgot-password", "/reset-password", "/invite"].includes(path))) {
      expect(isPrivatePath(area)).toBe(true);
    }
    for (const area of ["/dashboard", "/assets", "/service-history", "/reminders", "/documents", "/technicians", "/settings", "/profile", "/subscription", "/onboarding"]) {
      expect(areas).toContain(area);
    }
  });
});

describe("form checks", () => {
  it("checks email addresses", () => {
    expect(checkEmail(" asha@example.com ")).toBeNull();
    expect(checkEmail("  ")).toBe("required");
    expect(checkEmail("asha@example")).toBe("invalid");
    expect(checkEmail("a b@example.com")).toBe("invalid");
  });

  it("checks new passwords", () => {
    expect(checkNewPassword("fixfolio1")).toBeNull();
    expect(checkNewPassword("")).toBe("required");
    expect(checkNewPassword("abc1")).toBe("too_short");
    expect(checkNewPassword("onlyletters")).toBe("needs_letter_and_digit");
    expect(checkNewPassword("1234567890")).toBe("needs_letter_and_digit");
  });

  it("checks names, including Hindi ones", () => {
    expect(checkFullName("आशा")).toBeNull();
    expect(checkFullName(" ")).toBe("required");
    expect(checkFullName("a".repeat(121))).toBe("too_long");
  });
});

describe("login error messages", () => {
  const t = getMessages().auth.errors;

  it("blames the connection only when nothing answered", () => {
    expect(authErrorMessage(new AuthRetryableFetchError("Failed to fetch", 0), t)).toBe(t.network);
    expect(authErrorMessage(new AuthRetryableFetchError("Bad gateway", 502), t)).toBe(t.server);
    expect(authErrorMessage(new AuthRetryableFetchError("Error sending confirmation email", 500), t, { sendsEmail: true })).toBe(t.emailServiceDown);
  });
});
