import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SideNav, TabBar } from "@/components/app/app-nav";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/toaster";
import { getMessages } from "@/i18n";
import { requireViewer } from "@/lib/auth/viewer";

export const metadata: Metadata = { robots: { index: false } };

function SignOut({ label, className }: { label: string; className?: string }) {
  return (
    <form action="/auth/signout" method="post" className={className}>
      <Button type="submit" variant="ghost" size="sm">{label}</Button>
    </form>
  );
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireViewer();
  const { common, app } = getMessages();
  return (
    <div className="flex-1 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-card p-4 lg:flex">
        <Logo href="/dashboard" className="px-2 py-1" />
        <Button asChild className="mt-6">
          <Link href="/assets/new"><Plus aria-hidden />{app.nav.add}</Link>
        </Button>
        <div className="mt-6"><SideNav t={app.nav} /></div>
        <div className="mt-auto border-t pt-4">
          <p className="truncate px-3 text-sm font-medium" title={viewer.household.name}>{viewer.household.name}</p>
          <p className="truncate px-3 text-sm text-muted-foreground" title={viewer.email}>{viewer.email}</p>
          <SignOut label={common.signOut} className="mt-2" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="flex h-14 items-center justify-between border-b bg-card px-4 sm:px-6 lg:hidden">
          <Logo href="/dashboard" />
          <SignOut label={common.signOut} className="-mr-3" />
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">{children}</main>
      </div>
      <TabBar t={app.nav} />
      <Toaster />
    </div>
  );
}
