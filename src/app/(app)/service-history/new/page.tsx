import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { NeedAsset } from "@/components/records/need-asset";
import { ServiceForm } from "@/components/records/service-form";
import { getMessages } from "@/i18n";
import { listAssetNames } from "@/lib/assets/data";
import { requireViewer } from "@/lib/auth/viewer";
import { todayInIndia } from "@/lib/dates";
import { listReminders } from "@/lib/reminders/data";
import { serviceFields, type ServiceInput } from "@/lib/service/validation";

const { app } = getMessages();
export const metadata: Metadata = { title: app.service.newTitle };

const blank = Object.fromEntries(serviceFields.map((field) => [field, ""])) as ServiceInput;

export default async function NewServicePage({ searchParams }: PageProps<"/service-history/new">) {
  const [viewer, assets, reminders, { asset }] = await Promise.all([requireViewer(), listAssetNames(), listReminders(), searchParams]);
  const known = assets.find(({ id }) => id === asset)?.id;
  const { service, records, problems, common, serviceTypes, form } = app;
  return (
    <>
      <PageHeader title={service.newTitle} />
      {assets.length === 0 ? <NeedAsset /> : (
        <ServiceForm
          t={{ service, records, problems, common, serviceTypes, form }}
          assets={assets}
          householdId={viewer.household.id}
          today={todayInIndia()}
          initial={{ ...blank, asset_id: known ?? (assets.length === 1 ? assets[0].id : ""), service_date: todayInIndia(), service_type: "routine_maintenance" }}
          reminders={reminders.filter((reminder) => !reminder.completed_at).map(({ id, asset_id, title, due_date, is_service_interval, last_done_on }) => ({ id, asset_id, title, due_date, is_service_interval, last_done_on }))}
          backTo={known && `/assets/${known}?tab=service`}
        />
      )}
    </>
  );
}
