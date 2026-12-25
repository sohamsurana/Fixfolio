import { addDays, todayInIndia } from "@/lib/dates";
import { warrantyStates, type WarrantyState } from "./warranty";

export const assetSorts = ["recent", "name", "warranty"] as const;
export type AssetSort = (typeof assetSorts)[number];
export const serviceStates = ["due", "recent", "older", "never"] as const;
export type ServiceState = (typeof serviceStates)[number];
export const RECENT_DAYS = 30;
/** How close a reminder must be for its asset to count as due for service. */
export const DUE_SOON_DAYS = 30;

export type AssetFilters = {
  q: string;
  category: string;
  warranty: WarrantyState | "";
  /** A year such as "2024", or "none" for assets with no purchase date. */
  year: string;
  service: ServiceState | "";
  /** "30" for the last 30 days. */
  added: "30" | "";
  sort: AssetSort;
};
export const noFilters: AssetFilters = { q: "", category: "", warranty: "", year: "", service: "", added: "", sort: "recent" };

export type FilterableAsset = {
  name: string;
  brand: string;
  modelNumber: string | null;
  serialNumber: string | null;
  category: { slug: string; name: string };
  warranty: { state: WarrantyState; endDate?: string };
  purchaseDate: string | null;
  lastServiceDate: string | null;
  nextDueDate: string | null;
  createdAt: string;
};

const oneOf = <T extends string>(allowed: readonly T[], value: string | null | undefined) =>
  allowed.find((item) => item === value);

/** Reads filters from the address bar and ignores anything it does not know. */
export function readFilters(params: Record<string, string | string[] | undefined>): AssetFilters {
  const text = (key: string) => (typeof params[key] === "string" ? params[key] : "");
  return {
    q: text("q").slice(0, 100),
    category: /^[a-z0-9-]+$/.test(text("category")) ? text("category") : "",
    warranty: oneOf(warrantyStates, text("warranty")) ?? "",
    year: /^(\d{4}|none)$/.test(text("year")) ? text("year") : "",
    service: oneOf(serviceStates, text("service")) ?? "",
    added: oneOf(["30"] as const, text("added")) ?? "",
    sort: oneOf(assetSorts, text("sort")) ?? "recent",
  };
}

export function filtersToQuery(filters: AssetFilters) {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.category) params.set("category", filters.category);
  if (filters.warranty) params.set("warranty", filters.warranty);
  if (filters.year) params.set("year", filters.year);
  if (filters.service) params.set("service", filters.service);
  if (filters.added) params.set("added", filters.added);
  if (filters.sort !== "recent") params.set("sort", filters.sort);
  return params.toString();
}

/** One year back, so that a yearly service done on time never counts as old. */
function hasServiceState(asset: FilterableAsset, state: ServiceState, today: string) {
  if (state === "due") return asset.nextDueDate !== null && asset.nextDueDate <= addDays(today, DUE_SOON_DAYS);
  if (state === "never") return asset.lastServiceDate === null;
  if (asset.lastServiceDate === null) return false;
  return (asset.lastServiceDate >= addDays(today, -365)) === (state === "recent");
}

const plain = (text: string) => text.toLocaleLowerCase("en-IN");
/** Codes are copied with and without their dashes and spaces, so those don't count. */
const bare = (text: string) => plain(text).replace(/[\s\-_/.]+/g, "");

/** Every word must appear somewhere, in any order: "lg bedroom" finds the LG AC called Bedroom AC. */
export function filterAssets<T extends FilterableAsset>(assets: T[], filters: AssetFilters, today: string = todayInIndia()): T[] {
  const words = plain(filters.q).split(/\s+/).filter(Boolean);
  const code = bare(filters.q);
  const matches = assets.filter((asset) => {
    if (filters.category && asset.category.slug !== filters.category) return false;
    if (filters.warranty && asset.warranty.state !== filters.warranty) return false;
    if (filters.year && (asset.purchaseDate?.slice(0, 4) ?? "none") !== filters.year) return false;
    if (filters.service && !hasServiceState(asset, filters.service, today)) return false;
    if (filters.added && todayInIndia(new Date(asset.createdAt)) < addDays(today, -RECENT_DAYS)) return false;
    const text = plain([asset.name, asset.brand, asset.modelNumber, asset.serialNumber, asset.category.name]
      .filter(Boolean).join(" "));
    return words.every((word) => text.includes(word))
      || (code.length > 2 && [asset.modelNumber, asset.serialNumber].some((value) => value && bare(value).includes(code)));
  });
  return matches.sort((a, b) => {
    if (filters.sort === "name") return a.name.localeCompare(b.name, "en-IN");
    if (filters.sort === "warranty") {
      // Soonest end date first. Ended ones follow, then those with no date.
      const rank = { expiring: 0, active: 0, expired: 1, unknown: 2 };
      const byRank = rank[a.warranty.state] - rank[b.warranty.state];
      if (byRank) return byRank;
      const order = (a.warranty.endDate ?? "").localeCompare(b.warranty.endDate ?? "");
      if (order) return a.warranty.state === "expired" ? -order : order;
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}
