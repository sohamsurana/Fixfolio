import { isUuid } from "@/lib/assets/validation";
import { fieldChecker, type Problems } from "@/lib/forms/checks";

export const documentKinds = ["invoice", "receipt", "warranty_card", "manual", "other"] as const;
export type DocumentKind = (typeof documentKinds)[number];
export const documentFields = ["file_name", "kind", "invoice_number", "tax_amount", "asset_id", "warranty_id"] as const;
export type DocumentField = (typeof documentFields)[number];
export type DocumentInput = Record<DocumentField, string>;
export type DocumentProblems = Problems<DocumentField>;
/** What a bill says about itself, apart from the product. */
export type BillDetails = { invoice_number: string | null; tax_amount: number | null };
export type DocumentValues = BillDetails & { file_name: string; kind: DocumentKind; asset_id: string | null; warranty_id: string | null };

export const billFields = ["invoice_number", "tax_amount"] as const;
export type BillField = (typeof billFields)[number];

export function checkBillDetails(input: Record<BillField, string>):
  | { ok: true; details: BillDetails }
  | { ok: false; problems: Problems<BillField> } {
  const check = fieldChecker(input);
  const details = { invoice_number: check.text("invoice_number", 60), tax_amount: check.rupees("tax_amount") };
  return check.hasProblems() ? { ok: false, problems: check.problems } : { ok: true, details };
}

/** Only bills and receipts have a number and tax. */
export const isBill = (kind: string) => kind === "invoice" || kind === "receipt";

export function checkDocument(input: DocumentInput):
  | { ok: true; document: DocumentValues }
  | { ok: false; problems: DocumentProblems } {
  const check = fieldChecker(input);
  const name = check.text("file_name", 255);
  if (!name) check.report("file_name", "required");
  const kind = check.choice("kind", documentKinds);
  // Papers about the whole home, such as an insurance policy, belong to no asset.
  if (input.asset_id && !isUuid(input.asset_id)) check.report("asset_id", "choice_invalid");
  const bill = kind && isBill(kind) ? checkBillDetails(input) : null;
  if (bill && !bill.ok) for (const field of billFields) if (bill.problems[field]) check.report(field, bill.problems[field]);
  if (check.hasProblems() || !name || !kind) return { ok: false, problems: check.problems };
  return {
    ok: true,
    document: {
      file_name: name,
      kind,
      ...(bill?.ok ? bill.details : { invoice_number: null, tax_amount: null }),
      asset_id: input.asset_id || null,
      warranty_id: input.asset_id && isUuid(input.warranty_id) ? input.warranty_id : null,
    },
  };
}
