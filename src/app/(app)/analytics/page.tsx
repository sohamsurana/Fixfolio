import { Plus, WalletCards } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AssetCosts, CostTable } from "@/components/analytics/asset-costs";
import { PageHeader } from "@/components/app/page-header";
import { BarList } from "@/components/dashboard/bar-list";
import { Panel } from "@/components/dashboard/panel";
import { UrlFilters } from "@/components/records/url-filters";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getMessages, plural } from "@/i18n";
import { getCosts } from "@/lib/analytics/data";
import { costYears, readCostFilters, summariseCosts } from "@/lib/analytics/summary";
import { spendByType } from "@/lib/dashboard/summary";
import { todayInIndia } from "@/lib/dates";
import { formatDate, formatINR } from "@/lib/format";

const { app } = getMessages();
const t = app.analytics;
export const metadata: Metadata = { title: t.title };

export default async function AnalyticsPage({ searchParams }: PageProps<"/analytics">) {
  const [data, params] = await Promise.all([getCosts(), searchParams]);
  const hasCosts = data.assets.some((asset) => asset.purchase_price !== null)
    || data.records.some((record) => record.total_amount > 0)
    || data.reminders.some((reminder) => reminder.estimated_cost !== null);
  if (!hasCosts) {
    return (
      <>
        <PageHeader title={t.title} />
        <EmptyState icon={WalletCards} title={t.emptyTitle} body={t.emptyBody} className="rounded-xl border bg-card p-5 sm:p-8">
          <Button asChild><Link href="/assets/new"><Plus aria-hidden />{app.assets.emptyAction}</Link></Button>
        </EmptyState>
      </>
    );
  }

  const filters = readCostFilters(params);
  const costs = summariseCosts(data, filters, todayInIndia());
  const categories = [...new Map(data.assets.map(({ category }) => [category.slug, category.name]))].sort((a, b) => a[1].localeCompare(b[1]));
  const types = spendByType(costs.records, app.serviceTypes);
  const stats = [
    { label: t.owned, value: formatINR(costs.total), note: t.ownedNote },
    { label: t.purchases, value: formatINR(costs.purchases.total), note: plural(t.purchasesNote, costs.purchases.count) },
    { label: t.service, value: formatINR(costs.service.total), note: plural(t.serviceNote, costs.service.count) },
    { label: t.average, value: costs.average ? formatINR(costs.average.amount) : "–", note: costs.average ? plural(t.averageNote, costs.average.count) : t.averageNone },
  ];
  const notes = [
    costs.unpriced > 0 && plural(t.unpriced, costs.unpriced),
    filters.year && costs.undated > 0 && plural(t.undated, costs.undated),
  ].filter(Boolean);

  return (
    <>
      <PageHeader title={t.title} intro={t.intro} />
      <UrlFilters
        filters={[
          { name: "category", label: t.category, value: filters.category, all: t.allCategories, options: categories.map(([value, label]) => ({ value, label })) },
          { name: "year", label: t.year, value: filters.year, all: t.allYears, options: costYears(data).map((year) => ({ value: year, label: year })) },
        ]}
      />
      <dl aria-label={t.totals} className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border xl:grid-cols-4">
        {stats.map(({ label, value, note }) => (
          <div key={label} className="bg-card px-4 py-4 sm:px-5">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{value}</dd>
            <dd className="mt-0.5 text-xs text-muted-foreground">{note}</dd>
          </div>
        ))}
      </dl>
      {notes.length > 0 && <p className="mt-2.5 text-sm text-slate-600">{notes.join(" ")}</p>}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <Panel title={t.byAsset} note={costs.byAsset.length > 0 ? t.byAssetNote : undefined} className="lg:row-span-2">
          {costs.byAsset.length > 0 ? <AssetCosts assets={costs.byAsset} t={t} /> : <Nothing text={t.emptyCosts} />}
        </Panel>
        <Panel title={t.byYear} note={filters.year && costs.byYear.length > 0 ? t.allYears : undefined}>
          {costs.byYear.length > 0 ? (
            <>
              <BarList bars={costs.byYear.map(({ year, total }) => ({ key: year, label: year, value: total }))} format={formatINR} />
              <CostTable
                label={t.showTable}
                head={[t.year, t.labour, t.parts, t.other, t.total]}
                rows={costs.byYear.map((row) => [row.year, row.labour, row.parts, row.other, row.total])}
              />
            </>
          ) : <Nothing text={t.emptyService} />}
        </Panel>
        <Panel title={t.byType}>
          {types.length > 0 ? <BarList bars={types} format={formatINR} /> : <Nothing text={t.emptyService} />}
        </Panel>
        <Panel title={t.upcoming} note={t.upcomingNote} className="lg:col-span-2">
          {costs.upcoming.items.length > 0 ? (
            <>
              <p className="text-xl font-semibold tracking-tight">{formatINR(costs.upcoming.total)}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{t.upcomingHint}</p>
              <ul className="mt-3 divide-y text-sm">
                {costs.upcoming.items.map((item) => (
                  <li key={item.id}>
                    <Link href={`/assets/${item.asset_id}?tab=maintenance`} className="group flex items-baseline justify-between gap-4 py-2.5">
                      <span className="min-w-0">
                        <span className="block font-medium [overflow-wrap:anywhere] group-hover:underline">{item.title}</span>
                        <span className="block text-muted-foreground [overflow-wrap:anywhere]">{item.assetName}, <span className="whitespace-nowrap tabular-nums">{formatDate(item.due_date)}</span></span>
                      </span>
                      <span className="font-medium tabular-nums">{formatINR(item.estimated_cost!)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {costs.upcoming.missing > 0 && <p className="mt-2 text-sm text-muted-foreground">{plural(t.upcomingMissing, costs.upcoming.missing)}</p>}
            </>
          ) : (
            <>
              <Nothing text={t.upcomingEmpty} />
              <Link href="/reminders" className="mt-1 inline-block py-1.5 text-sm font-medium text-brand hover:underline">{t.upcomingEmptyAction}</Link>
            </>
          )}
        </Panel>
      </div>
    </>
  );
}

function Nothing({ text }: { text: string }) {
  return <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">{text}</p>;
}
