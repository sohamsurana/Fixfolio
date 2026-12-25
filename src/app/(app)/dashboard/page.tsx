import { BellRing, Package, Plus, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { AuthNotice } from "@/components/auth/auth-notice";
import { AssetCard } from "@/components/assets/asset-card";
import { BarList } from "@/components/dashboard/bar-list";
import { MonthChart } from "@/components/dashboard/month-chart";
import { Panel } from "@/components/dashboard/panel";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { fill, getMessages, plural } from "@/i18n";
import { requireViewer } from "@/lib/auth/viewer";
import { getDashboard } from "@/lib/dashboard/data";
import { countByCategory, monthlySpend, spendByType, totalSpend, upcomingItems, type UpcomingItem } from "@/lib/dashboard/summary";
import { todayInIndia } from "@/lib/dates";
import { formatDate, formatINR } from "@/lib/format";
import { listPendingRecords } from "@/lib/technicians/data";

const { app } = getMessages();
const t = app.dashboard;
export const metadata: Metadata = { title: t.title };

const CARDS = 4;
const UPCOMING_ROWS = 6;

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const [viewer, data, { notice }, waiting] = await Promise.all([requireViewer(), getDashboard(), searchParams, listPendingRecords()]);
  const { assets, records, reminders, activity } = data;
  const title = fill(t.greeting, { name: viewer.profile.full_name ?? "" });
  const quickActions = <Panel title={t.quick.title}><QuickActions t={t.quick} /></Panel>;

  if (assets.length === 0) {
    return (
      <>
        <AuthNotice code={notice} />
        <PageHeader title={title} />
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <EmptyState icon={Package} title={t.emptyTitle} body={t.emptyBody} className="rounded-xl border bg-card p-5 sm:p-8">
            <Button asChild><Link href="/assets/new"><Plus aria-hidden />{app.assets.emptyAction}</Link></Button>
          </EmptyState>
          {quickActions}
        </div>
      </>
    );
  }

  const today = todayInIndia();
  const upcoming = upcomingItems(assets, reminders, today, t.upcoming.warrantyEnds);
  const months = monthlySpend(records, today);
  const yearTotal = months.reduce((sum, month) => sum + Math.round(month.amount * 100), 0) / 100;
  const types = spendByType(records, app.serviceTypes);
  const monthName = (month: string, style: "narrow" | "long") =>
    new Intl.DateTimeFormat("en-IN", { month: style, year: style === "long" ? "numeric" : undefined, timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

  const stats = [
    { label: t.stats.assets, value: assets.length, href: "/assets" },
    { label: t.stats.covered, value: assets.filter(({ warranty }) => warranty.state === "active" || warranty.state === "expiring").length },
    { label: t.stats.expired, value: assets.filter(({ warranty }) => warranty.state === "expired").length, href: "/assets?warranty=expired" },
    { label: t.stats.maintenance, value: upcoming.filter((item) => item.kind === "maintenance").length, note: t.stats.maintenanceNote },
    { label: t.stats.spent, value: formatINR(totalSpend(records)), href: "/analytics" },
  ];

  return (
    <>
      <AuthNotice code={notice} />
      <PageHeader title={title} />
      {waiting.length > 0 && (
        <Notice tone="info" className="mb-5">
          <Link href={waiting.length === 1 ? `/service-history/${waiting[0].id}/review` : "/technicians"} className="font-medium underline underline-offset-2">{plural(app.review.pendingNote, waiting.length)}</Link>
        </Notice>
      )}
      <dl aria-label={t.stats.label} className="mb-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-6 xl:grid-cols-5">
        {stats.map(({ label, value, note, href }, index) => (
          <div key={label} className={`relative bg-card px-5 py-4 xl:col-span-1 ${index < 3 ? "sm:col-span-2" : "sm:col-span-3"} ${index === 4 ? "col-span-2" : ""}`}>
            <dt className="text-sm text-muted-foreground">
              {href ? <Link href={href} className="after:absolute after:inset-0 hover:text-foreground hover:underline">{label}</Link> : label}
            </dt>
            <dd className="mt-1 text-2xl font-semibold tracking-tight">{typeof value === "number" ? value.toLocaleString("en-IN") : value}</dd>
            {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        {/* On a phone both columns dissolve into one list, ordered by what matters first. */}
        <div className="grid min-w-0 gap-5 max-lg:contents">
          <section className="min-w-0">
            <div className="mb-3 flex items-baseline justify-between gap-4">
              <h2 className="text-base font-semibold">{t.assets.title} <span className="ml-1 text-sm font-normal text-muted-foreground">{t.assets.note}</span></h2>
              <Link href="/assets" className="py-1 text-sm font-medium text-brand hover:underline">{fill(t.assets.all, { count: assets.length.toLocaleString("en-IN") })}</Link>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {assets.slice(0, CARDS).map((asset) => <li key={asset.id} className="min-w-0"><AssetCard asset={asset} t={app} /></li>)}
            </ul>
          </section>
          <Panel className="max-lg:order-3" title={t.charts.monthly} note={yearTotal > 0 ? fill(t.charts.monthlyNote, { total: formatINR(yearTotal) }) : undefined}>
            {yearTotal > 0 ? (
              <MonthChart
                months={months.map(({ month, amount }) => ({ key: month, short: monthName(month, "narrow"), long: monthName(month, "long"), amount }))}
                labels={{ title: t.charts.monthly, table: t.charts.table, month: t.charts.month, amount: t.charts.amount }}
              />
            ) : (
              <ChartEmpty text={records.length > 0 ? t.charts.emptyYear : t.charts.empty} />
            )}
            {records.length > 0 && <Link href="/analytics" className="mt-2 inline-block py-1.5 text-sm font-medium text-brand hover:underline">{app.analytics.see}</Link>}
          </Panel>
          <div className="grid min-w-0 gap-5 max-lg:order-3 md:grid-cols-2">
            <Panel title={t.charts.categories}><BarList bars={countByCategory(assets)} format={(value) => value.toLocaleString("en-IN")} /></Panel>
            <Panel title={t.charts.types} note={types.length > 0 ? t.charts.typesNote : undefined}>
              {types.length > 0 ? <BarList bars={types} format={formatINR} /> : <ChartEmpty text={t.charts.empty} />}
            </Panel>
          </div>
        </div>

        <div className="grid min-w-0 gap-5 max-lg:contents">
          <div className="min-w-0 max-lg:order-2">{quickActions}</div>
          <Panel className="max-lg:order-1" title={t.upcoming.title}>
            {upcoming.length > 0 ? (
              <ul className="divide-y">{upcoming.slice(0, UPCOMING_ROWS).map((item) => <UpcomingRow key={item.id} item={item} />)}</ul>
            ) : (
              <div className="text-sm leading-relaxed"><p>{t.upcoming.empty}</p><p className="mt-1 text-muted-foreground">{t.upcoming.emptyHint}</p></div>
            )}
          </Panel>
          <Panel className="max-lg:order-4" title={t.activity.title}>
            {activity.length > 0 ? (
              <ol className="divide-y">
                {activity.map((item) => {
                  const labels: Record<string, string> = t.activity.labels[item.type as keyof typeof t.activity.labels] ?? {};
                  return (
                    <li key={item.id} className="py-2.5 text-sm first:pt-0 last:pb-0">
                      <p className="flex justify-between gap-3">
                        <span className="font-medium">{labels[item.action]}</span>
                        <time dateTime={item.at} className="shrink-0 tabular-nums text-muted-foreground">{formatDate(item.at)}</time>
                      </p>
                      {item.assetId ? (
                        <Link href={`/assets/${item.assetId}`} className="block truncate text-muted-foreground hover:text-foreground hover:underline">{item.assetName}</Link>
                      ) : (
                        <p className="text-muted-foreground">{t.activity.removedAsset}</p>
                      )}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">{t.activity.empty}</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

function ChartEmpty({ text }: { text: string }) {
  return <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">{text}</p>;
}

function UpcomingRow({ item }: { item: UpcomingItem }) {
  const Icon = item.kind === "warranty" ? ShieldCheck : BellRing;
  const when = item.daysLeft < 0 ? t.upcoming.overdue : item.daysLeft === 0 ? t.upcoming.today : fill(t.upcoming.inDays, { days: plural(app.units.day, item.daysLeft) });
  const tab = item.kind === "warranty" ? "warranty" : "maintenance";
  return (
    <li className="py-2.5 first:pt-0 last:pb-0">
      <Link href={`/assets/${item.assetId}?tab=${tab}`} className="group flex gap-3 text-sm">
        <Icon className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium group-hover:underline">{item.assetName}</span>
          <span className="block text-muted-foreground [overflow-wrap:anywhere]">{item.title}, <span className="whitespace-nowrap tabular-nums">{formatDate(item.date)}</span></span>
        </span>
        <Badge tone={item.daysLeft < 0 ? "danger" : item.daysLeft <= 30 ? "warning" : "neutral"} className="self-start">{when}</Badge>
      </Link>
    </li>
  );
}
