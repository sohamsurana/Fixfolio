"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function MobileNav({
  links,
  labels,
}: {
  links: { href: string; label: string }[];
  labels: { menu: string; closeMenu: string; login: string; getStarted: string };
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button variant="ghost" size="icon" className="-mr-2 md:hidden" aria-label={labels.menu}>
          <Menu className="size-5!" aria-hidden />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/40 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 flex w-[min(20rem,85vw)] flex-col overflow-y-auto overscroll-contain bg-card px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-2.5 shadow-xl data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in"
        >
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-sm font-medium text-muted-foreground">{labels.menu}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" className="-mr-2" aria-label={labels.closeMenu}>
                <X className="size-5!" aria-hidden />
              </Button>
            </Dialog.Close>
          </div>
          <nav className="mt-2 flex flex-col divide-y">
            {links.map((link) => (
              <Link key={link.href} href={link.href} onClick={close} className="py-3.5 text-lg font-medium">
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto grid gap-2.5 pt-8">
            <Button asChild variant="outline">
              <Link href="/login" onClick={close}>{labels.login}</Link>
            </Button>
            <Button asChild>
              <Link href="/register" onClick={close}>{labels.getStarted}</Link>
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
