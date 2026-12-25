import { en, type Messages } from "./en";

export const locales = ["en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

const dictionaries: Record<Locale, Messages> = { en };

/** Call this in Server Components and pass client components only the part they need. */
export function getMessages(locale: Locale = defaultLocale) {
  return dictionaries[locale];
}

/** fill("Hello, {name}", { name: "Asha" }) */
export function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/** plural(["1 day", "{count} days"], 3) */
export function plural([one, other]: string[], count: number) {
  return count === 1 ? one : fill(other, { count: count.toLocaleString("en-IN") });
}

export type { Messages };
