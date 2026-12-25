import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n";
import { MobileNav } from "./mobile-nav";

export function SiteHeader() {
  const { nav, common } = getMessages();
  const links = [
    { href: "/features", label: nav.features },
    { href: "/how-it-works", label: nav.howItWorks },
    { href: "/pricing", label: nav.pricing },
    { href: "/about", label: nav.about },
    { href: "/contact", label: nav.contact },
  ];

  return (
    <header className="sticky top-0 z-30 border-b bg-card">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5 md:gap-3 lg:gap-6 sm:px-8">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="whitespace-nowrap rounded-md px-3 py-2 text-[0.9375rem] text-slate-600 transition-colors md:max-lg:px-2 hover:text-foreground">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Button asChild variant="ghost" size="sm"><Link href="/login">{common.login}</Link></Button>
          <Button asChild size="sm"><Link href="/register">{common.getStarted}</Link></Button>
        </div>
        <MobileNav
          links={links}
          labels={{ menu: common.menu, closeMenu: common.closeMenu, login: common.login, getStarted: common.getStarted }}
        />
      </div>
    </header>
  );
}
