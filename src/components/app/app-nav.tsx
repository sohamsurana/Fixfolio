"use client";

import { Bell, BellRing, ChartColumn, Ellipsis, FileText, House, Package, Plus, Settings, Store, UserRound, UserRoundCheck, Wrench, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { ThemePicker } from "@/components/settings/theme-picker";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/i18n";

type Labels = Messages["app"]["nav"];
type Item = { href: string; label: string; icon: LucideIcon };

const destinations = (t: Labels) => ({
  dashboard: { href: "/dashboard", label: t.dashboard, icon: House },
  assets: { href: "/assets", label: t.assets, icon: Package },
  service: { href: "/service-history", label: t.service, icon: Wrench },
  reminders: { href: "/reminders", label: t.reminders, icon: BellRing },
  documents: { href: "/documents", label: t.documents, icon: FileText },
  technicians: { href: "/technicians", label: t.technicians, icon: UserRoundCheck },
  analytics: { href: "/analytics", label: t.analytics, icon: ChartColumn },
  profile: { href: "/profile", label: t.profile, icon: UserRound },
  settings: { href: "/settings", label: t.settings, icon: Settings },
}) satisfies Record<string, Item>;

function useIsCurrent() {
  const pathname = usePathname();
  return (href: string) =>
    // Scanning is another way to add, so it belongs to "Add" and not to "Assets".
    href === "/assets/new"
      ? pathname === href || pathname === "/assets/scan"
      : pathname === href || (pathname.startsWith(`${href}/`) && pathname !== "/assets/new" && pathname !== "/assets/scan");
}

const providerArea = (t: Labels): Item => ({ href: "/provider", label: t.provider, icon: Store });

export function SideNav({ t, isTechnician }: { t: Labels; isTechnician: boolean }) {
  const isCurrent = useIsCurrent();
  return (
    <nav aria-label={t.label} className="space-y-1">
      {[...Object.values(destinations(t)), ...(isTechnician ? [providerArea(t)] : [])].map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isCurrent(href) ? "page" : undefined}
          className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-muted hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:text-primary"
        >
          <Icon className="size-[1.125rem]" aria-hidden />{label}
        </Link>
      ))}
    </nav>
  );
}

/** `unread` is the full sentence for screen readers. The dot is enough for everyone else. */
export function NotificationsLink({ label, unread, className }: { label: string; unread: string | null; className?: string }) {
  const isCurrent = useIsCurrent()("/notifications");
  return (
    <Button asChild variant="ghost" size="icon" className={className}>
      <Link href="/notifications" aria-label={unread ? `${label}, ${unread}` : label} title={unread ?? label} aria-current={isCurrent ? "page" : undefined}>
        <span className="relative">
          <Bell className="size-5!" aria-hidden />
          {unread && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-card bg-destructive" aria-hidden />}
        </span>
      </Link>
    </Button>
  );
}

const tabStyles =
  "flex h-full w-full select-none flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground transition-transform duration-150 ease-out active:scale-95 aria-[current=page]:text-brand";

/** Within reach of a thumb. "Add" sits in the middle because it is what people come back to do. */
export function TabBar({ t, theme, isTechnician }: { t: Labels; theme: Messages["theme"]; isTechnician: boolean }) {
  const isCurrent = useIsCurrent();
  const [open, setOpen] = useState(false);
  const { dashboard, assets, reminders, service, documents, technicians, analytics, profile, settings } = destinations(t);
  const items: Item[] = [dashboard, assets, { href: "/assets/new", label: t.addShort, icon: Plus }, reminders];
  const more: Item[] = [service, documents, technicians, analytics, profile, settings, ...(isTechnician ? [providerArea(t)] : [])];
  return (
    <nav aria-label={t.label} className="fixed inset-x-0 bottom-0 z-30 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {items.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link href={href} aria-current={isCurrent(href) ? "page" : undefined} className={tabStyles}>
              <Icon className="size-[1.375rem]" aria-hidden />{label}
            </Link>
          </li>
        ))}
        <li>
          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger className={tabStyles} aria-current={more.some(({ href }) => isCurrent(href)) ? "page" : undefined}>
              <Ellipsis className="size-[1.375rem]" aria-hidden />{t.more}
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in lg:hidden" />
              <Dialog.Content
                aria-describedby={undefined}
                className="fixed inset-x-0 bottom-0 z-50 rounded-t-2xl bg-popover px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2.5 shadow-xl data-[state=closed]:animate-rise-out data-[state=open]:animate-rise-in lg:hidden"
              >
                <div className="flex items-center justify-between">
                  <Dialog.Title className="px-2 text-sm font-medium text-muted-foreground">{t.more}</Dialog.Title>
                  <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label={t.closeMore}><X className="size-5!" aria-hidden /></Button></Dialog.Close>
                </div>
                <ul>
                  {more.map(({ href, label, icon: Icon }) => (
                    <li key={href}>
                      <Link
                        href={href} onClick={() => setOpen(false)} aria-current={isCurrent(href) ? "page" : undefined}
                        className="flex h-13 select-none items-center gap-3.5 rounded-lg px-2 text-base font-medium active:bg-muted aria-[current=page]:text-brand"
                      >
                        <Icon className="size-5 text-slate-500" aria-hidden />{label}
                      </Link>
                    </li>
                  ))}
                </ul>
                <ThemePicker t={theme} showLabel className="mt-2 border-t px-2 pt-3" />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </li>
      </ul>
    </nav>
  );
}
