import { isPlainDate } from "@/lib/dates";
import type { ServiceInterval } from "@/lib/reminders/interval";
import { repeatUnits, type RepeatUnit } from "@/lib/reminders/schedule";

/**
 * Checks the asset form. It has no dependencies, so the browser runs it for
 * quick feedback and the server runs it again on whatever it is sent.
 */
export const conditions = ["excellent", "good", "fair", "poor", "not_working"] as const;
export type Condition = (typeof conditions)[number];

const textLimits = {
  name: 160,
  brand: 120,
  model_number: 120,
  serial_number: 120,
  seller_name: 200,
  purchase_location: 200,
  notes: 4000,
} as const;

export const assetFields = [
  "category_id", "name", "brand", "model_number", "serial_number", "purchase_date", "purchase_price",
  "seller_name", "purchase_location", "warranty_start", "warranty_end",
  "service_every", "service_unit", "service_last", "condition",
  "expected_resale_price", "notes",
] as const;
export type AssetField = (typeof assetFields)[number];
/** What the form holds: plain text, exactly as typed. */
export type AssetInput = Record<AssetField, string>;

export type AssetProblem =
  | "required" | "category_required" | "too_long" | "date_invalid" | "date_in_future"
  | "price_invalid" | "ends_before_start" | "ends_before_purchase" | "choice_invalid"
  | "interval_invalid" | "interval_needed"
  /** Only from the "1 year warranty" button, which counts from the purchase date. */
  | "needed_for_warranty";
export type AssetProblems = Partial<Record<AssetField, AssetProblem>>;

export type AssetValues = {
  category_id: string;
  name: string;
  brand: string;
  model_number: string | null;
  serial_number: string | null;
  purchase_date: string | null;
  purchase_price: number | null;
  seller_name: string | null;
  purchase_location: string | null;
  condition: Condition | null;
  expected_resale_price: number | null;
  notes: string | null;
};
export type WarrantyDates = { start_date: string | null; end_date: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

const MAX_PRICE = 9_999_999_999.99;

/** Reads "1,24,990", "₹ 1,24,990.50" or "124990". Returns null for anything else. */
export function parseRupees(text: string) {
  const digits = text.replace(/[₹,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(digits)) return null;
  const amount = Number(digits);
  return amount <= MAX_PRICE ? amount : null;
}

/** The service interval on the form, or null while it isn't filled in properly. */
export function readInterval(input: Pick<AssetInput, "service_every" | "service_unit" | "service_last">, today: string): ServiceInterval | null {
  const every = /^\d{1,3}$/.test(input.service_every.trim()) ? Number(input.service_every) : 0;
  const unit = (input.service_unit || "month") as RepeatUnit;
  const last = input.service_last.trim() || null;
  if (every < 1 || every > 365 || !repeatUnits.includes(unit)) return null;
  if (last && (!isPlainDate(last) || last < "1950-01-01" || last > today)) return null;
  return { every, unit, last };
}

export function checkAsset(
  input: AssetInput,
  today: string,
): { ok: true; asset: AssetValues; warranty: WarrantyDates; service: ServiceInterval | null } | { ok: false; problems: AssetProblems } {
  const problems: AssetProblems = {};
  const value = (field: AssetField) => input[field].trim();

  if (!isUuid(value("category_id"))) problems.category_id = "category_required";
  for (const field of ["name", "brand"] as const) if (!value(field)) problems[field] = "required";
  for (const [field, limit] of Object.entries(textLimits) as [keyof typeof textLimits, number][]) {
    if (value(field).length > limit) problems[field] = "too_long";
  }

  const date = (field: "purchase_date" | "warranty_start" | "warranty_end" | "service_last") => {
    const text = value(field);
    if (!text) return null;
    // Catches a mistyped year such as 0204 or 20245.
    if (!isPlainDate(text) || text < "1950-01-01" || text > "2100-12-31") {
      problems[field] = "date_invalid";
      return null;
    }
    return text;
  };
  const purchaseDate = date("purchase_date");
  const start = date("warranty_start");
  const end = date("warranty_end");
  if (purchaseDate && purchaseDate > today) problems.purchase_date = "date_in_future";
  if (end && start && end < start) problems.warranty_end = "ends_before_start";
  else if (end && purchaseDate && end < purchaseDate) problems.warranty_end = "ends_before_purchase";

  const last = date("service_last");
  if (last && last > today) problems.service_last = "date_in_future";
  const service = readInterval(input, today);
  if (!value("service_every")) {
    if (value("service_last")) problems.service_every = "interval_needed";
  } else if (value("service_unit") && !repeatUnits.includes(value("service_unit") as RepeatUnit)) problems.service_unit = "choice_invalid";
  else if (!service && !problems.service_last) problems.service_every = "interval_invalid";

  const price = (field: "purchase_price" | "expected_resale_price") => {
    if (!value(field)) return null;
    const amount = parseRupees(value(field));
    if (amount === null) problems[field] = "price_invalid";
    return amount;
  };
  const purchasePrice = price("purchase_price");
  const resalePrice = price("expected_resale_price");

  const condition = value("condition");
  if (condition && !conditions.includes(condition as Condition)) problems.condition = "choice_invalid";

  if (Object.keys(problems).length > 0) return { ok: false, problems };
  return {
    ok: true,
    asset: {
      category_id: value("category_id"),
      name: value("name"),
      brand: value("brand"),
      model_number: value("model_number") || null,
      serial_number: value("serial_number") || null,
      purchase_date: purchaseDate,
      purchase_price: purchasePrice,
      seller_name: value("seller_name") || null,
      purchase_location: value("purchase_location") || null,
      condition: (condition as Condition) || null,
      expected_resale_price: resalePrice,
      notes: value("notes") || null,
    },
    warranty: { start_date: start, end_date: end },
    service,
  };
}
