import { describe, expect, it } from "vitest";
import { addDays, isPlainDate, lastMonths, monthsBetween, todayInIndia } from "@/lib/dates";
import { countByCategory, monthlySpend, spendByType, totalSpend, upcomingItems } from "@/lib/dashboard/summary";
import { checkProfile, normaliseIndianMobile } from "@/lib/profile/validation";
import { fetchAll } from "@/lib/supabase/fetch-all";

const today = "2026-12-25";

describe("dates", () => {
  it("uses the date in India", () => {
    expect(todayInIndia(new Date("2026-12-24T18:29:00Z"))).toBe("2026-12-24");
    expect(todayInIndia(new Date("2026-12-24T18:30:00Z"))).toBe("2026-12-25");
  });
  it("handles month and year ends", () => {
    expect(lastMonths("2026-01-31", 3)).toEqual(["2025-11", "2025-12", "2026-01"]);
    expect(monthsBetween("2025-01-31", "2026-02-28")).toBe(12);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect([isPlainDate("2028-02-29"), isPlainDate("2026-02-29")]).toEqual([true, false]);
  });
});

describe("spending", () => {
  const records = [
    { service_date: "2026-12-01", service_type: "repair", total_amount: 0.1 },
    { service_date: "2026-12-20", service_type: "repair", total_amount: 0.2 },
    { service_date: "2026-01-05", service_type: "inspection", total_amount: 500 },
    { service_date: "2025-12-31", service_type: "inspection", total_amount: 99 },
    { service_date: "2026-03-01", service_type: "warranty_service", total_amount: 0 },
  ];
  it("adds up exactly", () => expect(totalSpend(records)).toBe(599.3));
  it("covers 12 months and leaves out older ones", () => {
    const months = monthlySpend(records, today);
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ month: "2026-01", amount: 500 });
    expect(months[11]).toEqual({ month: "2026-12", amount: 0.3 });
  });
  it("groups by type, largest first, without empty bars", () => {
    expect(spendByType(records, { inspection: "Inspection", repair: "Repair" }).map(({ label, value }) => [label, value]))
      .toEqual([["Inspection", 599], ["Repair", 0.3]]);
  });
  it("counts assets by category", () => {
    const category = { slug: "geysers", name: "Geysers" };
    expect(countByCategory([{ category }, { category }])).toEqual([{ key: "geysers", label: "Geysers", value: 2 }]);
  });
});

describe("coming up", () => {
  it("keeps overdue reminders, skips ended warranties and looks 90 days ahead", () => {
    const warranty = (days: number) => ({ state: days < 0 ? "expired" : "active", endDate: addDays(today, days), daysLeft: days }) as const;
    const items = upcomingItems(
      [{ id: "a", name: "A", warranty: warranty(90) }, { id: "b", name: "B", warranty: warranty(91) }, { id: "c", name: "C", warranty: warranty(-1) }, { id: "d", name: "D", warranty: { state: "unknown" } }],
      [{ id: "r1", asset_id: "d", title: "Service", due_date: addDays(today, -400) }, { id: "r2", asset_id: "d", title: "Later", due_date: addDays(today, 91) }],
      today, "Warranty ends",
    );
    expect(items.map((item) => [item.assetName, item.kind, item.daysLeft])).toEqual([["D", "maintenance", -400], ["A", "warranty", 90]]);
  });
});

describe("profile", () => {
  it("accepts Indian mobile numbers however they are typed", () => {
    for (const text of ["98765 43210", "+91 98765-43210", "09876543210", "919876543210"]) expect(normaliseIndianMobile(text)).toBe("+919876543210");
    for (const text of ["12345 67890", "98765", "", "+1 9876543210"]) expect(normaliseIndianMobile(text)).toBeNull();
  });
  it("needs everything except the household name", () => {
    const input = { full_name: "Asha", phone: "9876543210", state: "Kerala", city: "Kochi", household_name: "" };
    expect(checkProfile(input)).toMatchObject({ ok: true, householdName: null });
    expect(checkProfile({ ...input, state: "toString", city: " ", phone: "1" })).toEqual({
      ok: false, problems: { phone: "phone_invalid", state: "state_required", city: "city_required" },
    });
  });
});

it("fetchAll reads past the 1,000 row limit", async () => {
  const rows = Array.from({ length: 2000 }, (_, index) => index);
  const result = await fetchAll(async (from, to) => ({ data: rows.slice(from, to + 1), error: null }));
  expect(result).toHaveLength(2000);
});
