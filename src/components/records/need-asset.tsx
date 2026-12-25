import { Package, Plus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getMessages } from "@/i18n";

/** Shown in place of a form that needs an asset when there are none yet. */
export function NeedAsset({ body }: { body?: string }) {
  const { records, nav } = getMessages().app;
  return (
    <EmptyState icon={Package} title={records.needAssetTitle} body={body ?? records.needAssetBody} className="rounded-xl border bg-card p-5 sm:p-8">
      <Button asChild><Link href="/assets/new"><Plus aria-hidden />{nav.add}</Link></Button>
    </EmptyState>
  );
}
