import { formatDate } from "@/lib/format";
import type { ServiceRecordWithAsset } from "./data";

/** Quotes a value, and stops a spreadsheet from running text such as "=HYPERLINK(...)" as a formula. */
export function csvCell(value: string | number | null) {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

type Labels = {
  headings: string[];
  types: Record<string, string>;
  statuses: Record<string, string>;
};

export function serviceCsv(records: ServiceRecordWithAsset[], labels: Labels) {
  const rows = records.map((record) => [
    record.asset.name,
    record.asset.brand,
    formatDate(record.service_date),
    labels.types[record.service_type] ?? record.service_type,
    record.description,
    record.service_parts.map((part) => (part.quantity > 1 ? `${part.name} x${part.quantity}` : part.name)).join("; ") || null,
    record.provider_name,
    record.provider_phone,
    record.labour_charges,
    record.parts_cost,
    record.other_charges,
    record.total_amount,
    record.next_service_date && formatDate(record.next_service_date),
    labels.statuses[record.approval_status] ?? record.approval_status,
    record.notes,
  ]);
  // The mark at the start tells Excel that the file is UTF-8, so Hindi names stay readable.
  return `\uFEFF${[labels.headings, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
