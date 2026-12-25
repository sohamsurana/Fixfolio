import { ChevronDown, Paperclip } from "lucide-react";
import Link from "next/link";
import { DetailsList } from "@/components/assets/details-list";
import { Button } from "@/components/ui/button";
import { fill, type Messages } from "@/i18n";
import { formatDate, formatINR } from "@/lib/format";
import type { ServiceRecord } from "@/lib/service/data";
import { DeleteRecord } from "./delete-record";
import { EntryStatus } from "./entry-status";

type T = Pick<Messages["app"], "service" | "serviceTypes" | "records" | "common" | "asset" | "review">;
type Row = ServiceRecord & { asset?: { id: string; name: string } };

/** Service records, newest first. Each one opens to show its parts, charges and receipt. */
export function ServiceList({ records, t }: { records: Row[]; t: T }) {
  return <ul className="divide-y border-y">{records.map((record) => <ServiceItem key={record.id} record={record} t={t} />)}</ul>;
}

type RecordDetails = Pick<ServiceRecord, "service_type" | "description" | "labour_charges" | "parts_cost" | "other_charges" | "next_service_date" | "notes" | "documents" | "service_parts" | "provider_phone">
  & { asset?: { id: string; name: string } };

/** A record's details as rows, leaving out whatever is empty. */
export function recordRows(record: RecordDetails, t: Pick<T, "service" | "serviceTypes" | "records">) {
  const s = t.service;
  const charge = (label: string, amount: number) => (amount > 0 ? [{ label, value: formatINR(amount) }] : []);
  return [
    ...(record.asset ? [{ label: t.records.asset, value: <Link href={`/assets/${record.asset.id}?tab=service`} className="text-brand hover:underline">{record.asset.name}</Link> }] : []),
    ...(record.description ? [{ label: s.type, value: t.serviceTypes[record.service_type as keyof typeof t.serviceTypes] ?? record.service_type }] : []),
    ...(record.service_parts.length > 0 ? [{
      label: s.partsLabel,
      value: (
        <ul className="space-y-1">
          {record.service_parts.map((part) => (
            <li key={part.id}>
              {part.name}{part.quantity > 1 && ` × ${part.quantity}`}
              {part.unit_cost !== null && <span className="font-normal text-muted-foreground">, {formatINR(Math.round(part.unit_cost * 100) * part.quantity / 100)}</span>}
            </li>
          ))}
        </ul>
      ),
    }] : []),
    ...charge(s.labourLabel, record.labour_charges),
    ...charge(s.partsCostLabel, record.parts_cost),
    ...charge(s.otherLabel, record.other_charges),
    ...(record.provider_phone ? [{ label: s.phoneLabel, value: <a href={`tel:${record.provider_phone.replace(/[^\d+]/g, "")}`} className="text-brand hover:underline">{record.provider_phone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2")}</a> }] : []),
    ...(record.next_service_date ? [{ label: s.nextLabel, value: formatDate(record.next_service_date) }] : []),
    ...(record.notes ? [{ label: s.notesLabel, value: <span className="whitespace-pre-wrap font-normal">{record.notes}</span> }] : []),
    ...record.documents.map((document) => ({
      label: s.receiptLabel,
      value: <a href={`/documents/${document.id}/open`} target="_blank" rel="noreferrer" className="text-brand hover:underline">{document.file_name}</a>,
    })),
  ];
}

function ServiceItem({ record, t }: { record: Row; t: T }) {
  const s = t.service;
  const type = t.serviceTypes[record.service_type as keyof typeof t.serviceTypes] ?? record.service_type;
  const date = formatDate(record.service_date);
  const rows = recordRows(record, t);

  return (
    <li>
      <details className="group">
        <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_1rem] items-start gap-x-3 rounded-md py-3.5 text-[0.9375rem] sm:grid-cols-[6.5rem_minmax(0,1fr)_auto_1rem] [&::-webkit-details-marker]:hidden">
          <span className="text-sm tabular-nums text-muted-foreground max-sm:col-span-3 sm:pt-px">{date}</span>
          <span className="min-w-0">
            <span className="line-clamp-2 font-medium [overflow-wrap:anywhere] group-open:line-clamp-none">{record.description || type}</span>
            <span className="block text-sm text-muted-foreground [overflow-wrap:anywhere]">
              {[record.asset?.name, record.provider_name].filter(Boolean).join(" · ")}
            </span>
            <EntryStatus status={record.approval_status} labels={s.statuses} />
          </span>
          <span className="flex items-center gap-1.5 font-medium tabular-nums">
            {record.documents.length > 0 && <Paperclip className="size-3.5 text-muted-foreground" aria-label={s.receiptLabel} />}
            {formatINR(record.total_amount)}
          </span>
          <ChevronDown className="mt-1 size-4 text-muted-foreground transition-transform duration-150 ease-out group-open:rotate-180" aria-hidden />
        </summary>
        <div className="pb-5 sm:pl-[7.25rem]">
          {rows.length > 0 && <DetailsList rows={rows} />}
          {record.approval_status === "pending" ? (
            <Button asChild size="sm" className="mt-3"><Link href={`/service-history/${record.id}/review`}>{t.review.title}</Link></Button>
          ) : (
            <div className="mt-3 flex gap-1.5">
              {/* What a technician wrote can be removed by its owner, but never reworded. */}
              {record.source === "customer" && (
                <Button asChild variant="outline" size="sm"><Link href={`/service-history/${record.id}/edit${record.asset ? "" : "?from=asset"}`}>{t.records.edit}</Link></Button>
              )}
              <DeleteRecord
                kind="service" id={record.id} label={t.records.delete} showLabel done={s.deleted}
                labels={{ title: s.deleteTitle, body: fill(s.deleteBody, { date }), confirm: s.deleteConfirm, working: t.records.deleting, cancel: t.common.cancel, failed: t.records.deleteFailed }}
              />
            </div>
          )}
        </div>
      </details>
    </li>
  );
}
