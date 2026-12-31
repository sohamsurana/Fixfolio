import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { NotificationsLink, SideNav, TabBar } from "@/components/app/app-nav";
import { AssetSearch } from "@/components/app/asset-search";
import { Logo } from "@/components/logo";
import { KeepDevice } from "@/components/notifications/keep-device";
import { ThemePicker } from "@/components/settings/theme-picker";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/toaster";
import { getMessages, plural } from "@/i18n";
import { requireViewer } from "@/lib/auth/viewer";
import { countUnread } from "@/lib/notifications/data";
import { getTechnician } from "@/lib/provider/data";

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
  const { common, app, theme } = getMessages();
  const [count, technician] = await Promise.all([countUnread(), getTechnician()]);
  const isTechnician = technician !== null;
  const bell = { label: app.nav.notifications, unread: count > 0 ? plural(app.notifications.unread, count) : null };
  return (
    <div className="flex-1 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-card p-4 lg:flex">
        <div className="flex items-center justify-between">
          <Logo href="/dashboard" className="px-2 py-1" />
          <NotificationsLink {...bell} />
        </div>
        <AssetSearch t={app.search} warranty={app.warranty} shortcut className="mt-6" />
        <Button asChild className="mt-2.5">
          <Link href="/assets/new"><Plus aria-hidden />{app.nav.add}</Link>
        </Button>
        <div className="mt-6"><SideNav t={app.nav} isTechnician={isTechnician} /></div>
        <div className="mt-auto border-t pt-4">
          <p className="truncate px-3 text-sm font-medium" title={viewer.household.name}>{viewer.household.name}</p>
          <p className="truncate px-3 text-sm text-muted-foreground" title={viewer.email}>{viewer.email}</p>
          <div className="mt-2 flex items-center justify-between gap-2"><SignOut label={common.signOut} /><ThemePicker t={theme} /></div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="flex h-14 items-center justify-between border-b bg-card px-4 sm:px-6 lg:hidden">
          <Logo href="/dashboard" />
          <div className="-mr-3 flex items-center"><AssetSearch t={app.search} warranty={app.warranty} /><NotificationsLink {...bell} /><SignOut label={common.signOut} /></div>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">{children}</main>
      </div>
      <TabBar t={app.nav} theme={theme} isTechnician={isTechnician} />
      <KeepDevice userId={viewer.id} />
      <Toaster />
    </div>
  );
}
