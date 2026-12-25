import { warrantyStates, type WarrantyState } from "./warranty";

export const assetSorts = ["recent", "name", "warranty"] as const;
export type AssetSort = (typeof assetSorts)[number];
export type AssetFilters = { q: string; category: string; warranty: WarrantyState | ""; sort: AssetSort };

export type FilterableAsset = {
  name: string;
  brand: string;
  modelNumber: string | null;
  serialNumber: string | null;
  category: { slug: string; name: string };
  warranty: { state: WarrantyState; endDate?: string };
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
    sort: oneOf(assetSorts, text("sort")) ?? "recent",
  };
}

export function filtersToQuery(filters: AssetFilters) {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.category) params.set("category", filters.category);
  if (filters.warranty) params.set("warranty", filters.warranty);
  if (filters.sort !== "recent") params.set("sort", filters.sort);
  return params.toString();
}

/** Every word must appear somewhere, in any order: "lg bedroom" finds the LG AC called Bedroom AC. */
export function filterAssets<T extends FilterableAsset>(assets: T[], filters: AssetFilters): T[] {
  const words = filters.q.toLocaleLowerCase("en-IN").split(/\s+/).filter(Boolean);
  const matches = assets.filter((asset) => {
    if (filters.category && asset.category.slug !== filters.category) return false;
    if (filters.warranty && asset.warranty.state !== filters.warranty) return false;
    const text = [asset.name, asset.brand, asset.modelNumber, asset.serialNumber, asset.category.name]
      .filter(Boolean).join(" ").toLocaleLowerCase("en-IN");
    return words.every((word) => text.includes(word));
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
