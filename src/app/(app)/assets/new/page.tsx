import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { AssetForm } from "@/components/assets/asset-form";
import { getMessages } from "@/i18n";
import { listCategories } from "@/lib/assets/data";
import { emptyAsset } from "@/lib/assets/input";
import { requireViewer } from "@/lib/auth/viewer";
import { todayInIndia } from "@/lib/dates";

const { form, common, conditions } = getMessages().app;
export const metadata: Metadata = { title: form.newTitle };

export default async function NewAssetPage() {
  const [viewer, categories] = await Promise.all([requireViewer(), listCategories()]);
  return (
    <>
      <PageHeader title={form.newTitle} intro={form.newIntro} />
      <AssetForm t={{ form, common, conditions }} categories={categories} householdId={viewer.household.id} today={todayInIndia()} initial={emptyAsset} />
    </>
  );
}
