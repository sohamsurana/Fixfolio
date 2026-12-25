import { BadgeCheck, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { DetailsList } from "@/components/assets/details-list";
import { SentRecords } from "@/components/provider/sent-records";
import { Button } from "@/components/ui/button";
import { fill, getMessages } from "@/i18n";
import { formatDate } from "@/lib/format";
import { getAssetHistory, getCustomerAsset, listSentRecords } from "@/lib/provider/data";

const { app } = getMessages();
const t = app.provider;

export async function generateMetadata({ params }: PageProps<"/provider/assets/[id]">): Promise<Metadata> {
  return { title: (await getCustomerAsset((await params).id))?.asset_name ?? t.assetsTitle };
}

export default async function CustomerAssetPage({ params }: PageProps<"/provider/assets/[id]">) {
  const { id } = await params;
  const asset = await getCustomerAsset(id);
  // Access ends without warning, so an old bookmark leads back to the list.
  if (!asset) redirect("/provider");
  const [history, sent] = await Promise.all([asset.can_view_history ? getAssetHistory(id) : null, listSentRecords()]);
  const mine = sent.filter((record) => record.permission_id === id);

  return (
    <div className="max-w-3xl">
      <PageHeader title={asset.asset_name} intro={fill(t.accessUntil, { date: formatDate(asset.expires_at) })}>
        <Button asChild><Link href={`/provider/assets/${id}/record`}><Plus aria-hidden />{t.addRecord}</Link></Button>
      </PageHeader>
      <DetailsList
        rows={[
          { label: t.customer, value: asset.customer_name || app.common.notAdded, empty: !asset.customer_name },
          { label: t.category, value: asset.category_name },
          { label: app.form.brand, value: asset.brand },
          { label: t.model, value: asset.model_number ?? app.common.notAdded, empty: !asset.model_number },
          { label: t.serial, value: asset.serial_number ?? app.common.notAdded, empty: !asset.serial_number },
        ]}
      />
      {mine.length > 0 && <section className="mt-10"><h2 className="mb-2 text-lg font-semibold">{t.sentTitle}</h2><SentRecords records={mine} t={app} /></section>}
      <section className="mt-10">
        <h2 className="mb-2 text-lg font-semibold">{t.pastTitle}</h2>
        {!history || history.length === 0 ? <p className="text-slate-600">{history ? t.pastNone : t.pastPrivate}</p> : (
          <ol className="divide-y border-y">
            {history.map((record) => {
              const type = app.serviceTypes[record.service_type as keyof typeof app.serviceTypes];
              return (
                <li key={record.id} className="gap-3 py-3.5 text-[0.9375rem] sm:grid sm:grid-cols-[6.5rem_minmax(0,1fr)]">
                  <span className="text-sm tabular-nums text-muted-foreground sm:pt-px">{formatDate(record.service_date)}</span>
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <p className="font-medium">{record.description || type}</p>
                    {record.parts.length > 0 && <p className="text-sm text-slate-600">{fill(t.pastParts, { parts: record.parts.join(", ") })}</p>}
                    <p className={`mt-0.5 flex items-center gap-1 text-sm ${record.confirmed ? "text-success-foreground" : "text-muted-foreground"}`}>
                      {record.confirmed && <BadgeCheck className="size-3.5 shrink-0" aria-hidden />}{record.confirmed ? t.confirmed : t.customerEntry}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
