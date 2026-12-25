import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { allFeaturesLive } from "@/config/features";
import { getMessages } from "@/i18n";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {!allFeaturesLive && (
        <p className="bg-primary px-5 py-2 text-center text-sm text-primary-foreground">
          {getMessages().common.buildNote}
        </p>
      )}
      <SiteHeader />
      <main id="main" className="flex-1">{children}</main>
      <SiteFooter />
    </>
  );
}
