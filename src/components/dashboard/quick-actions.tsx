import { BellPlus, Plus, ScanLine, Wrench } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/i18n";

/** Actions from later stages are shown as plain text, so nothing here looks clickable and does nothing. */
export function QuickActions({ t, comingSoon }: { t: Messages["app"]["dashboard"]["quick"]; comingSoon: string }) {
  const later = [
    { label: t.scan, icon: ScanLine },
    { label: t.service, icon: Wrench },
    { label: t.reminder, icon: BellPlus },
  ];
  return (
    <div>
      <Button asChild variant="outline" className="w-full"><Link href="/assets/new"><Plus aria-hidden />{t.add}</Link></Button>
      <ul className="mt-3 divide-y text-sm">
        {later.map(({ label, icon: Icon }) => (
          <li key={label} className="flex items-center gap-2.5 py-2.5 text-muted-foreground last:pb-0">
            <Icon className="size-4 shrink-0" aria-hidden /><span className="flex-1">{label}</span><Badge>{comingSoon}</Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}
