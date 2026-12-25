"use client";

import { House, Package, Plus, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Messages } from "@/i18n";

type Labels = Messages["app"]["nav"];
type Item = { href: string; label: string; icon: LucideIcon };

const destinations = (t: Labels): Item[] => [
  { href: "/dashboard", label: t.dashboard, icon: House },
  { href: "/assets", label: t.assets, icon: Package },
  { href: "/profile", label: t.profile, icon: UserRound },
];

function useIsCurrent() {
  const pathname = usePathname();
  return (href: string) =>
    href === "/assets/new"
      ? pathname === href
      : pathname === href || (pathname.startsWith(`${href}/`) && pathname !== "/assets/new");
}

export function SideNav({ t }: { t: Labels }) {
  const isCurrent = useIsCurrent();
  return (
    <nav aria-label={t.label} className="space-y-1">
      {destinations(t).map(({ href, label, icon: Icon }) => (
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

/** Within reach of a thumb. "Add" sits in the middle because it is what people come back to do. */
export function TabBar({ t }: { t: Labels }) {
  const isCurrent = useIsCurrent();
  const [home, assets, profile] = destinations(t);
  const items = [home, assets, { href: "/assets/new", label: t.addShort, icon: Plus }, profile];
  return (
    <nav aria-label={t.label} className="fixed inset-x-0 bottom-0 z-30 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-4">
        {items.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={isCurrent(href) ? "page" : undefined}
              className="flex h-full select-none flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground transition-transform duration-150 ease-out active:scale-95 aria-[current=page]:text-brand"
            >
              <Icon className="size-[1.375rem]" aria-hidden />{label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
