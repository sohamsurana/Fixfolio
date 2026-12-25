import type { AssetSummary } from "@/lib/assets/data";
import { daysBetween, lastMonths } from "@/lib/dates";

/** How far ahead the dashboard looks. */
export const LOOK_AHEAD_DAYS = 90;

export type SpendRecord = { service_date: string; service_type: string; total_amount: number };
export type Bar = { key: string; label: string; value: number };

const add = (totals: Map<string, number>, key: string, amount: number) =>
  // Whole paise, so that long lists of decimals add up exactly.
  totals.set(key, (totals.get(key) ?? 0) + Math.round(amount * 100));
const rupees = (paise: number | undefined) => (paise ?? 0) / 100;

export function totalSpend(records: SpendRecord[]) {
  return rupees(records.reduce((sum, record) => sum + Math.round(record.total_amount * 100), 0));
}

/** One entry for each of the last 12 months, including the months with nothing spent. */
export function monthlySpend(records: SpendRecord[], today: string) {
  const totals = new Map<string, number>();
  for (const record of records) add(totals, record.service_date.slice(0, 7), record.total_amount);
  return lastMonths(today, 12).map((month) => ({ month, amount: rupees(totals.get(month)) }));
}

const largestFirst = (a: Bar, b: Bar) => b.value - a.value || a.label.localeCompare(b.label);

export function spendByType(records: SpendRecord[], labels: Record<string, string>): Bar[] {
  const totals = new Map<string, number>();
  for (const record of records) add(totals, record.service_type, record.total_amount);
  return [...totals]
    .filter(([, paise]) => paise > 0)
    .map(([key, paise]) => ({ key, label: labels[key] ?? key, value: rupees(paise) }))
    .sort(largestFirst);
}

export function countByCategory(assets: Pick<AssetSummary, "category">[]): Bar[] {
  const bars = new Map<string, Bar>();
  for (const { category } of assets) {
    const bar = bars.get(category.slug) ?? { key: category.slug, label: category.name, value: 0 };
    bars.set(category.slug, { ...bar, value: bar.value + 1 });
  }
  return [...bars.values()].sort(largestFirst);
}

export type UpcomingItem = { id: string; kind: "warranty" | "maintenance"; assetId: string; title: string; assetName: string; date: string; daysLeft: number };

/** Warranties about to end and open maintenance reminders, soonest first. Overdue reminders stay on the list. */
export function upcomingItems(
  assets: Pick<AssetSummary, "id" | "name" | "warranty">[],
  reminders: { id: string; asset_id: string; title: string; due_date: string }[],
  today: string,
  warrantyTitle: string,
): UpcomingItem[] {
  const names = new Map(assets.map((asset) => [asset.id, asset.name]));
  const items: UpcomingItem[] = [];
  for (const { id, name, warranty } of assets) {
    if (warranty.state === "unknown" || warranty.daysLeft < 0 || warranty.daysLeft > LOOK_AHEAD_DAYS) continue;
    items.push({ id: `warranty-${id}`, kind: "warranty", assetId: id, assetName: name, title: warrantyTitle, date: warranty.endDate, daysLeft: warranty.daysLeft });
  }
  for (const reminder of reminders) {
    const daysLeft = daysBetween(today, reminder.due_date);
    if (daysLeft > LOOK_AHEAD_DAYS) continue;
    items.push({ id: reminder.id, kind: "maintenance", assetId: reminder.asset_id, assetName: names.get(reminder.asset_id) ?? "", title: reminder.title, date: reminder.due_date, daysLeft });
  }
  return items.sort((a, b) => a.daysLeft - b.daysLeft);
}
