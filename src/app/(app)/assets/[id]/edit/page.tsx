import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { AssetForm } from "@/components/assets/asset-form";
import { fill, getMessages } from "@/i18n";
import { getAsset, listCategories } from "@/lib/assets/data";
import { assetToInput } from "@/lib/assets/input";
import { todayInIndia } from "@/lib/dates";

const { form, common, conditions, asset: t } = getMessages().app;
export const metadata: Metadata = { title: t.edit };

export default async function EditAssetPage({ params }: PageProps<"/assets/[id]/edit">) {
  const { id } = await params;
  const [asset, categories] = await Promise.all([getAsset(id), listCategories()]);
  if (!asset) notFound();
  return (
    <>
      <PageHeader title={fill(form.editTitle, { name: asset.name })} />
      <AssetForm
        t={{ form, common, conditions }}
        categories={categories}
        householdId={asset.household_id}
        today={todayInIndia()}
        initial={assetToInput(asset)}
        asset={{ id: asset.id, imageUrl: asset.imageUrl, billCount: asset.documents.length }}
      />
    </>
  );
}
