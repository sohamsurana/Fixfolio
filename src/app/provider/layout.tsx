import { House } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { ProviderNav } from "@/components/provider/provider-nav";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/toaster";
import { getMessages } from "@/i18n";
import { requireUser } from "@/lib/auth/user";
import { getTechnician } from "@/lib/provider/data";

const { app, common } = getMessages();
export const metadata: Metadata = { robots: { index: false } };

/** Kept apart from the household's pages, so that nobody mixes up a customer's things with their own. */
export default async function ProviderLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  const technician = await getTechnician();
  const t = app.provider;
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-x-6 px-4 sm:px-6 lg:h-16">
          <div className="flex min-w-0 items-center gap-2.5">
            <Logo href="/provider" />
            <span className="truncate border-l pl-2.5 text-sm text-muted-foreground max-sm:hidden">{t.area}</span>
          </div>
          {technician && <ProviderNav t={t.nav} layout="row" />}
          <div className="-mr-3 ml-auto flex items-center">
            <Button asChild variant="ghost" size="sm"><Link href="/onboarding?home=1"><House aria-hidden />{t.nav.home}</Link></Button>
            <form action="/auth/signout" method="post"><Button type="submit" variant="ghost" size="sm">{common.signOut}</Button></form>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:pb-16 lg:pt-10">{children}</main>
      {technician && <ProviderNav t={t.nav} layout="bar" />}
      <Toaster />
    </div>
  );
}
