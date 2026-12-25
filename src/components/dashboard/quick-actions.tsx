import { BellPlus, Plus, ScanLine, Wrench } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/i18n";

/** The one action from a later stage is shown as plain text, so nothing here looks clickable and does nothing. */
export function QuickActions({ t, comingSoon }: { t: Messages["app"]["dashboard"]["quick"]; comingSoon: string }) {
  const actions = [
    { label: t.add, icon: Plus, href: "/assets/new" },
    { label: t.service, icon: Wrench, href: "/service-history/new" },
    { label: t.reminder, icon: BellPlus, href: "/reminders/new" },
  ];
  return (
    <div>
      <ul className="grid gap-2">
        {actions.map(({ label, icon: Icon, href }) => (
          <li key={href}><Button asChild variant="outline" className="w-full justify-start"><Link href={href}><Icon aria-hidden />{label}</Link></Button></li>
        ))}
      </ul>
      <p className="mt-3 flex items-center gap-2.5 px-4 text-sm text-muted-foreground">
        <ScanLine className="size-4 shrink-0" aria-hidden /><span className="flex-1">{t.scan}</span><Badge>{comingSoon}</Badge>
      </p>
    </div>
  );
}
