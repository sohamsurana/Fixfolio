import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DetailsList } from "@/components/assets/details-list";
import { PageHeader } from "@/components/app/page-header";
import { recordRows } from "@/components/records/service-list";
import { ReviewForm } from "@/components/technicians/review-form";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { fill, getMessages } from "@/i18n";
import { formatDate, formatINR } from "@/lib/format";
import { listReminders } from "@/lib/reminders/data";
import { intervalSettledBy } from "@/lib/reminders/interval";
import { getSentRecord } from "@/lib/technicians/data";

const { app } = getMessages();
const t = app.review;
export const metadata: Metadata = { title: t.title };

export default async function ReviewRecordPage({ params }: PageProps<"/service-history/[id]/review">) {
  const { id } = await params;
  const [record, reminders] = await Promise.all([getSentRecord(id), listReminders()]);
  if (!record) notFound();
  const { service, common, review } = app;
  const open = reminders.filter((reminder) => reminder.asset_id === record.asset.id && !reminder.completed_at);
  const settled = record.approval_status === "approved" || record.approval_status === "rejected" ? t.settled[record.approval_status] : null;

  return (
    <div className="max-w-2xl">
      <PageHeader title={t.title} intro={fill(t.from, { business: record.provider_name ?? "", asset: record.asset.name })} />
      <DetailsList
        rows={[
          { label: service.date, value: formatDate(record.service_date) },
          { label: service.type, value: app.serviceTypes[record.service_type as keyof typeof app.serviceTypes] },
          { label: service.description, value: record.description ? <span className="whitespace-pre-wrap">{record.description}</span> : common.notAdded, empty: !record.description },
          ...recordRows({ ...record, description: null, asset: undefined }, app),
          { label: service.totalLabel, value: <span className="text-lg font-semibold">{formatINR(record.total_amount)}</span> },
        ]}
      />
      <div className="mt-7">
        {settled ? (
          <>
            <Notice tone="info">{fill(settled, { date: formatDate(record.reviewed_at ?? record.updated_at) })}</Notice>
            <Button asChild variant="outline" className="mt-4"><Link href={`/assets/${record.asset.id}?tab=service`}>{t.seeAsset}</Link></Button>
          </>
        ) : (
          <ReviewForm
            t={{ review, service, common }}
            record={{ id: record.id, version: record.updated_at, assetId: record.asset.id, nextServiceDate: record.next_service_date }}
            reminders={open}
            settles={intervalSettledBy(open, record)?.id}
          />
        )}
      </div>
    </div>
  );
}
