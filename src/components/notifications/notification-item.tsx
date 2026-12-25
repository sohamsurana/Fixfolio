"use client";

import { BellRing, ClipboardCheck, ShieldCheck, UserRoundCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { markRead } from "@/app/(app)/notifications/actions";
import { Badge } from "@/components/ui/badge";

const icons: Record<string, LucideIcon> = { warranty: ShieldCheck, access: UserRoundCheck, service_record: ClipboardCheck };

export function NotificationItem({ id, href, text, asset, date, kind, unread, newLabel }: {
  id: string; href: string; text: string; asset?: string; date: string; kind: string; unread: boolean; newLabel: string;
}) {
  const Icon = icons[kind] ?? BellRing;
  return (
    <li>
      <Link href={href} onClick={() => { if (unread) void markRead(id).catch(() => undefined); }} className="group flex items-start gap-3 py-3.5">
        <Icon className={`mt-0.5 size-5 shrink-0 ${unread ? "text-brand" : "text-slate-500"}`} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className={`block [overflow-wrap:anywhere] group-hover:underline ${unread ? "font-semibold" : ""}`}>{text}</span>
          {asset && <span className="block text-sm text-slate-600 [overflow-wrap:anywhere]">{asset}</span>}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1 text-sm tabular-nums text-muted-foreground">
          {date}{unread && <Badge className="bg-accent text-primary">{newLabel}</Badge>}
        </span>
      </Link>
    </li>
  );
}
