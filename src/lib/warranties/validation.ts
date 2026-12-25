import { fieldChecker, type Problems } from "@/lib/forms/checks";

export const warrantyTypes = ["manufacturer", "seller", "extended"] as const;
export type WarrantyType = (typeof warrantyTypes)[number];
export const warrantyFields = ["warranty_type", "provider", "start_date", "end_date", "coverage_notes"] as const;
export type WarrantyField = (typeof warrantyFields)[number];
export type WarrantyInput = Record<WarrantyField, string>;
export type WarrantyProblems = Problems<WarrantyField>;
export type WarrantyValues = {
  warranty_type: WarrantyType; provider: string | null; start_date: string | null; end_date: string | null; coverage_notes: string | null;
};

/** An end date may be left out, and is then shown as unknown. It is never worked out from anything else. */
export function checkWarranty(input: WarrantyInput):
  | { ok: true; warranty: WarrantyValues }
  | { ok: false; problems: WarrantyProblems } {
  const check = fieldChecker(input);
  const type = check.choice("warranty_type", warrantyTypes);
  const provider = check.text("provider", 200);
  const start = check.date("start_date");
  const end = check.date("end_date");
  const notes = check.text("coverage_notes", 4000);
  if (start && end && end < start) check.report("end_date", "ends_before_start");
  if (!input.start_date.trim() && !input.end_date.trim() && !provider && !notes) check.report("end_date", "nothing_entered");
  if (check.hasProblems() || !type) return { ok: false, problems: check.problems };
  return { ok: true, warranty: { warranty_type: type, provider, start_date: start, end_date: end, coverage_notes: notes } };
}
