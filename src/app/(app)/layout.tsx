import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { robots: { index: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  const { common } = getMessages();
  return (
    <>
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Logo href="/dashboard" />
          <form action="/auth/signout" method="post">
            <Button type="submit" variant="ghost" size="sm">{common.signOut}</Button>
          </form>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 sm:py-12">{children}</main>
    </>
  );
}
