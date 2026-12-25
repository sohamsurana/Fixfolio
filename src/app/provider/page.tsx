import { ChevronRight, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { CategoryIcon } from "@/components/assets/category-icon";
import { EmptyState } from "@/components/ui/empty-state";
import { fill, getMessages } from "@/i18n";
import { formatDate } from "@/lib/format";
import { listCustomerAssets } from "@/lib/provider/data";

const { app } = getMessages();
const t = app.provider;
export const metadata: Metadata = { title: t.assetsTitle };

export default async function CustomerAssetsPage() {
  const assets = await listCustomerAssets();
  return (
    <div className="max-w-3xl">
      <PageHeader title={t.assetsTitle} intro={assets.length > 0 ? t.assetsIntro : undefined} />
      {assets.length === 0 ? (
        <EmptyState icon={Wrench} title={t.assetsEmptyTitle} body={t.assetsEmptyBody} className="rounded-xl border bg-card p-5 sm:p-8" />
      ) : (
        <ul className="divide-y border-y">
          {assets.map((asset) => (
            <li key={asset.permission_id}>
              <Link href={`/provider/assets/${asset.permission_id}`} className="group flex items-center gap-4 py-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent text-brand"><CategoryIcon slug={asset.category_slug} className="size-6" /></span>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <span className="block font-medium group-hover:underline">{asset.asset_name}</span>
                  <span className="block text-sm text-slate-600">{[asset.brand, asset.model_number].filter(Boolean).join(" ")}{asset.customer_name && <> · {fill(t.ownedBy, { name: asset.customer_name })}</>}</span>
                  <span className="block text-sm text-muted-foreground">{fill(t.accessUntil, { date: formatDate(asset.expires_at) })}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-slate-400" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
