import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { ScanFlow } from "@/components/scan/scan-flow";
import { getMessages } from "@/i18n";
import { listAssetNames, listCategories } from "@/lib/assets/data";
import { requireViewer } from "@/lib/auth/viewer";
import { todayInIndia } from "@/lib/dates";
import { isAiConfigured } from "@/lib/scan/ai";

const { app } = getMessages();
export const metadata: Metadata = { title: app.scan.title };

export default async function ScanPage() {
  const [viewer, categories, assets] = await Promise.all([requireViewer(), listCategories(), listAssetNames()]);
  const { scan, form, problems, common, units, documents } = app;
  return (
    <>
      <PageHeader title={scan.title} intro={scan.intro} />
      <ScanFlow
        t={{ scan, form, problems, common, units, documents }}
        categories={categories} assets={assets} householdId={viewer.household.id} today={todayInIndia()} aiReady={isAiConfigured()}
      />
    </>
  );
}
