import { Download, Plus, Search, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { ServiceList } from "@/components/records/service-list";
import { UrlFilters } from "@/components/records/url-filters";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { fill, getMessages, plural } from "@/i18n";
import { COUNTED_RECORDS } from "@/lib/assets/data";
import { totalSpend } from "@/lib/dashboard/summary";
import { formatINR } from "@/lib/format";
import { listServiceRecords } from "@/lib/service/data";
import { filterRecords, readServiceFilters } from "@/lib/service/filter";
import { serviceTypes } from "@/lib/service/validation";

const { app } = getMessages();
const t = app.service;
export const metadata: Metadata = { title: t.title };

const PAGE = 50;

export default async function ServiceHistoryPage({ searchParams }: PageProps<"/service-history">) {
  const [records, params] = await Promise.all([listServiceRecords(), searchParams]);
  const add = <Button asChild><Link href="/service-history/new"><Plus aria-hidden />{t.add}</Link></Button>;
  if (records.length === 0) {
    return (
      <>
        <PageHeader title={t.title} />
        <EmptyState icon={Wrench} title={t.emptyTitle} body={t.emptyBody} className="rounded-xl border bg-card p-5 sm:p-8">{add}</EmptyState>
      </>
    );
  }

  const filters = readServiceFilters(params);
  const found = filterRecords(records, filters);
  const spent = totalSpend(found.filter((record) => COUNTED_RECORDS.includes(record.approval_status)));
  const shown = Math.max(PAGE, Number(params.show) || 0);
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  const assets = [...new Map(records.map(({ asset }) => [asset.id, asset.name]))].sort((a, b) => a[1].localeCompare(b[1], "en-IN"));
  const years = [...new Set(records.map((record) => record.service_date.slice(0, 4)))];

  return (
    <>
      <PageHeader title={t.title} intro={t.intro}>{add}</PageHeader>
      <UrlFilters
        filters={[
          { name: "asset", label: app.records.asset, value: filters.asset, all: app.records.allAssets, options: assets.map(([value, label]) => ({ value, label })) },
          { name: "type", label: t.type, value: filters.type, all: t.allTypes, options: serviceTypes.map((value) => ({ value, label: app.serviceTypes[value] })) },
          { name: "year", label: t.year, value: filters.year, all: t.allYears, options: years.map((value) => ({ value, label: value })) },
        ]}
      />
      {found.length === 0 ? (
        <EmptyState icon={Search} title={app.records.noMatchTitle} body={app.records.noMatchBody} className="mt-4">
          <Button asChild variant="outline"><Link href="/service-history">{app.records.clearFilters}</Link></Button>
        </EmptyState>
      ) : (
        <>
          <div className="mb-2 mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p role="status" className="text-sm tabular-nums text-slate-600">{plural(t.count, found.length)}, {fill(t.total, { total: formatINR(spent) })}</p>
            <Button asChild variant="ghost" size="sm" className="-mr-3"><a href={`/service-history/export${query.size > 0 ? `?${query}` : ""}`} download><Download aria-hidden />{t.export}</a></Button>
          </div>
          <ServiceList records={found.slice(0, shown)} t={app} />
          {found.length > shown && (
            <Button asChild variant="outline" className="mt-5">
              <Link href={{ query: { ...Object.fromEntries(query), show: shown + PAGE } }} scroll={false}>{app.records.showMore}</Link>
            </Button>
          )}
        </>
      )}
    </>
  );
}
