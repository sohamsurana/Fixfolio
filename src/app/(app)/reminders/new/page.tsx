import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { NeedAsset } from "@/components/records/need-asset";
import { ReminderForm } from "@/components/records/reminder-form";
import { getMessages } from "@/i18n";
import { listAssetNames } from "@/lib/assets/data";
import { defaultAlerts } from "@/lib/reminders/schedule";

const { app } = getMessages();
export const metadata: Metadata = { title: app.reminders.newTitle };

export default async function NewReminderPage({ searchParams }: PageProps<"/reminders/new">) {
  const [assets, { asset }] = await Promise.all([listAssetNames(), searchParams]);
  const known = assets.find(({ id }) => id === asset)?.id;
  const { reminders, records, problems, common } = app;
  return (
    <>
      <PageHeader title={reminders.newTitle} />
      {assets.length === 0 ? <NeedAsset /> : (
        <ReminderForm
          t={{ reminders, records, problems, common }}
          assets={assets}
          initial={{ asset_id: known ?? (assets.length === 1 ? assets[0].id : ""), title: "", due_date: "", repeat_every: "6", repeat_unit: "month", estimated_cost: "" }}
          initialAlerts={defaultAlerts}
          backTo={known ? `/assets/${known}?tab=maintenance` : "/reminders"}
        />
      )}
    </>
  );
}
