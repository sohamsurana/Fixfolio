import { BellPlus, Plus, ScanLine, Wrench } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/i18n";

export function QuickActions({ t }: { t: Messages["app"]["dashboard"]["quick"] }) {
  const actions = [
    { label: t.add, icon: Plus, href: "/assets/new" },
    { label: t.scan, icon: ScanLine, href: "/assets/scan" },
    { label: t.service, icon: Wrench, href: "/service-history/new" },
    { label: t.reminder, icon: BellPlus, href: "/reminders/new" },
  ];
  return (
    <ul className="grid gap-2">
      {actions.map(({ label, icon: Icon, href }) => (
        <li key={href}><Button asChild variant="outline" className="w-full justify-start"><Link href={href}><Icon aria-hidden />{label}</Link></Button></li>
      ))}
    </ul>
  );
}
