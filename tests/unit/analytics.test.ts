import { describe, expect, it } from "vitest";
import { costYears, readCostFilters, summariseCosts, type CostAsset, type CostRecord, type CostReminder } from "@/lib/analytics/summary";

const ac = { slug: "air-conditioners", name: "Air conditioners" };
const other = { slug: "other", name: "Other" };
const assets: CostAsset[] = [
  { id: "a", name: "AC", category: ac, purchase_date: "2024-05-01", purchase_price: 30000.1 },
  { id: "b", name: "Fan", category: other, purchase_date: null, purchase_price: 2000.2 },
  { id: "c", name: "Gift", category: other, purchase_date: "2025-01-01", purchase_price: null },
];
const record = (asset_id: string, service_date: string, labour: number, parts: number): CostRecord =>
  ({ asset_id, service_date, service_type: "repair", labour_charges: labour, parts_cost: parts, other_charges: 0, total_amount: labour + parts });
const records = [record("a", "2024-08-01", 500, 0), record("a", "2026-02-01", 300, 700), record("c", "2026-03-01", 0, 0)];
const reminders: CostReminder[] = [
  { id: "1", asset_id: "a", title: "Service", due_date: "2026-09-01", estimated_cost: 600 },
  { id: "2", asset_id: "a", title: "Overdue", due_date: "2026-05-01", estimated_cost: null },
  { id: "3", asset_id: "b", title: "Far away", due_date: "2028-01-01", estimated_cost: 900 },
];
const costs = (filters = {}) => summariseCosts({ assets, records, reminders }, { year: "", category: "", ...filters }, "2026-06-30");

describe("spending", () => {
  it("adds up what was saved, and counts what is missing", () => {
    const all = costs();
    expect(all.purchases).toEqual({ total: 32000.3, count: 2 });
    expect(all.service).toEqual({ total: 1500, count: 3 });
    expect(all.total).toBe(33500.3);
    // A free visit is not a paid one.
    expect(all.average).toEqual({ amount: 750, count: 2 });
    expect([all.unpriced, all.undated]).toEqual([1, 1]);
    expect(all.byAsset.map(({ name, total }) => [name, total])).toEqual([["AC", 31500.1], ["Fan", 2000.2]]);
  });
  it("keeps the years in between, newest first", () => {
    expect(costs().byYear).toEqual([
      { year: "2026", labour: 300, parts: 700, other: 0, total: 1000 },
      { year: "2025", labour: 0, parts: 0, other: 0, total: 0 },
      { year: "2024", labour: 500, parts: 0, other: 0, total: 500 },
    ]);
  });
  it("filters by year and category", () => {
    expect(costs({ year: "2024" })).toMatchObject({ purchases: { total: 30000.1, count: 1 }, service: { total: 500 }, total: 30500.1 });
    expect(costs({ category: "other" })).toMatchObject({ purchases: { total: 2000.2 }, service: { total: 0, count: 1 }, average: null, byYear: [], upcoming: { total: 0 } });
  });
  it("expects only costs that were entered for the next 12 months", () => {
    expect(costs().upcoming).toMatchObject({ total: 600, items: [{ id: "1", assetName: "AC" }], missing: 1 });
  });
  it("copes with nothing at all, and ignores nonsense in the address", () => {
    expect(summariseCosts({ assets: [], records: [], reminders: [] }, { year: "", category: "" }, "2026-06-30")).toMatchObject({ total: 0, average: null, byAsset: [], byYear: [] });
    expect(readCostFilters({ year: "20x4", category: "A;B" })).toEqual({ year: "", category: "" });
    expect(costYears({ assets, records })).toEqual(["2026", "2024"]);
  });
});
