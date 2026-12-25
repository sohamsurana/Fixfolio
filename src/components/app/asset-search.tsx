"use client";

import { Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CategoryIcon } from "@/components/assets/category-icon";
import { WarrantyBadge } from "@/components/assets/warranty-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fill, plural, type Messages } from "@/i18n";
import type { AssetSummary } from "@/lib/assets/data";
import { filterAssets, noFilters } from "@/lib/assets/filter";
import { cn } from "@/lib/utils";

const SHOWN = 8;
const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/** Finds any asset from any page. Everything loads once when it opens, so results keep up with typing. */
export function AssetSearch({ t, warranty, shortcut = false, className }: {
  t: Messages["app"]["search"];
  warranty: Messages["app"]["warranty"];
  /** The wide version in the sidebar, which also listens for the keyboard shortcut. */
  shortcut?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [assets, setAssets] = useState<AssetSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const response = await fetch("/assets/search");
      // A session that has ended is sent to the login page, which isn't a list.
      if (!response.ok || response.redirected) throw new Error();
      setAssets(await response.json());
    } catch {
      setFailed(true);
    }
  }, []);

  const change = useCallback((next: boolean) => {
    setOpen(next);
    if (!next) return;
    setQuery("");
    setActive(0);
    void load();
  }, [load]);

  useEffect(() => {
    if (!shortcut) return;
    function onKey(event: KeyboardEvent) {
      const wanted = (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !isTyping(event.target));
      // An open dialog keeps the keyboard to itself.
      if (!wanted || document.querySelector("[role=dialog], [role=alertdialog]")) return;
      event.preventDefault();
      change(true);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut, change]);

  const text = query.trim();
  const matches = useMemo(() => filterAssets(assets ?? [], { ...noFilters, q: query }), [assets, query]);
  const results = matches.slice(0, SHOWN);

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    // Enter also accepts a word that a Hindi or Tamil keyboard is still composing.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && results[active]) {
      event.preventDefault();
      go(`/assets/${results[active].id}`);
    }
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!step || results.length === 0) return;
    event.preventDefault();
    const next = (active + step + results.length) % results.length;
    setActive(next);
    list.current?.children[next]?.scrollIntoView({ block: "nearest" });
  }

  return (
    <Dialog.Root open={open} onOpenChange={change}>
      <Dialog.Trigger asChild>
        {shortcut ? (
          <button type="button" className={cn("flex h-11 items-center gap-2.5 rounded-lg border border-input bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-slate-400 hover:text-foreground", className)}>
            <Search className="size-4" aria-hidden />{t.open}<kbd aria-hidden className="ml-auto rounded border bg-muted px-1.5 font-sans text-xs">/</kbd>
          </button>
        ) : (
          <Button variant="ghost" size="icon" aria-label={t.open} className={className}><Search className="size-5!" aria-hidden /></Button>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/40" />
        {/* No motion: it is opened many times a day, mostly from the keyboard. */}
        <Dialog.Content aria-describedby={undefined} className="fixed inset-x-0 top-0 z-50 flex max-h-dvh flex-col overflow-hidden bg-card shadow-xl outline-none sm:inset-x-auto sm:left-1/2 sm:top-[12vh] sm:max-h-[70vh] sm:w-[min(36rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:rounded-xl">
          <Dialog.Title className="sr-only">{t.label}</Dialog.Title>
          <div className="flex items-center border-b pl-4 pr-1.5">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              role="combobox" aria-label={t.label} aria-expanded={results.length > 0} aria-controls="search-results"
              aria-activedescendant={results[active] ? `search-${results[active].id}` : undefined} aria-autocomplete="list"
              value={query} maxLength={100} placeholder={t.placeholder} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
              onChange={(event) => { setQuery(event.target.value); setActive(0); }}
              onKeyDown={onKeyDown}
              className="h-14 min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground"
            />
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label={t.close}><X className="size-5!" aria-hidden /></Button></Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
            {failed ? (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm"><p>{t.failed}</p><Button variant="outline" size="sm" onClick={() => void load()}>{t.retry}</Button></div>
            ) : !assets ? (
              <div role="status" className="space-y-2 p-2"><span className="sr-only">{t.loading}</span>{[0, 1, 2].map((row) => <Skeleton key={row} className="h-12" />)}</div>
            ) : (
              <>
                <p role="status" className="px-3 pb-1.5 pt-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">
                  {assets.length === 0 ? t.empty : !text ? t.recent : matches.length > 0 ? plural(t.results, matches.length) : fill(t.none, { text })}
                </p>
                {text && matches.length === 0 && assets.length > 0 && <p className="px-3 pb-3 text-sm text-muted-foreground">{t.noneHint}</p>}
                <ul ref={list} id="search-results" role="listbox" aria-label={t.label}>
                  {results.map((asset, index) => (
                    <li
                      key={asset.id} id={`search-${asset.id}`} role="option" aria-selected={index === active}
                      onPointerMove={() => setActive(index)} onClick={() => go(`/assets/${asset.id}`)}
                      className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 aria-selected:bg-accent"
                    >
                      <CategoryIcon slug={asset.category.slug} className="size-5 shrink-0 text-slate-500" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{asset.name}</span>
                        <span className="block truncate text-sm text-muted-foreground">{[asset.brand, asset.modelNumber, asset.serialNumber].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className="hidden sm:block"><WarrantyBadge state={asset.warranty.state} t={warranty} /></span>
                    </li>
                  ))}
                </ul>
                {text && matches.length > 0 && (
                  <Link href={`/assets?q=${encodeURIComponent(text)}`} onClick={() => setOpen(false)} className="mt-1 block rounded-lg px-3 py-2.5 text-sm font-medium text-brand hover:underline">{t.all}</Link>
                )}
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
