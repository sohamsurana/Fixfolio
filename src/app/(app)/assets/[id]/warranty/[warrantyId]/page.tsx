import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { DeleteRecord } from "@/components/records/delete-record";
import { WarrantyForm } from "@/components/records/warranty-form";
import { getMessages } from "@/i18n";
import { getAsset } from "@/lib/assets/data";
import { readAlerts } from "@/lib/reminders/schedule";

const { app } = getMessages();
export const metadata: Metadata = { title: app.warrantyForm.editTitle };

export default async function EditWarrantyPage({ params }: PageProps<"/assets/[id]/warranty/[warrantyId]">) {
  const { id, warrantyId } = await params;
  const asset = await getAsset(id);
  const warranty = asset?.warranties.find((item) => item.id === warrantyId);
  if (!asset || !warranty) notFound();
  const { warrantyForm: t, reminders, problems, common, records } = app;
  return (
    <>
      <PageHeader title={t.editTitle} intro={asset.name}>
        <DeleteRecord
          kind="warranty" id={warranty.id} label={records.delete} showLabel done={t.deleted} goTo={`/assets/${asset.id}?tab=warranty`}
          labels={{ title: t.deleteTitle, body: t.deleteBody, confirm: t.deleteConfirm, working: records.deleting, cancel: common.cancel, failed: records.deleteFailed }}
        />
      </PageHeader>
      <WarrantyForm
        t={{ warrantyForm: t, reminders, problems, common }}
        assetId={asset.id}
        id={warranty.id}
        initial={{
          warranty_type: warranty.warranty_type,
          provider: warranty.provider ?? "",
          start_date: warranty.start_date ?? "",
          end_date: warranty.end_date ?? "",
          coverage_notes: warranty.coverage_notes ?? "",
        }}
        initialAlerts={readAlerts(warranty.notify_days_before)}
      />
    </>
  );
}
