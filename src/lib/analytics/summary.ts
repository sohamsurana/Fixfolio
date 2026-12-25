import { addDays } from "@/lib/dates";

export type CostAsset = { id: string; name: string; category: { slug: string; name: string }; purchase_date: string | null; purchase_price: number | null };
export type CostRecord = {
  asset_id: string; service_date: string; service_type: string;
  labour_charges: number; parts_cost: number; other_charges: number; total_amount: number;
};
export type CostReminder = { id: string; asset_id: string; title: string; due_date: string; estimated_cost: number | null };
export type CostFilters = { year: string; category: string };

export const UPCOMING_DAYS = 365;

export function readCostFilters(params: Record<string, string | string[] | undefined>): CostFilters {
  const { year, category } = params;
  return {
    year: typeof year === "string" && /^\d{4}$/.test(year) ? year : "",
    category: typeof category === "string" && /^[a-z-]{1,60}$/.test(category) ? category : "",
  };
}

// Whole paise, so that long lists of decimals add up exactly.
const paise = (rupees: number) => Math.round(rupees * 100);
const sum = <T>(items: T[], amount: (item: T) => number) => items.reduce((total, item) => total + paise(amount(item)), 0) / 100;

/** Adds up saved amounts only. Whatever has no price or date is counted apart, never guessed. */
export function summariseCosts(
  data: { assets: CostAsset[]; records: CostRecord[]; reminders: CostReminder[] },
  filters: CostFilters,
  today: string,
) {
  const assets = data.assets.filter((asset) => !filters.category || asset.category.slug === filters.category);
  const names = new Map(assets.map((asset) => [asset.id, asset.name]));
  const allRecords = data.records.filter((record) => names.has(record.asset_id));
  const records = allRecords.filter((record) => record.service_date.startsWith(filters.year));

  const priced = assets.filter((asset) => asset.purchase_price !== null);
  const bought = priced.filter((asset) => !filters.year || asset.purchase_date?.startsWith(filters.year));
  const purchases = sum(bought, (asset) => asset.purchase_price!);
  const service = sum(records, (record) => record.total_amount);
  const paid = records.filter((record) => record.total_amount > 0);

  const boughtIds = new Set(bought.map((asset) => asset.id));
  const byAsset = assets
    .map((asset) => {
      const purchase = boughtIds.has(asset.id) ? asset.purchase_price! : 0;
      const spent = sum(records.filter((record) => record.asset_id === asset.id), (record) => record.total_amount);
      return { id: asset.id, name: asset.name, purchase, service: spent, total: (paise(purchase) + paise(spent)) / 100 };
    })
    .filter((asset) => asset.total > 0)
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

  const serviceYears = allRecords.filter((record) => record.total_amount > 0).map((record) => Number(record.service_date.slice(0, 4)));
  const newest = Math.max(...serviceYears);
  // Years with nothing spent stay in, or the gap between two bars would mislead.
  const byYear = serviceYears.length === 0 ? [] : Array.from({ length: newest - Math.min(...serviceYears) + 1 }, (_, index) => {
    const year = String(newest - index);
    const inYear = allRecords.filter((record) => record.service_date.startsWith(year));
    return {
      year,
      labour: sum(inYear, (record) => record.labour_charges),
      parts: sum(inYear, (record) => record.parts_cost),
      other: sum(inYear, (record) => record.other_charges),
      total: sum(inYear, (record) => record.total_amount),
    };
  });

  const due = data.reminders
    .filter((reminder) => names.has(reminder.asset_id) && reminder.due_date <= addDays(today, UPCOMING_DAYS))
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const expected = due.filter((reminder) => (reminder.estimated_cost ?? 0) > 0);

  return {
    purchases: { total: purchases, count: bought.length },
    service: { total: service, count: records.length },
    total: (paise(purchases) + paise(service)) / 100,
    average: paid.length > 0 ? { amount: Math.round(paise(service) / paid.length) / 100, count: paid.length } : null,
    unpriced: assets.length - priced.length,
    undated: priced.filter((asset) => !asset.purchase_date).length,
    records,
    byAsset,
    byYear,
    upcoming: {
      total: sum(expected, (reminder) => reminder.estimated_cost!),
      items: expected.map((reminder) => ({ ...reminder, assetName: names.get(reminder.asset_id)! })),
      missing: due.length - expected.length,
    },
  };
}

/** Every year that has a purchase or a service, newest first. */
export function costYears({ assets, records }: { assets: CostAsset[]; records: CostRecord[] }) {
  const years = [
    ...assets.flatMap((asset) => (asset.purchase_price !== null && asset.purchase_date ? [asset.purchase_date] : [])),
    ...records.map((record) => record.service_date),
  ].map((date) => date.slice(0, 4));
  return [...new Set(years)].sort().reverse();
}
