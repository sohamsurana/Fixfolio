import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { WarrantyForm } from "@/components/records/warranty-form";
import { getMessages } from "@/i18n";
import { getAsset } from "@/lib/assets/data";
import { defaultAlerts } from "@/lib/reminders/schedule";

const { app } = getMessages();
export const metadata: Metadata = { title: app.warrantyForm.newTitle };

export default async function NewWarrantyPage({ params }: PageProps<"/assets/[id]/warranty/new">) {
  const asset = await getAsset((await params).id);
  if (!asset) notFound();
  const { warrantyForm, reminders, problems, common } = app;
  return (
    <>
      <PageHeader title={warrantyForm.newTitle} intro={warrantyForm.intro} />
      <WarrantyForm
        t={{ warrantyForm, reminders, problems, common }}
        assetId={asset.id}
        // Most things come with one warranty from the brand. A second is usually an extended one.
        initial={{ warranty_type: asset.warranties.length === 0 ? "manufacturer" : "extended", provider: "", start_date: "", end_date: "", coverage_notes: "" }}
        initialAlerts={defaultAlerts}
      />
    </>
  );
}
