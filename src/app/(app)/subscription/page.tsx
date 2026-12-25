import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { DetailsList } from "@/components/assets/details-list";
import { plans } from "@/config/plans";
import { fill, getMessages } from "@/i18n";
import { formatDate, formatINR } from "@/lib/format";
import { getPlan, getUsage } from "@/lib/plans/data";

const { app, pricing } = getMessages();
const t = app.plan;
export const metadata: Metadata = { title: t.title };

const megabytes = (bytes: number) => (bytes / 1024 / 1024).toLocaleString("en-IN", { maximumFractionDigits: 1 });

export default async function PlanPage() {
  const [plan, usage] = await Promise.all([getPlan(), getUsage()]);
  const isFree = plan.name === "free";
  const used = { assets: usage.assets.toLocaleString("en-IN"), storage: megabytes(usage.documentBytes) };
  return (
    <div className="max-w-2xl">
      <PageHeader title={t.title} intro={t.intro} />
      <section>
        <h2 className="text-lg font-semibold">{fill(t.current, { plan: pricing[plan.name].name })}</h2>
        <p className="mt-1 leading-relaxed text-slate-600">
          {isFree ? t.freeBody : plan.until ? fill(t.paidBody, { date: formatDate(plan.until) }) : t.paidBodyNoDate}
        </p>
      </section>
      <section className="mt-9">
        <h2 className="mb-3 text-lg font-semibold">{t.usage}</h2>
        <DetailsList
          rows={[
            { label: t.assets, value: isFree ? fill(t.ofAssets, { used: used.assets, limit: plans.free.assetLimit }) : used.assets },
            { label: t.storage, value: isFree ? fill(t.ofStorage, { used: used.storage, limit: plans.free.documentMb }) : `${used.storage} MB` },
          ]}
        />
        {isFree && <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground">{t.notEnforced}</p>}
      </section>
      <section className="mt-9">
        <h2 className="text-lg font-semibold">{t.laterTitle}</h2>
        <p className="mt-1 max-w-prose leading-relaxed text-slate-600">{t.laterBody}</p>
        <div className="mt-4 divide-y border-y">
          {(["premium", "technician"] as const).map((name) => (
            <div key={name} className="py-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h3 className="font-semibold">{pricing[name].name}</h3>
                <p className="tabular-nums text-slate-600">{fill(t.per, { price: formatINR(plans[name].priceInr), period: pricing[name].period })}</p>
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[0.9375rem] leading-relaxed text-slate-600">
                {pricing[name].items.map((item) => <li key={item}>{fill(item, { scans: plans.premium.billScansPerYear })}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
