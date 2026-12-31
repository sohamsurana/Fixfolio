import { describe, expect, it } from "vitest";
import { emptyAsset } from "@/lib/assets/input";
import { checkAsset } from "@/lib/assets/validation";
import { intervalAlerts, intervalSettledBy, nextServiceDate, serviceDueDate, type ServiceInterval } from "@/lib/reminders/interval";

const today = "2026-12-31";
const halfYear: ServiceInterval = { every: 6, unit: "month", last: null };

describe("the next service date", () => {
  it("counts from the last service, even if that makes it overdue", () => {
    expect(nextServiceDate({ ...halfYear, last: "2026-10-05" }, "2020-01-01", today)).toBe("2027-04-05");
    expect(nextServiceDate({ ...halfYear, last: "2026-01-05" }, null, today)).toBe("2026-07-05");
  });
  it("counts from the purchase date to the first turn still ahead", () => {
    expect(nextServiceDate(halfYear, "2026-12-01", today)).toBe("2027-06-01");
    expect(nextServiceDate(halfYear, "2023-08-31", today)).toBe("2027-02-28");
    expect(nextServiceDate(halfYear, "2026-06-30", today)).toBe("2027-06-30");
  });
  it("counts from today when nothing is known", () => {
    expect(nextServiceDate(halfYear, null, today)).toBe("2027-06-30");
  });
  it("keeps a date that was changed by hand until something it depends on changes", () => {
    const saved = { repeat_every: 6, repeat_unit: "month", last_done_on: null, due_date: "2027-02-10", completed_at: null, purchaseDate: "2026-12-01" };
    expect(serviceDueDate(halfYear, "2026-12-01", today, saved)).toBe("2027-02-10");
    expect(serviceDueDate({ ...halfYear, every: 3 }, "2026-12-01", today, saved)).toBe("2027-03-01");
    expect(serviceDueDate(halfYear, "2026-11-01", today, saved)).toBe("2027-05-01");
    expect(serviceDueDate({ ...halfYear, last: "2026-12-20" }, "2026-12-01", today, saved)).toBe("2027-06-20");
    const serviced = { ...saved, last_done_on: "2026-12-20" };
    expect(serviceDueDate({ ...halfYear, last: "2026-12-20" }, "2020-01-01", today, serviced)).toBe("2027-02-10");
  });
  it("gives less notice when services are close together", () => {
    expect([{ every: 1, unit: "month" } as const, { every: 1, unit: "week" } as const, { every: 1, unit: "day" } as const].map(intervalAlerts)).toEqual([[7, 0], [1, 0], [0]]);
  });
});

describe("the interval on the asset form", () => {
  const basics = { ...emptyAsset, category_id: "11111111-1111-4111-8111-111111111111", name: "AC", brand: "LG" };
  it("is optional, and counts months unless told otherwise", () => {
    expect(checkAsset(basics, today)).toMatchObject({ ok: true, service: null });
    expect(checkAsset({ ...basics, service_unit: "year" }, today)).toMatchObject({ ok: true, service: null });
    expect(checkAsset({ ...basics, service_every: " 6 " }, today)).toMatchObject({ ok: true, service: halfYear });
  });
  it.each([
    [{ service_every: "0" }, { service_every: "interval_invalid" }],
    [{ service_every: "six" }, { service_every: "interval_invalid" }],
    [{ service_every: "6", service_unit: "decade" }, { service_unit: "choice_invalid" }],
    [{ service_every: "6", service_last: "2027-01-01" }, { service_last: "date_in_future" }],
    [{ service_every: "6", service_last: "0202-01-01" }, { service_last: "date_invalid" }],
    [{ service_last: "2026-01-01" }, { service_every: "interval_needed" }],
  ])("refuses %j", (change, problems) => {
    expect(checkAsset({ ...basics, ...change }, today)).toEqual({ ok: false, problems });
  });
});

describe("which work restarts the interval", () => {
  const reminders = [
    { id: "filter", is_service_interval: false, last_done_on: null },
    { id: "service", is_service_interval: true, last_done_on: "2026-06-01" },
  ];
  it.each([
    ["routine_maintenance", "2026-12-01", "service"],
    ["repair", "2026-12-01", undefined],
    // Writing down an old service must not pull the next date back.
    ["routine_maintenance", "2025-12-01", undefined],
  ])("%s on %s", (service_type, service_date, id) => {
    expect(intervalSettledBy(reminders, { service_type, service_date })?.id).toBe(id);
  });
});
