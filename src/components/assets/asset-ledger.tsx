import { EntryStatus } from "@/components/records/entry-status";
import type { Messages } from "@/i18n";
import type { AssetDetail } from "@/lib/assets/data";
import { formatDate, formatINR } from "@/lib/format";

type T = Pick<Messages["app"], "asset" | "serviceTypes" | "service">;
type Entry = { id: string; date: string | null; text: string; detail?: string | null; amount: number | null; status?: string; counted: boolean };

/** The purchase and every service, set out like a passbook with a running total. */
export function AssetLedger({ asset, t }: { asset: AssetDetail; t: T }) {
  const { asset: a, serviceTypes } = t;
  const entries: Entry[] = [];
  if (asset.purchase_date || asset.purchase_price !== null) {
    entries.push({ id: "purchase", date: asset.purchase_date, text: a.bought, detail: asset.seller_name, amount: asset.purchase_price, counted: true });
  }
  for (const record of asset.service_records) {
    entries.push({
      id: record.id,
      date: record.service_date,
      text: record.description || serviceTypes[record.service_type as keyof typeof serviceTypes] || record.service_type,
      detail: record.provider_name,
      amount: record.total_amount,
      status: record.approval_status,
      counted: record.approval_status === "not_required" || record.approval_status === "approved",
    });
  }
  // Adding up whole paise keeps the running total exact.
  const totals = entries.reduce<number[]>((sums, entry) => [...sums, (sums.at(-1) ?? 0) + (entry.counted ? Math.round((entry.amount ?? 0) * 100) : 0)], []);

  return (
    <>
      <table className="w-full text-left text-[0.9375rem] tabular-nums">
        <thead className="text-sm text-muted-foreground">
          <tr className="border-b border-slate-300">
            <th className="py-2 pr-3 font-normal">{a.date}</th>
            <th className="py-2 pr-3 font-normal">{a.particulars}</th>
            <th className="py-2 text-right font-normal">{a.amount}</th>
            <th className="hidden py-2 pl-6 text-right font-normal sm:table-cell">{a.total}</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {entries.map((entry, index) => (
            <tr key={entry.id} className="align-top">
              <td className="whitespace-nowrap py-3 pr-3 text-muted-foreground">{entry.date ? formatDate(entry.date) : a.noDate}</td>
              <td className="py-3 pr-3 [overflow-wrap:anywhere]">
                {entry.text}
                {entry.detail && <span className="block text-sm text-muted-foreground">{entry.detail}</span>}
                {entry.status && <EntryStatus status={entry.status} labels={t.service.statuses} />}
              </td>
              <td className="py-3 text-right">{entry.amount === null ? <span className="text-muted-foreground">{a.priceUnknown}</span> : formatINR(entry.amount)}</td>
              <td className="hidden py-3 pl-6 text-right text-muted-foreground sm:table-cell">{formatINR(totals[index] / 100)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="flex items-baseline justify-between gap-4 border-t border-slate-300 pt-3">
        <span className="text-[0.9375rem]">{a.totalSpent}</span>
        <span className="text-lg font-semibold">{formatINR((totals.at(-1) ?? 0) / 100)}</span>
      </p>
    </>
  );
}
