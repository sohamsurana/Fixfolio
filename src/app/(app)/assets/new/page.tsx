import { ScanLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { AssetForm } from "@/components/assets/asset-form";
import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n";
import { listCategories } from "@/lib/assets/data";
import { emptyAsset } from "@/lib/assets/input";
import { requireViewer } from "@/lib/auth/viewer";
import { todayInIndia } from "@/lib/dates";

const { form, common, conditions, reminders, scan } = getMessages().app;
export const metadata: Metadata = { title: form.newTitle };

export default async function NewAssetPage() {
  const [viewer, categories] = await Promise.all([requireViewer(), listCategories()]);
  return (
    <>
      <PageHeader title={form.newTitle} intro={form.newIntro} />
      <div className="mb-7 flex max-w-3xl flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border bg-card p-4">
        <p className="min-w-0 flex-1 basis-60 text-sm leading-relaxed text-slate-600">{scan.fromForm}</p>
        <Button asChild variant="outline"><Link href="/assets/scan"><ScanLine aria-hidden />{scan.fromFormAction}</Link></Button>
      </div>
      <AssetForm t={{ form, common, conditions, reminders }} categories={categories} householdId={viewer.household.id} today={todayInIndia()} initial={emptyAsset} />
    </>
  );
}
