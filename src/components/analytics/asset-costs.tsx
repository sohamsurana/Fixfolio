import Link from "next/link";
import type { Messages } from "@/i18n";
import { formatINR } from "@/lib/format";

type AssetCost = { id: string; name: string; purchase: number; service: number; total: number };
const SHOWN = 8;

/** One bar for each asset: what it cost to buy, then what it has cost to look after. */
export function AssetCosts({ assets, t }: { assets: AssetCost[]; t: Messages["app"]["analytics"] }) {
  const max = Math.max(...assets.map((asset) => asset.total));
  const parts = [{ key: "purchase", label: t.bought, color: "bg-chart-1" }, { key: "service", label: t.serviced, color: "bg-chart-2" }] as const;
  return (
    <>
      <ul className="mb-4 flex gap-5 text-sm text-slate-600">
        {parts.map(({ key, label, color }) => <li key={key} className="flex items-center gap-2"><span className={`size-2.5 rounded-sm ${color}`} aria-hidden />{label}</li>)}
      </ul>
      <ul className="space-y-3.5">
        {assets.slice(0, SHOWN).map((asset) => (
          <li key={asset.id} className="text-sm">
            <div className="flex items-baseline justify-between gap-4">
              <Link href={`/assets/${asset.id}`} className="min-w-0 truncate hover:underline">{asset.name}</Link>
              <span className="font-medium tabular-nums">{formatINR(asset.total)}</span>
            </div>
            <div className="mt-1.5 flex h-2 gap-0.5" style={{ width: `${Math.max(1, (asset.total / max) * 100)}%` }}>
              {parts.filter(({ key }) => asset[key] > 0).map(({ key, label, color }) => (
                <span key={key} title={`${label}: ${formatINR(asset[key])}`} className={`min-w-1 last:rounded-r-[4px] ${color}`} style={{ flexGrow: asset[key], flexBasis: 0 }}>
                  <span className="sr-only">{label}: {formatINR(asset[key])}</span>
                </span>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <CostTable
        label={t.showTable}
        head={[t.asset, t.bought, t.serviced, t.total]}
        rows={assets.map((asset) => [asset.name, asset.purchase, asset.service, asset.total])}
      />
    </>
  );
}

export function CostTable({ label, head, rows }: { label: string; head: string[]; rows: [string, ...number[]][] }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="w-fit py-1.5 text-muted-foreground hover:text-foreground">{label}</summary>
      <div className="overflow-x-auto" tabIndex={0} role="group" aria-label={label}>
        <table className="mt-1 w-full tabular-nums">
          <thead className="text-muted-foreground"><tr className="border-b">{head.map((title, index) => <th key={title} scope="col" className={`py-1.5 font-normal ${index ? "pl-4 text-right" : "text-left"}`}>{title}</th>)}</tr></thead>
          <tbody className="divide-y">
            {rows.map(([name, ...amounts], row) => (
              <tr key={row}><th scope="row" className="min-w-28 py-1.5 text-left font-normal [overflow-wrap:anywhere]">{name}</th>{amounts.map((amount, index) => <td key={index} className="whitespace-nowrap py-1.5 pl-4 text-right">{formatINR(amount)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
