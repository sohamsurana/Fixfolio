import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { ReminderForm } from "@/components/records/reminder-form";
import { getMessages } from "@/i18n";
import { listAssetNames } from "@/lib/assets/data";
import { getReminder } from "@/lib/reminders/data";
import { readAlerts } from "@/lib/reminders/schedule";

const { app } = getMessages();
export const metadata: Metadata = { title: app.reminders.editTitle };

export default async function EditReminderPage({ params, searchParams }: PageProps<"/reminders/[id]/edit">) {
  const [{ id }, { from }] = await Promise.all([params, searchParams]);
  const [reminder, assets] = await Promise.all([getReminder(id), listAssetNames()]);
  if (!reminder) notFound();
  const { reminders, records, problems, common } = app;
  return (
    <>
      <PageHeader title={reminders.editTitle} />
      <ReminderForm
        t={{ reminders, records, problems, common }}
        assets={assets}
        id={reminder.id}
        initial={{
          asset_id: reminder.asset_id,
          title: reminder.title,
          due_date: reminder.due_date,
          repeat_every: reminder.repeat_every?.toString() ?? "6",
          repeat_unit: reminder.repeat_unit ?? "",
          estimated_cost: reminder.estimated_cost?.toString() ?? "",
        }}
        initialAlerts={readAlerts(reminder.notify_days_before)}
        backTo={from === "asset" ? `/assets/${reminder.asset_id}?tab=maintenance` : "/reminders"}
      />
    </>
  );
}
