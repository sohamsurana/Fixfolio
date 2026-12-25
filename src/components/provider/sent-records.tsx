import { BadgeCheck, ChevronDown } from "lucide-react";
import Link from "next/link";
import { DetailsList } from "@/components/assets/details-list";
import { recordRows } from "@/components/records/service-list";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/i18n";
import { formatDate, formatINR } from "@/lib/format";
import type { ProviderRecord } from "@/lib/provider/data";
import { WithdrawRecord } from "./withdraw-record";

type T = Messages["app"];

/** What a technician has sent, with the customer's decision on each. */
export function SentRecords({ records, t, showAsset = false }: { records: ProviderRecord[]; t: T; showAsset?: boolean }) {
  return <ul className="divide-y border-y">{records.map((record) => <SentRecord key={record.id} record={record} t={t} showAsset={showAsset} />)}</ul>;
}

function SentRecord({ record, t, showAsset }: { record: ProviderRecord; t: T; showAsset: boolean }) {
  const p = t.provider;
  const status = record.approval_status as keyof typeof p.statuses;
  const type = t.serviceTypes[record.service_type as keyof typeof t.serviceTypes];
  const canChange = status !== "approved";
  // Once access ends, the category is all that is left to tell the item by.
  const whose = record.permission_id ? [record.asset_name, record.customer_name] : [record.category_name, p.accessEnded];
  return (
    <li>
      <details className="group" open={status === "rejected"}>
        <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_1rem] items-start gap-x-3 rounded-md py-3.5 text-[0.9375rem] sm:grid-cols-[6.5rem_minmax(0,1fr)_auto_1rem] [&::-webkit-details-marker]:hidden">
          <span className="text-sm tabular-nums text-muted-foreground max-sm:col-span-3 sm:pt-px">{formatDate(record.service_date)}</span>
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <span className="line-clamp-2 font-medium group-open:line-clamp-none">{record.description || type}</span>
            {showAsset && <span className="block text-sm text-muted-foreground">{whose.filter(Boolean).join(" · ")}</span>}
            <span className={`mt-0.5 flex items-center gap-1 text-sm ${status === "approved" ? "text-success-foreground" : status === "rejected" ? "text-destructive-foreground" : "text-muted-foreground"}`}>
              {status === "approved" && <BadgeCheck className="size-3.5 shrink-0" aria-hidden />}{p.statuses[status]}
            </span>
          </span>
          <span className="font-medium tabular-nums">{formatINR(record.total_amount)}</span>
          <ChevronDown className="mt-1 size-4 text-muted-foreground transition-transform duration-150 ease-out group-open:rotate-180" aria-hidden />
        </summary>
        <div className="pb-5 sm:pl-[7.25rem]">
          <DetailsList
            rows={[
              ...(record.review_note ? [{ label: p.note, value: <span className="whitespace-pre-wrap">{record.review_note}</span> }] : []),
              ...recordRows({ ...record, provider_phone: null, documents: [], service_parts: record.parts.map((part, index) => ({ id: String(index), ...part })) }, t),
            ]}
          />
          {canChange && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {record.permission_id && (
                <Button asChild variant="outline" size="sm"><Link href={`/provider/assets/${record.permission_id}/record?edit=${record.id}`}>{status === "rejected" ? p.fix : p.edit}</Link></Button>
              )}
              <WithdrawRecord
                id={record.id} label={p.withdraw} done={p.withdrawn}
                labels={{ title: p.withdrawTitle, body: p.withdrawBody, confirm: p.withdraw, working: p.withdrawing, cancel: t.common.cancel, failed: t.technicians.failed }}
              />
            </div>
          )}
        </div>
      </details>
    </li>
  );
}
