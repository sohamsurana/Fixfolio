import { z } from "zod";
import { categoryWords } from "@/content/products";
import { groupRows, placeOf, type Row } from "./layout";
import type { BillReading, PageSize, ProductReading, Reading, Word } from "./types";
import { findAmounts, findDate, findDurations } from "./values";

const text = z.string().nullable();
const amount = z.number().nullable();

/** What the AI is asked to return. Anything the bill doesn't say must be null. */
export const aiBillSchema = z.object({
  merchant: text,
  invoice_number: text,
  purchase_date: text.describe("YYYY-MM-DD. Indian bills write the day before the month."),
  total: amount.describe("The final amount paid, in rupees"),
  tax: amount.describe("All tax on the bill added together, in rupees"),
  warranty_months: amount.describe("Only if the bill prints a warranty length"),
  warranty_end: text.describe("YYYY-MM-DD, only if the bill prints this date"),
  products: z.array(z.object({
    name: text,
    brand: text,
    model_number: text,
    serial_number: text,
    price: amount.describe("What this product came to on the bill, in rupees"),
  })),
});
export type AiBill = z.infer<typeof aiBillSchema>;

const squash = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Adds what the AI found to what the rules found. An AI can make things up, so
 * each value counts only if it can be pointed to on the bill itself, and all of
 * them are marked for a look. Details the rules were sure of stay as they are.
 */
export function addAiReading(bill: BillReading, ai: AiBill, words: Word[], pages: PageSize[], fromPhoto: boolean): BillReading {
  const rows = groupRows(words);
  const at = <T,>(value: T, row: Row | undefined): Reading<T> | null =>
    row ? { value, sure: false, source: row.text.slice(0, 200), place: placeOf(row.cells, pages) } : null;

  const code = (value: string | null) => {
    const wanted = value && squash(value);
    return wanted ? at(value.trim().slice(0, 120), rows.find((row) => squash(row.text).includes(wanted))) : null;
  };
  // A name can run over several lines, so each of its words is looked for.
  const phrase = (value: string | null) => {
    const parts = value?.split(/\s+/).map(squash).filter((part) => part.length > 1) ?? [];
    if (!value || parts.length === 0) return null;
    const hits = (row: Row) => parts.filter((part) => squash(row.text).includes(part)).length;
    if (!parts.every((part) => rows.some((row) => squash(row.text).includes(part)))) return null;
    return at(value.trim().slice(0, 160), rows.reduce((best, row) => (hits(row) > hits(best) ? row : best)));
  };
  const money = (value: number | null) => (value === null || value <= 0 ? null : at(value, rows.find((row) =>
    findAmounts(row.text, { fromPhoto, plainNumbers: true }).some((found) => [found.value, ...found.others].includes(value)))));
  const date = (value: string | null, only: RegExp = /./) =>
    value ? at(value, rows.find((row) => only.test(row.text) && row.cells.some((cell) => findDate(cell.text)?.date === value))) : null;
  const months = ai.warranty_months;

  const pick = <T,>(own: Reading<T> | null, other: Reading<T> | null) => (own?.sure ? own : other ?? own);
  const products = ai.products.map((product): ProductReading => {
    const name = phrase(product.name);
    const slug = product.name && categoryWords.find(([, pattern]) => pattern.test(product.name!))?.[0];
    return {
      name,
      brand: phrase(product.brand),
      model: code(product.model_number),
      serial: code(product.serial_number),
      price: money(product.price),
      category: name && slug ? { ...name, value: slug } : null,
    };
  }).filter((product) => product.name);

  return {
    merchant: pick(bill.merchant, phrase(ai.merchant)),
    invoiceNumber: pick(bill.invoiceNumber, code(ai.invoice_number)),
    purchaseDate: pick(bill.purchaseDate, date(ai.purchase_date)),
    total: pick(bill.total, money(ai.total)),
    tax: pick(bill.tax, money(ai.tax)),
    warrantyEnd: pick(bill.warrantyEnd, date(ai.warranty_end, /warrant|guarantee|valid/i)),
    warrantyMonths: pick(bill.warrantyMonths, months ? at([months], rows.find((row) => /warrant|guarantee/i.test(row.text) && findDurations(row.text).includes(months))) : null),
    products: products.length === bill.products.length
      ? bill.products.map((own, index) => ({
        name: pick(own.name, products[index].name),
        brand: pick(own.brand, products[index].brand),
        model: pick(own.model, products[index].model),
        serial: pick(own.serial, products[index].serial),
        price: pick(own.price, products[index].price),
        category: own.category ?? products[index].category,
      }))
      : products.length > 0 ? products : bill.products,
  };
}
