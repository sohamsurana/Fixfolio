"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { fill } from "@/i18n";
import type { AssetSummary } from "@/lib/assets/data";
import { assetSorts, filterAssets, filtersToQuery, noFilters, serviceStates, type AssetFilters, type AssetSort } from "@/lib/assets/filter";
import { warrantyStates } from "@/lib/assets/warranty";
import { cn } from "@/lib/utils";
import { AssetCard, type CardLabels } from "./asset-card";

type Choice = "category" | "warranty" | "year" | "service" | "added";

/** Filters in the browser, so results follow each keystroke even on a slow connection. */
export function AssetBrowser({ assets, initial, today, t }: { assets: AssetSummary[]; initial: AssetFilters; today: string; t: CardLabels }) {
  const [filters, setFilters] = useState(initial);
  const [open, setOpen] = useState(false);
  const deferred = useDeferredValue(filters);
  const shown = useMemo(() => filterAssets(assets, deferred, today), [assets, deferred, today]);
  const a = t.assets;
  const choices = useMemo((): { name: Choice; label: string; all: string; options: [string, string][] }[] => {
    const categories = new Map(assets.map(({ category }) => [category.slug, category.name]));
    const years = [...new Set(assets.map(({ purchaseDate }) => purchaseDate?.slice(0, 4) ?? "none"))].sort((x, y) => (x === "none" ? 1 : y === "none" ? -1 : y.localeCompare(x)));
    return [
      { name: "category", label: a.category, all: a.allCategories, options: [...categories].sort((x, y) => x[1].localeCompare(y[1])) },
      { name: "warranty", label: a.warranty, all: a.anyWarranty, options: warrantyStates.map((state) => [state, t.warranty[state]]) },
      { name: "year", label: a.year, all: a.anyYear, options: years.map((year) => [year, year === "none" ? a.noYear : year]) },
      { name: "service", label: a.service, all: a.anyService, options: serviceStates.map((state) => [state, a.services[state]]) },
      { name: "added", label: a.added, all: a.anyAdded, options: [["30", a.addedDays]] },
    ];
  }, [assets, a, t.warranty]);
  const set = (change: Partial<AssetFilters>) => setFilters((current) => ({ ...current, ...change }));
  const active = choices.filter(({ name }) => filters[name]).length;

  // Keeps the address in step, so a refresh, the back button or a bookmark returns to the same list.
  useEffect(() => {
    function update() {
      stop();
      const query = filtersToQuery(filters);
      if (query !== window.location.search.slice(1)) {
        window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
      }
    }
    // Changing the address while a link is opening would cancel the link, so a click brings the change forward.
    const timer = setTimeout(update, 250);
    document.addEventListener("click", update, { capture: true });
    function stop() {
      clearTimeout(timer);
      document.removeEventListener("click", update, { capture: true });
    }
    return stop;
  }, [filters]);

  return (
    <>
      <div role="search" className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="relative col-span-2 md:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              aria-label={a.searchLabel}
              placeholder={a.search}
              value={filters.q}
              maxLength={100}
              enterKeyHint="search"
              autoCorrect="off"
              onChange={(event) => set({ q: event.target.value })}
              className="truncate pl-9 pr-11 [&::-webkit-search-cancel-button]:hidden"
            />
            {filters.q && (
              <button type="button" aria-label={a.clearSearch} onClick={() => set({ q: "" })} className="absolute right-0 top-0 grid size-11 place-items-center rounded-lg text-muted-foreground hover:text-foreground">
                <X className="size-4" aria-hidden />
              </button>
            )}
          </div>
          <Button type="button" variant="outline" aria-expanded={open} aria-controls="asset-filters" onClick={() => setOpen(!open)} className="md:hidden">
            <SlidersHorizontal aria-hidden />{active > 0 ? fill(a.filtersOn, { count: active }) : a.filters}
          </Button>
          <Select aria-label={a.sort} value={filters.sort} onChange={(event) => set({ sort: event.target.value as AssetSort })}>
            {assetSorts.map((sort) => <option key={sort} value={sort}>{a.sorts[sort]}</option>)}
          </Select>
        </div>
        <div id="asset-filters" className={cn("grid-cols-2 gap-2.5 md:grid md:grid-cols-3 xl:grid-cols-5", open ? "grid" : "hidden")}>
          {choices.map(({ name, label, all, options }, index) => (
            <div key={name} className={index === 0 ? "max-md:col-span-2" : "min-w-0"}>
              <Select aria-label={label} value={filters[name]} onChange={(event) => set({ [name]: event.target.value })}>
                <option value="">{all}</option>
                {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </Select>
            </div>
          ))}
        </div>
      </div>

      <div className="my-2 flex min-h-11 items-center justify-between gap-4">
        <p role="status" className="text-sm tabular-nums text-muted-foreground">{fill(a.showing, { shown: shown.length, total: assets.length })}</p>
        {shown.length > 0 && (active > 0 || filters.q) && (
          <Button variant="ghost" size="sm" className="-mr-3" onClick={() => setFilters({ ...noFilters, sort: filters.sort })}>{a.clearFilters}</Button>
        )}
      </div>
      {shown.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((asset) => <li key={asset.id} className="min-w-0"><AssetCard asset={asset} t={t} /></li>)}
        </ul>
      ) : (
        <EmptyState icon={Search} title={a.noMatchTitle} body={a.noMatchBody}>
          <Button variant="outline" onClick={() => setFilters(noFilters)}>{a.clearFilters}</Button>
        </EmptyState>
      )}
    </>
  );
}
