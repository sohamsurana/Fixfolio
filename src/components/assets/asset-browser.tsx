"use client";

import { Search, X } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { fill } from "@/i18n";
import type { AssetSummary } from "@/lib/assets/data";
import { assetSorts, filterAssets, filtersToQuery, type AssetFilters, type AssetSort } from "@/lib/assets/filter";
import { warrantyStates, type WarrantyState } from "@/lib/assets/warranty";
import { AssetCard, type CardLabels } from "./asset-card";

const noFilters: AssetFilters = { q: "", category: "", warranty: "", sort: "recent" };

/** Filters in the browser, so results follow each keystroke even on a slow connection. */
export function AssetBrowser({ assets, initial, t }: { assets: AssetSummary[]; initial: AssetFilters; t: CardLabels }) {
  const [filters, setFilters] = useState(initial);
  const deferred = useDeferredValue(filters);
  const shown = useMemo(() => filterAssets(assets, deferred), [assets, deferred]);
  const categories = useMemo(() => {
    const found = new Map(assets.map(({ category }) => [category.slug, category.name]));
    return [...found].sort((a, b) => a[1].localeCompare(b[1]));
  }, [assets]);
  const set = (change: Partial<AssetFilters>) => setFilters((current) => ({ ...current, ...change }));

  // Keeps the address in step, so a refresh, the back button or a bookmark returns to the same list.
  useEffect(() => {
    const timer = setTimeout(() => {
      const query = filtersToQuery(filters);
      if (query !== window.location.search.slice(1)) {
        window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [filters]);

  return (
    <>
      <div role="search" className="grid grid-cols-2 gap-2.5 md:grid-cols-[minmax(0,1fr)_12rem_11rem_12rem]">
        <div className="relative col-span-2 md:col-span-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label={t.assets.searchLabel}
            placeholder={t.assets.search}
            value={filters.q}
            maxLength={100}
            enterKeyHint="search"
            autoCorrect="off"
            onChange={(event) => set({ q: event.target.value })}
            className="truncate pl-9 pr-11 [&::-webkit-search-cancel-button]:hidden"
          />
          {filters.q && (
            <button type="button" aria-label={t.assets.clearSearch} onClick={() => set({ q: "" })} className="absolute right-0 top-0 grid size-11 place-items-center rounded-lg text-muted-foreground hover:text-foreground">
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>
        <Select aria-label={t.assets.category} value={filters.category} onChange={(event) => set({ category: event.target.value })}>
          <option value="">{t.assets.allCategories}</option>
          {categories.map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
        </Select>
        <Select aria-label={t.assets.warranty} value={filters.warranty} onChange={(event) => set({ warranty: event.target.value as WarrantyState | "" })}>
          <option value="">{t.assets.anyWarranty}</option>
          {warrantyStates.map((state) => <option key={state} value={state}>{t.warranty[state]}</option>)}
        </Select>
        <div className="col-span-2 md:col-span-1">
          <Select aria-label={t.assets.sort} value={filters.sort} onChange={(event) => set({ sort: event.target.value as AssetSort })}>
            {assetSorts.map((sort) => <option key={sort} value={sort}>{t.assets.sorts[sort]}</option>)}
          </Select>
        </div>
      </div>

      <p role="status" className="my-4 text-sm tabular-nums text-muted-foreground">
        {fill(t.assets.showing, { shown: shown.length, total: assets.length })}
      </p>
      {shown.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((asset) => <li key={asset.id} className="min-w-0"><AssetCard asset={asset} t={t} /></li>)}
        </ul>
      ) : (
        <EmptyState icon={Search} title={t.assets.noMatchTitle} body={t.assets.noMatchBody}>
          <Button variant="outline" onClick={() => setFilters(noFilters)}>{t.assets.clearFilters}</Button>
        </EmptyState>
      )}
    </>
  );
}
