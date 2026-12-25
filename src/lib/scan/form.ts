import { addDays, isPlainDate } from "@/lib/dates";
import { assetFields, type AssetInput } from "@/lib/assets/validation";
import { billFields, type BillField } from "@/lib/documents/validation";
import type { AssetField } from "@/lib/assets/validation";
import type { BillReading, ProductReading, Reading } from "./types";

export type ScanField = AssetField | BillField;
export type ScanInput = Record<ScanField, string>;
/** What the bill says for each field of the form, as the form would show it. */
export type ScanReadings = Partial<Record<ScanField, Reading>>;

export const emptyScan = Object.fromEntries([...assetFields, ...billFields].map((field) => [field, ""])) as ScanInput;

const limits: Partial<Record<ScanField, number>> = { name: 160, brand: 120, model_number: 120, serial_number: 120, seller_name: 200, invoice_number: 60 };

/** Lines the bill up with the form's fields. A detail that isn't on the bill has no entry. */
export function billToReadings(bill: BillReading, product: ProductReading | undefined, categories: { id: string; slug: string }[]): ScanReadings {
  const money = (reading: Reading<number> | null | undefined) => reading && { ...reading, value: String(reading.value) };
  const category = product?.category && categories.find(({ slug }) => slug === product.category!.value);
  const found: Partial<Record<ScanField, Reading | null | undefined>> = {
    category_id: category && { ...product.category!, value: category.id },
    name: product?.name,
    brand: product?.brand,
    model_number: product?.model,
    serial_number: product?.serial,
    purchase_date: bill.purchaseDate,
    // With no product line to go by, the total is still what was paid.
    purchase_price: money(product ? product.price : bill.total),
    seller_name: bill.merchant,
    warranty_end: bill.warrantyEnd,
    invoice_number: bill.invoiceNumber,
    tax_amount: money(bill.tax),
  };
  return Object.fromEntries(Object.entries(found).flatMap(([field, reading]) => {
    const limit = limits[field as ScanField];
    return reading ? [[field, limit ? { ...reading, value: reading.value.slice(0, limit) } : reading]] : [];
  }));
}

/**
 * Fills the form from the bill. For an asset that is already saved, its own
 * details stay and the bill only fills the gaps, so nothing is replaced unseen.
 */
export function fillForm(readings: ScanReadings, saved?: AssetInput): ScanInput {
  const filled = { ...emptyScan, ...saved };
  for (const [field, reading] of Object.entries(readings) as [ScanField, Reading][]) {
    if (!filled[field].trim()) filled[field] = reading.value;
  }
  return filled;
}

/** The last day of cover: one year from 14/03/2025 runs to 13/03/2026. */
export function warrantyEnd(start: string, months: number): string | null {
  if (!isPlainDate(start)) return null;
  const [year, month, day] = start.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  const end = target.toISOString().slice(0, 10);
  // From 31 January, one month ends on 28 February and not the day before.
  return day > lastDay ? end : addDays(end, -1);
}
