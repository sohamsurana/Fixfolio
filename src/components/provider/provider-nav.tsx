"use client";

import { ClipboardList, Store, Wrench, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Messages } from "@/i18n";
import { cn } from "@/lib/utils";

type Labels = Messages["app"]["provider"]["nav"];

/** `bar` sits at the bottom of a phone, like the household's own navigation. `row` goes in the header. */
export function ProviderNav({ t, layout }: { t: Labels; layout: "bar" | "row" }) {
  const pathname = usePathname();
  const isBar = layout === "bar";
  const items: { href: string; label: string; icon: LucideIcon; current: boolean }[] = [
    { href: "/provider", label: isBar ? t.assetsShort : t.assets, icon: Wrench, current: pathname === "/provider" || pathname.startsWith("/provider/assets/") },
    { href: "/provider/records", label: t.records, icon: ClipboardList, current: pathname === "/provider/records" },
    { href: "/provider/profile", label: t.profile, icon: Store, current: pathname === "/provider/profile" },
  ];
  return (
    <nav aria-label={t.label} className={isBar ? "fixed inset-x-0 bottom-0 z-30 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden" : "hidden lg:block"}>
      <ul className={isBar ? "mx-auto grid h-16 max-w-lg grid-cols-3" : "flex gap-1"}>
        {items.map(({ href, label, icon: Icon, current }) => (
          <li key={href}>
            <Link
              href={href} aria-current={current ? "page" : undefined}
              className={cn(
                "flex select-none items-center font-medium",
                isBar
                  ? "h-full w-full flex-col justify-center gap-1 text-xs text-muted-foreground transition-transform duration-150 ease-out active:scale-95 aria-[current=page]:text-brand"
                  : "h-10 gap-2.5 rounded-lg px-3 text-sm text-slate-600 transition-colors hover:bg-muted hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:text-primary",
              )}
            >
              <Icon className={isBar ? "size-[1.375rem]" : "size-[1.125rem]"} aria-hidden />{label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
