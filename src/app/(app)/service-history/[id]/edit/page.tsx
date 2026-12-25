import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { ServiceForm } from "@/components/records/service-form";
import { getMessages } from "@/i18n";
import { listAssetNames } from "@/lib/assets/data";
import { requireViewer } from "@/lib/auth/viewer";
import { todayInIndia } from "@/lib/dates";
import { getOwnServiceRecord } from "@/lib/service/data";

const { app } = getMessages();
export const metadata: Metadata = { title: app.service.editTitle };

/** Nothing charged is shown as an empty box, not as a zero to clear away. */
const amount = (value: number | null) => (value ? value.toString() : "");

export default async function EditServicePage({ params, searchParams }: PageProps<"/service-history/[id]/edit">) {
  const [{ id }, { from }] = await Promise.all([params, searchParams]);
  const [viewer, record, assets] = await Promise.all([requireViewer(), getOwnServiceRecord(id), listAssetNames()]);
  if (!record) notFound();
  const { service, records, problems, common, serviceTypes, form } = app;
  return (
    <>
      <PageHeader title={service.editTitle} />
      <ServiceForm
        t={{ service, records, problems, common, serviceTypes, form }}
        assets={assets}
        householdId={viewer.household.id}
        today={todayInIndia()}
        initial={{
          asset_id: record.asset_id,
          service_date: record.service_date,
          service_type: record.service_type,
          description: record.description ?? "",
          provider_name: record.provider_name ?? "",
          provider_phone: record.provider_phone ?? "",
          labour_charges: amount(record.labour_charges),
          parts_cost: amount(record.parts_cost),
          other_charges: amount(record.other_charges),
          next_service_date: record.next_service_date ?? "",
          notes: record.notes ?? "",
        }}
        initialParts={record.service_parts.map((part) => ({ name: part.name, quantity: String(part.quantity), unit_cost: part.unit_cost?.toString() ?? "" }))}
        record={{ id: record.id, receipts: record.documents.length }}
        backTo={from === "asset" ? `/assets/${record.asset_id}?tab=service` : "/service-history"}
      />
    </>
  );
}
