/** Small enough to ship to the browser. Supabase enforces the same password rules. */
export const PASSWORD_MIN_LENGTH = 8;

export type EmailError = "required" | "invalid";
export type PasswordError = "required" | "too_short" | "needs_letter_and_digit";
export type NameError = "required" | "too_long";

export function checkEmail(value: string): EmailError | null {
  const email = value.trim();
  if (!email) return "required";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "invalid";
  return null;
}

export function checkNewPassword(value: string): PasswordError | null {
  if (!value) return "required";
  if (value.length < PASSWORD_MIN_LENGTH) return "too_short";
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) return "needs_letter_and_digit";
  return null;
}

export function checkFullName(value: string): NameError | null {
  const name = value.trim();
  if (!name) return "required";
  if (name.length > 120) return "too_long";
  return null;
}
