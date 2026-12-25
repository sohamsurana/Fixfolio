import { ClipboardList } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { SentRecords } from "@/components/provider/sent-records";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getMessages } from "@/i18n";
import { listSentRecords } from "@/lib/provider/data";

const { app } = getMessages();
const t = app.provider;
const PAGE = 50;
export const metadata: Metadata = { title: t.recordsTitle };

export default async function SentRecordsPage({ searchParams }: PageProps<"/provider/records">) {
  const [records, { show }] = await Promise.all([listSentRecords(), searchParams]);
  const shown = Math.max(PAGE, Number(show) || 0);
  return (
    <div className="max-w-3xl">
      <PageHeader title={t.recordsTitle} intro={records.length > 0 ? t.recordsIntro : undefined} />
      {records.length === 0
        ? <EmptyState icon={ClipboardList} title={t.recordsEmptyTitle} body={t.recordsEmptyBody} className="rounded-xl border bg-card p-5 sm:p-8" />
        : <SentRecords records={records.slice(0, shown)} t={app} showAsset />}
      {records.length > shown && (
        <Button asChild variant="outline" className="mt-5"><Link href={`/provider/records?show=${shown + PAGE}`} scroll={false}>{app.records.showMore}</Link></Button>
      )}
    </div>
  );
}
