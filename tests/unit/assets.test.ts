import { describe, expect, it } from "vitest";
import { filterAssets, filtersToQuery, readFilters, type FilterableAsset } from "@/lib/assets/filter";
import { cleanFileName, isOwnFilePath, newFilePath } from "@/lib/assets/files";
import { emptyAsset } from "@/lib/assets/input";
import { checkAsset, parseRupees } from "@/lib/assets/validation";
import { warrantyStatus } from "@/lib/assets/warranty";

const today = "2026-12-25";
const basics = { ...emptyAsset, category_id: "11111111-1111-4111-8111-111111111111", name: " Bedroom AC ", brand: "LG" };

describe("warranty status", () => {
  const status = (...ends: (string | null)[]) => warrantyStatus(ends.map((end_date) => ({ end_date })), today);

  it("is unknown without an end date, and never guessed", () => {
    expect(status()).toEqual({ state: "unknown" });
    expect(status(null)).toEqual({ state: "unknown" });
  });
  it("still covers the last day", () => {
    expect(status("2026-12-25")).toMatchObject({ state: "expiring", daysLeft: 0 });
    expect(status("2026-12-24")).toMatchObject({ state: "expired", daysLeft: -1 });
  });
  it("turns to ending soon at 30 days", () => {
    expect(status("2027-01-24").state).toBe("expiring");
    expect(status("2027-01-25").state).toBe("active");
  });
  it("lasts as long as the longest warranty", () => {
    expect(status("2025-01-01", "2028-01-01", null)).toMatchObject({ state: "active", endDate: "2028-01-01" });
  });
});

describe("asset form", () => {
  it("needs only a category, name and brand", () => {
    const result = checkAsset(basics, today);
    expect(result).toMatchObject({ ok: true, asset: { name: "Bedroom AC", brand: "LG", serial_number: null, purchase_price: null } });
    expect(checkAsset({ ...emptyAsset, name: "  " }, today)).toEqual({
      ok: false, problems: { category_id: "category_required", name: "required", brand: "required" },
    });
  });
  it.each([
    [{ purchase_date: "2026-12-26" }, { purchase_date: "date_in_future" }],
    [{ purchase_date: "2026-02-30" }, { purchase_date: "date_invalid" }],
    [{ purchase_date: "0204-01-01" }, { purchase_date: "date_invalid" }],
    [{ warranty_start: "2026-05-01", warranty_end: "2026-04-01" }, { warranty_end: "ends_before_start" }],
    [{ purchase_date: "2026-05-01", warranty_end: "2026-04-01" }, { warranty_end: "ends_before_purchase" }],
    [{ purchase_price: "-5" }, { purchase_price: "price_invalid" }],
    [{ condition: "broken" }, { condition: "choice_invalid" }],
    [{ name: "x".repeat(161) }, { name: "too_long" }],
  ])("refuses %o", (change, problems) => {
    expect(checkAsset({ ...basics, ...change }, today)).toEqual({ ok: false, problems });
  });
  it("reads rupees the way people write them", () => {
    expect(["1,24,990", "₹ 38,490.50", "0", "12.345", "abc", "1e5"].map(parseRupees)).toEqual([124990, 38490.5, 0, null, null, null]);
  });
});

describe("search and filters", () => {
  const asset = (name: string, more: Partial<FilterableAsset> = {}): FilterableAsset => ({
    name, brand: "LG", modelNumber: null, serialNumber: null, category: { slug: "other", name: "Other household assets" },
    warranty: { state: "unknown" }, purchaseDate: null, lastServiceDate: null, nextDueDate: null, createdAt: "2026-01-01", ...more,
  });
  const all = [
    asset("Bedroom AC", { serialNumber: "SN-42", category: { slug: "air-conditioners", name: "Air conditioners" }, warranty: { state: "active", endDate: "2028-01-01" } }),
    asset("Fridge", { brand: "Samsung", warranty: { state: "expired", endDate: "2020-01-01" }, createdAt: "2026-02-01" }),
    asset("Almirah", { warranty: { state: "expiring", endDate: "2027-01-01" } }),
  ];
  const names = (change: object) => filterAssets(all, { ...readFilters({}), ...change }).map((item) => item.name);

  it("matches every word in any field and order", () => {
    expect(names({ q: "lg bedroom" })).toEqual(["Bedroom AC"]);
    expect(names({ q: "sn-42" })).toEqual(["Bedroom AC"]);
    expect(names({ q: "conditioner" })).toEqual(["Bedroom AC"]);
    expect(names({ q: "samsung bedroom" })).toEqual([]);
  });
  it("filters and sorts", () => {
    expect(names({ warranty: "expired" })).toEqual(["Fridge"]);
    expect(names({ category: "air-conditioners" })).toEqual(["Bedroom AC"]);
    expect(names({})[0]).toBe("Fridge");
    expect(names({ sort: "name" })).toEqual(["Almirah", "Bedroom AC", "Fridge"]);
    expect(names({ sort: "warranty" })).toEqual(["Almirah", "Bedroom AC", "Fridge"]);
  });
  it("finds a code typed without its dashes", () => {
    expect(names({ q: "sn42" })).toEqual(["Bedroom AC"]);
    expect(names({ q: "S N-4 2" })).toEqual(["Bedroom AC"]);
    expect(names({ q: "---" })).toEqual([]);
  });
  it("filters by year, service and when it was added", () => {
    const today = "2026-06-30";
    const list = [
      asset("New", { purchaseDate: "2026-06-01", createdAt: "2026-06-20T10:00:00Z" }),
      asset("Serviced", { purchaseDate: "2024-02-01", lastServiceDate: "2026-01-01", nextDueDate: "2026-07-20" }),
      asset("Neglected", { lastServiceDate: "2024-01-01", nextDueDate: "2026-12-01" }),
      asset("Overdue", { nextDueDate: "2026-06-01" }),
    ];
    const found = (change: object) => filterAssets(list, { ...readFilters({}), sort: "name", ...change }, today).map((item) => item.name);
    expect(found({ year: "2024" })).toEqual(["Serviced"]);
    expect(found({ year: "none" })).toEqual(["Neglected", "Overdue"]);
    expect(found({ service: "due" })).toEqual(["Overdue", "Serviced"]);
    expect(found({ service: "recent" })).toEqual(["Serviced"]);
    expect(found({ service: "older" })).toEqual(["Neglected"]);
    expect(found({ service: "never" })).toEqual(["New", "Overdue"]);
    expect(found({ added: "30" })).toEqual(["New"]);
  });
  it("survives a trip through the address bar and ignores nonsense", () => {
    const filters = readFilters({ q: "ac", warranty: "expired", sort: "name", category: "geysers", year: "2024", service: "due", added: "30" });
    expect(readFilters(Object.fromEntries(new URLSearchParams(filtersToQuery(filters))))).toEqual(filters);
    expect(filtersToQuery(readFilters({ warranty: "maybe", sort: "x", year: "24", service: "soon", added: "7", category: "a b", q: ["a", "b"] }))).toBe("");
  });
});

describe("file addresses", () => {
  const home = "22222222-2222-4222-8222-222222222222";
  it("accepts only what this household could have uploaded", () => {
    const path = newFilePath("documents", home, "application/pdf");
    expect(isOwnFilePath("documents", home, path)).toBe(true);
    expect(isOwnFilePath("asset-images", home, path)).toBe(false);
    expect(isOwnFilePath("documents", "other", path)).toBe(false);
    expect(isOwnFilePath("documents", home, `${home}/../x.pdf`)).toBe(false);
    expect(isOwnFilePath("documents", home, null)).toBe(false);
  });
  it("cleans up file names", () => {
    expect(cleanFileName("bill\u202Efdp.exe")).toBe("bill fdp.exe");
    expect(cleanFileName(" ")).toBe("Bill");
    expect(cleanFileName(`${"a".repeat(300)}.pdf`).length).toBeLessThanOrEqual(255);
  });
});
