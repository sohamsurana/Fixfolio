import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { NeedAsset } from "@/components/records/need-asset";
import { InviteForm } from "@/components/technicians/invite-form";
import { getMessages } from "@/i18n";
import { listAssetNames } from "@/lib/assets/data";

const { app } = getMessages();
export const metadata: Metadata = { title: app.inviteForm.title };

export default async function InviteTechnicianPage({ searchParams }: PageProps<"/technicians/new">) {
  const [assets, { asset }] = await Promise.all([listAssetNames(), searchParams]);
  const known = assets.find(({ id }) => id === asset)?.id;
  const { inviteForm, records, problems, common } = app;
  return (
    <>
      <PageHeader title={inviteForm.title} intro={assets.length > 0 ? inviteForm.intro : undefined} />
      {assets.length === 0 ? <NeedAsset body={app.technicians.needAssetBody} /> : (
        <InviteForm t={{ inviteForm, records, problems, common }} assets={assets} assetId={known ?? (assets.length === 1 ? assets[0].id : "")} />
      )}
    </>
  );
}
