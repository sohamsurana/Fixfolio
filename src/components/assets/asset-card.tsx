import Link from "next/link";
import { fill, type Messages } from "@/i18n";
import type { AssetSummary } from "@/lib/assets/data";
import { formatDate } from "@/lib/format";
import { AssetPhoto } from "./asset-photo";
import { WarrantyBadge } from "./warranty-badge";

export type CardLabels = { warranty: Messages["app"]["warranty"]; assets: Messages["app"]["assets"] };

export function AssetCard({ asset, t }: { asset: AssetSummary; t: CardLabels }) {
  return (
    <Link
      href={`/assets/${asset.id}`}
      className="flex h-full gap-4 rounded-xl border bg-card p-3.5 transition-[border-color,transform] duration-150 ease-out hover:border-slate-400 active:scale-[0.99]"
    >
      <AssetPhoto url={asset.imageUrl} slug={asset.category.slug} className="size-20" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="line-clamp-2 font-semibold leading-snug [overflow-wrap:anywhere]">{asset.name}</span>
        <span className="mt-0.5 truncate text-sm text-muted-foreground">
          {[asset.brand, asset.modelNumber].filter(Boolean).join(" · ")}
        </span>
        <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2.5 text-xs text-muted-foreground">
          <WarrantyBadge state={asset.warranty.state} t={t.warranty} />
          <span className="tabular-nums">
            {asset.lastServiceDate ? fill(t.assets.lastService, { date: formatDate(asset.lastServiceDate) }) : t.assets.noService}
          </span>
        </span>
      </span>
    </Link>
  );
}
