import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { PassportForm } from "@/components/passports/passport-form";
import { Notice } from "@/components/ui/notice";
import { fill, getMessages } from "@/i18n";
import { getAsset } from "@/lib/assets/data";
import { todayInIndia } from "@/lib/dates";
import { previewPassport } from "@/lib/passports/data";

const { app } = getMessages();
const t = app.passportForm;
export const metadata: Metadata = { title: app.passport.tabTitle };

export default async function NewPassportPage({ params }: PageProps<"/assets/[id]/passport">) {
  const { id } = await params;
  const [asset, initial] = await Promise.all([getAsset(id), previewPassport(id, { serial: false, price: false, costs: false, documents: false })]);
  if (!asset) notFound();
  if (!initial) throw new Error("Passport preview could not load");
  const { passportReport, warranty, conditions, serviceTypes, documentKinds } = app;
  return (
    <>
      <PageHeader title={fill(t.title, { asset: asset.name })} intro={t.intro} />
      {initial === "database_behind" ? <Notice tone="info">{app.databaseUpdate}</Notice> : (
        <PassportForm
          t={t} common={{ cancel: app.common.cancel, failed: app.common.failed }}
          report={{ passportReport, warranty, conditions, serviceTypes, documentKinds, warrantyTypes: app.asset.warrantyTypes }}
          asset={{ id: asset.id, name: asset.name }} initial={initial} today={todayInIndia()}
        />
      )}
    </>
  );
}
