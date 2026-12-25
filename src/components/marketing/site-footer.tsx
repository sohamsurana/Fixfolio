import Link from "next/link";
import { Logo } from "@/components/logo";
import { ThemePicker } from "@/components/settings/theme-picker";
import { getMessages } from "@/i18n";

export function SiteFooter() {
  const { nav, common, tagline, footer, theme } = getMessages();
  const groups = [
    { title: nav.product, links: [["/features", nav.features], ["/how-it-works", nav.howItWorks], ["/pricing", nav.pricing]] },
    { title: nav.company, links: [["/about", nav.about], ["/contact", nav.contact], ["/login", common.login]] },
    { title: nav.legal, links: [["/privacy", nav.privacy], ["/terms", nav.terms]] },
  ];
  return (
    <footer className="border-t bg-card">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.5fr_2fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted-foreground">{tagline}</p>
          <ThemePicker t={theme} className="mt-6" />
          <p className="mt-6 text-sm text-muted-foreground">© 2026 {footer.rights}</p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {groups.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <p className="text-sm font-medium">{group.title}</p>
              <ul className="mt-2">
                {group.links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className="inline-block py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">{label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
    </footer>
  );
}
