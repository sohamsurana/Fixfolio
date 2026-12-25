import type { AuthError } from "@supabase/supabase-js";
import type { Messages } from "@/i18n";

type AuthErrors = Messages["auth"]["errors"];

/**
 * Turns Supabase's error codes into words a person can act on. `sendsEmail` is for
 * requests that send one, because a failing email service answers with a bare 500.
 */
export function authErrorMessage(error: AuthError, t: AuthErrors, { sendsEmail = false } = {}) {
  // Supabase uses this one name both when there was no answer at all (status 0) and when its server failed.
  if (error.name === "AuthRetryableFetchError") {
    if (!error.status) return t.network;
    return sendsEmail ? t.emailServiceDown : t.server;
  }
  switch (error.code) {
    case "invalid_credentials":
      return t.invalidCredentials;
    case "email_not_confirmed":
      return t.emailNotConfirmed;
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return t.rateLimited;
    case "same_password":
      return t.samePassword;
    case "weak_password":
      return t.weakPassword;
    case "email_address_invalid":
    case "validation_failed":
      return t.emailInvalid;
    // The built-in email service refuses anyone outside the project's team.
    case "email_address_not_authorized":
    case "unexpected_failure":
      return t.emailNotSent;
    default:
      return t.unknown;
  }
}

export function emailErrorMessage(error: "required" | "invalid" | null, t: AuthErrors) {
  if (!error) return null;
  return error === "required" ? t.emailRequired : t.emailInvalid;
}

export function newPasswordErrorMessage(
  error: "required" | "too_short" | "needs_letter_and_digit" | null,
  t: AuthErrors,
) {
  if (!error) return null;
  if (error === "required") return t.passwordRequired;
  return error === "too_short" ? t.passwordTooShort : t.passwordNeedsBoth;
}
