import { describe, expect, it } from "vitest";
import { checkDocument } from "@/lib/documents/validation";
import { addInterval, afterDone, readAlerts, reminderState } from "@/lib/reminders/schedule";
import { checkReminder, type ReminderInput } from "@/lib/reminders/validation";
import type { ServiceRecordWithAsset } from "@/lib/service/data";
import { csvCell, serviceCsv } from "@/lib/service/export";
import { filterRecords, readServiceFilters } from "@/lib/service/filter";
import { addRupees, checkService, partsTotal, serviceFields, type ServiceInput } from "@/lib/service/validation";
import { checkWarranty } from "@/lib/warranties/validation";

const today = "2026-12-25";
const id = "11111111-1111-4111-8111-111111111111";

describe("reminder dates", () => {
  it("stays within the month and handles leap years", () => {
    expect(addInterval("2027-01-31", 1, "month")).toBe("2027-02-28");
    expect(addInterval("2028-01-31", 1, "month")).toBe("2028-02-29");
    expect(addInterval("2028-02-29", 1, "year")).toBe("2029-02-28");
    expect(addInterval("2026-08-31", 6, "month")).toBe("2027-02-28");
    expect(addInterval("2026-12-25", 2, "week")).toBe("2027-01-08");
  });
  it("counts the next date from the day the work was done", () => {
    expect(afterDone({ due_date: "2026-12-01", repeat_every: 6, repeat_unit: "month" }, today))
      .toEqual({ due_date: "2027-06-25", completed_at: null, last_done_on: today });
  });
  it("finishes a reminder that doesn't repeat", () => {
    const now = new Date("2026-12-25T06:00:00Z");
    expect(afterDone({ due_date: "2026-12-01", repeat_every: null, repeat_unit: null }, today, now))
      .toEqual({ due_date: "2026-12-01", completed_at: now.toISOString(), last_done_on: today });
  });
  it("is overdue only once the day has passed", () => {
    const state = (due_date: string, completed_at: string | null = null) => reminderState({ due_date, completed_at }, today);
    expect([state("2026-12-24"), state("2026-12-25"), state("2027-01-24"), state("2027-01-25"), state("2020-01-01", "x")])
      .toEqual(["overdue", "soon", "soon", "later", "done"]);
  });
  it("accepts only the alert days on offer", () => {
    expect(readAlerts([0, 30, 5, "7", 30])).toEqual([30, 0]);
    expect(readAlerts("30")).toEqual([]);
  });
});

describe("reminder form", () => {
  const input: ReminderInput = { asset_id: id, title: " AC service ", due_date: "2027-03-01", repeat_every: "6", repeat_unit: "month", estimated_cost: "" };
  it("ignores the interval when it doesn't repeat", () => {
    expect(checkReminder({ ...input, repeat_unit: "" })).toMatchObject({ ok: true, reminder: { title: "AC service", repeat_every: null, repeat_unit: null } });
    expect(checkReminder(input)).toMatchObject({ ok: true, reminder: { repeat_every: 6, repeat_unit: "month" } });
  });
  it.each([["0"], ["366"], ["1.5"], [""]])("refuses to repeat every %j", (repeat_every) => {
    expect(checkReminder({ ...input, repeat_every })).toEqual({ ok: false, problems: { repeat_every: "repeat_invalid" } });
  });
  it("needs an asset, a name and a date", () => {
    expect(checkReminder({ ...input, asset_id: "", title: " ", due_date: "" }))
      .toEqual({ ok: false, problems: { asset_id: "required", title: "required", due_date: "required" } });
  });
});

describe("service form", () => {
  const blank = Object.fromEntries(serviceFields.map((field) => [field, ""])) as ServiceInput;
  const input = { ...blank, asset_id: id, service_date: today, service_type: "repair" };
  it("needs only the asset, the date and the type", () => {
    expect(checkService(input, [], today)).toMatchObject({ ok: true, record: { labour_charges: 0, parts_cost: 0, other_charges: 0, description: null } });
  });
  it.each([
    [{ service_date: "2026-12-26" }, { service_date: "date_in_future" }],
    [{ next_service_date: "2026-12-24" }, { next_service_date: "next_before_service" }],
    [{ service_type: "magic" }, { service_type: "choice_invalid" }],
    [{ labour_charges: "-5" }, { labour_charges: "price_invalid" }],
    [{ provider_phone: "call me" }, { provider_phone: "phone_invalid" }],
    [{ provider_phone: "123" }, { provider_phone: "phone_invalid" }],
  ])("refuses %j", (change, problems) => {
    expect(checkService({ ...input, ...change }, [], today)).toMatchObject({ ok: false, problems });
  });
  it.each(["98765 43210", "+91 98765-43210", "0141-2345678", "1800 123 4567"])("accepts the number %s", (provider_phone) => {
    expect(checkService({ ...input, provider_phone }, [], today).ok).toBe(true);
  });
  it("skips empty part rows and points at the wrong ones", () => {
    const parts = [{ name: "", quantity: "1", unit_cost: "" }, { name: "Capacitor", quantity: "2", unit_cost: "" }];
    expect(checkService(input, parts, today)).toMatchObject({ ok: true, parts: [{ name: "Capacitor", quantity: 2, unit_cost: null }] });
    expect(checkService(input, [...parts, { name: "", quantity: "0", unit_cost: "5" }], today))
      .toMatchObject({ ok: false, partProblems: { 2: { name: "required", quantity: "quantity_invalid" } } });
  });
  it("adds money exactly", () => {
    expect(addRupees(0.1, 0.2, 500)).toBe(500.3);
    expect(partsTotal([{ name: "Filter", quantity: "3", unit_cost: "0.1" }, { name: "Seal", quantity: "1", unit_cost: "1,100" }])).toBe(1100.3);
    expect(partsTotal([{ name: "Filter", quantity: "3", unit_cost: "" }])).toBeNull();
    expect(partsTotal([{ name: "", quantity: "2", unit_cost: "400.50" }])).toBe(801);
  });
});

describe("service history export", () => {
  it("can't smuggle a formula into a spreadsheet", () => {
    expect(csvCell('=HYPERLINK("http://x")')).toBe(`"'=HYPERLINK(""http://x"")"`);
    expect([csvCell("+91 98765"), csvCell(null), csvCell(12.5), csvCell("a,b\nc")]).toEqual([`"'+91 98765"`, "", "12.5", '"a,b\nc"']);
  });
  it("writes one row for each record, with Indian dates", () => {
    const record = {
      id, asset_id: id, service_date: "2026-04-18", service_type: "repair", description: "गैस भरी", provider_name: null, provider_phone: null,
      labour_charges: 500, parts_cost: 0, other_charges: 0, total_amount: 500, next_service_date: null, notes: null, source: "customer", approval_status: "not_required",
      service_parts: [{ id, name: "Valve", quantity: 2, unit_cost: null }], documents: [], asset: { id, name: "AC", brand: "LG" },
    } satisfies ServiceRecordWithAsset;
    const csv = serviceCsv([record], { headings: ["Asset"], types: { repair: "Repair" }, statuses: { not_required: "Added by you" } });
    expect(csv).toBe('\uFEFF"Asset"\r\n"AC","LG","18/04/2026","Repair","गैस भरी","Valve x2",,,500,0,0,500,,"Added by you",\r\n');
  });
  it("follows the filters and ignores unknown ones", () => {
    const records = [{ asset_id: id, service_type: "repair", service_date: "2026-01-01" }, { asset_id: "b", service_type: "repair", service_date: "2025-01-01" }];
    expect(filterRecords(records, readServiceFilters({ asset: id, type: "nonsense", year: "20" }))).toEqual([records[0]]);
    expect(filterRecords(records, readServiceFilters({ year: "2025", type: "repair" }))).toEqual([records[1]]);
  });
});

describe("warranty and document forms", () => {
  const warranty = { warranty_type: "extended", provider: "", start_date: "", end_date: "", coverage_notes: "" };
  it("lets the end date stay unknown but not everything", () => {
    expect(checkWarranty({ ...warranty, provider: "LG" })).toMatchObject({ ok: true, warranty: { end_date: null } });
    expect(checkWarranty(warranty)).toEqual({ ok: false, problems: { end_date: "nothing_entered" } });
    expect(checkWarranty({ ...warranty, start_date: "2026-02-02", end_date: "2026-02-01" })).toEqual({ ok: false, problems: { end_date: "ends_before_start" } });
  });
  it("allows a paper about the whole home, without a warranty", () => {
    expect(checkDocument({ file_name: "Policy.pdf", kind: "other", asset_id: "", warranty_id: id, invoice_number: "", tax_amount: "" })).toMatchObject({ ok: true, document: { asset_id: null, warranty_id: null } });
    expect(checkDocument({ file_name: " ", kind: "x", asset_id: "1", warranty_id: "", invoice_number: "", tax_amount: "" }))
      .toEqual({ ok: false, problems: { file_name: "required", kind: "choice_invalid", asset_id: "choice_invalid" } });
  });
});
