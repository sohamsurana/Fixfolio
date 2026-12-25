import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { RecordForm } from "@/components/provider/record-form";
import { fill, getMessages } from "@/i18n";
import { todayInIndia } from "@/lib/dates";
import { getCustomerAsset, listSentRecords } from "@/lib/provider/data";

const { app } = getMessages();
export const metadata: Metadata = { title: app.provider.formTitle };

/** Nothing charged is shown as an empty box, not as a zero to clear away. */
const amount = (value: number) => (value ? value.toString() : "");

export default async function SendRecordPage({ params, searchParams }: PageProps<"/provider/assets/[id]/record">) {
  const [{ id }, { edit }] = await Promise.all([params, searchParams]);
  const asset = await getCustomerAsset(id);
  if (!asset) redirect("/provider");
  const record = edit === undefined ? null : (await listSentRecords()).find((sent) => sent.id === edit && sent.permission_id === id && sent.approval_status !== "approved");
  if (record === undefined) redirect(`/provider/assets/${id}`);
  const { provider, service, serviceTypes, problems, common, form, invitation } = app;
  const today = todayInIndia();
  return (
    <>
      <PageHeader title={record ? provider.formEditTitle : provider.formTitle} intro={fill(provider.formIntro, { asset: asset.asset_name, name: asset.customer_name || invitation.someone })} />
      <RecordForm
        t={{ provider, service, serviceTypes, problems, common, form }}
        today={today}
        recordId={record?.id ?? null}
        initial={{
          asset_id: id,
          service_date: record?.service_date ?? today,
          service_type: record?.service_type ?? "routine_maintenance",
          description: record?.description ?? "",
          provider_name: "",
          provider_phone: "",
          labour_charges: amount(record?.labour_charges ?? 0),
          parts_cost: amount(record?.parts_cost ?? 0),
          other_charges: amount(record?.other_charges ?? 0),
          next_service_date: record?.next_service_date ?? "",
          notes: record?.notes ?? "",
        }}
        initialParts={(record?.parts ?? []).map((part) => ({ name: part.name, quantity: String(part.quantity), unit_cost: part.unit_cost?.toString() ?? "" }))}
      />
    </>
  );
}
