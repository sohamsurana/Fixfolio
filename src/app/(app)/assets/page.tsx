import { Package, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { AssetBrowser } from "@/components/assets/asset-browser";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getMessages } from "@/i18n";
import { listAssets } from "@/lib/assets/data";
import { readFilters } from "@/lib/assets/filter";
import { todayInIndia } from "@/lib/dates";

const { assets: t, warranty, nav } = getMessages().app;
export const metadata: Metadata = { title: t.title };

export default async function AssetsPage({ searchParams }: PageProps<"/assets">) {
  const [assets, params] = await Promise.all([listAssets(), searchParams]);
  if (assets.length === 0) {
    return (
      <>
        <PageHeader title={t.title} />
        <EmptyState icon={Package} title={t.emptyTitle} body={t.emptyBody} className="rounded-xl border bg-card p-5 sm:p-8">
          <Button asChild><Link href="/assets/new"><Plus aria-hidden />{t.emptyAction}</Link></Button>
        </EmptyState>
      </>
    );
  }
  return (
    <>
      <PageHeader title={t.title}>
        <Button asChild className="hidden sm:inline-flex lg:hidden"><Link href="/assets/new"><Plus aria-hidden />{nav.add}</Link></Button>
      </PageHeader>
      <AssetBrowser assets={assets} initial={readFilters(params)} today={todayInIndia()} t={{ assets: t, warranty }} />
    </>
  );
}
