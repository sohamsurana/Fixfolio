import { isUuid } from "@/lib/assets/validation";
import { fieldChecker, type Problems } from "@/lib/forms/checks";

export const serviceTypes = ["routine_maintenance", "repair", "installation", "inspection", "part_replacement", "warranty_service"] as const;
export type ServiceType = (typeof serviceTypes)[number];

export const serviceFields = [
  "asset_id", "service_date", "service_type", "description", "provider_name", "provider_phone",
  "labour_charges", "parts_cost", "other_charges", "next_service_date", "notes",
] as const;
export type ServiceField = (typeof serviceFields)[number];
export type ServiceInput = Record<ServiceField, string>;
export const partFields = ["name", "quantity", "unit_cost"] as const;
export type PartField = (typeof partFields)[number];
export type PartInput = Record<PartField, string>;
export const MAX_PARTS = 50;

export type ServiceProblems = Problems<ServiceField>;
/** Problems with parts, by the part's place in the list. */
export type PartProblems = Record<number, Problems<PartField>>;

export type ServiceValues = {
  service_date: string;
  service_type: ServiceType;
  description: string | null;
  provider_name: string | null;
  provider_phone: string | null;
  labour_charges: number;
  parts_cost: number;
  other_charges: number;
  next_service_date: string | null;
  notes: string | null;
};
export type PartValues = { name: string; quantity: number; unit_cost: number | null };

const paise = (amount: number) => Math.round(amount * 100);

/** Adds whole paise, so that decimals never drift. */
export const addRupees = (...amounts: number[]) => amounts.reduce((sum, amount) => sum + paise(amount), 0) / 100;

export const isBlankPart = (part: PartInput) => !part.name.trim() && !part.unit_cost.trim();

type CheckedPart = { ok: true; part: PartValues } | { ok: false; problems: Problems<PartField> };

function checkPart(input: PartInput): CheckedPart {
  const check = fieldChecker(input);
  const name = check.text("name", 200);
  if (!name) check.report("name", "required");
  const quantity = /^\d{1,4}$/.test(input.quantity.trim()) ? Number(input.quantity) : 0;
  if (quantity < 1 || quantity > 1000) check.report("quantity", "quantity_invalid");
  const cost = check.rupees("unit_cost");
  if (check.hasProblems() || !name) return { ok: false, problems: check.problems };
  return { ok: true, part: { name, quantity, unit_cost: cost } };
}

/** What the listed parts come to, or null while no price is given. */
export function partsTotal(inputs: PartInput[]): number | null {
  const priced = inputs.flatMap((input) => {
    // A price counts as soon as it is typed, even before the part has a name.
    const checked = checkPart({ ...input, name: input.name.trim() || "-" });
    return checked.ok && checked.part.unit_cost !== null ? [paise(checked.part.unit_cost) * checked.part.quantity] : [];
  });
  return priced.length > 0 ? priced.reduce((sum, amount) => sum + amount, 0) / 100 : null;
}

export function checkService(input: ServiceInput, partInputs: PartInput[], today: string):
  | { ok: true; assetId: string; record: ServiceValues; parts: PartValues[] }
  | { ok: false; problems: ServiceProblems; partProblems: PartProblems } {
  const check = fieldChecker(input);
  if (!isUuid(input.asset_id)) check.report("asset_id", "required");
  const date = check.date("service_date");
  if (!date) check.report("service_date", "required");
  else if (date > today) check.report("service_date", "date_in_future");
  const type = check.choice("service_type", serviceTypes);
  const phone = check.text("provider_phone", 20);
  // Service centres often give a landline or a 1800 number, so any real length is accepted.
  if (phone && !/^\+?\d{5,15}$/.test(phone.replace(/[\s()-]/g, ""))) check.report("provider_phone", "phone_invalid");
  const next = check.date("next_service_date");
  if (next && date && next < date) check.report("next_service_date", "next_before_service");
  const values = {
    description: check.text("description", 4000),
    provider_name: check.text("provider_name", 200),
    provider_phone: phone,
    labour_charges: check.rupees("labour_charges") ?? 0,
    parts_cost: check.rupees("parts_cost") ?? 0,
    other_charges: check.rupees("other_charges") ?? 0,
    next_service_date: next,
    notes: check.text("notes", 4000),
  };

  const partProblems: PartProblems = {};
  const parts: PartValues[] = [];
  partInputs.slice(0, MAX_PARTS).forEach((part, index) => {
    if (isBlankPart(part)) return;
    const checked = checkPart(part);
    if (checked.ok) parts.push(checked.part);
    else partProblems[index] = checked.problems;
  });

  if (check.hasProblems() || Object.keys(partProblems).length > 0 || !date || !type) {
    return { ok: false, problems: check.problems, partProblems };
  }
  return { ok: true, assetId: input.asset_id, record: { service_date: date, service_type: type, ...values }, parts };
}
