import { daysBetween } from "@/lib/dates";

/** How close to its end date a warranty counts as ending soon. */
export const EXPIRING_SOON_DAYS = 30;

export const warrantyStates = ["active", "expiring", "expired", "unknown"] as const;
export type WarrantyState = (typeof warrantyStates)[number];

export type WarrantyStatus =
  | { state: "active" | "expiring" | "expired"; endDate: string; daysLeft: number }
  | { state: "unknown" };

/**
 * An asset is covered for as long as its longest warranty runs. With no end
 * date saved the answer is "unknown": it is never guessed from the category.
 */
export function warrantyStatus(warranties: { end_date: string | null }[], today: string): WarrantyStatus {
  const ends = warranties.map((warranty) => warranty.end_date).filter((date) => date !== null).sort();
  const endDate = ends.at(-1);
  if (!endDate) return { state: "unknown" };
  const daysLeft = daysBetween(today, endDate);
  // The end date itself is still covered.
  if (daysLeft < 0) return { state: "expired", endDate, daysLeft };
  return { state: daysLeft <= EXPIRING_SOON_DAYS ? "expiring" : "active", endDate, daysLeft };
}
