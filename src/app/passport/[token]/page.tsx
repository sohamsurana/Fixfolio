import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { PassportReportView } from "@/components/passports/passport-report";
import { Button } from "@/components/ui/button";
import { fill, getMessages } from "@/i18n";
import { todayInIndia } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { openPassport } from "@/lib/passports/data";

const { app } = getMessages();
const t = app.passportReport;
// The address is the key to the report, so it must not be indexed or passed on to other sites. The
// title says nothing about the asset, because chat apps show it before anyone opens the link.
export const metadata: Metadata = {
  title: t.title,
  description: t.pitch,
  openGraph: { title: t.title, description: t.pitch, siteName: "Fixfolio", locale: "en_IN", type: "website" },
  robots: { index: false },
  referrer: "no-referrer",
};

export default async function PassportPage({ params }: PageProps<"/passport/[token]">) {
  const passport = await openPassport((await params).token);
  const { passportReport, warranty, conditions, serviceTypes, documentKinds } = app;
  return (
    <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 pb-16 pt-8 sm:pt-14">
      <div className="flex items-center justify-between gap-4">
        <Logo />
        {passport && <span className="text-sm text-muted-foreground">{t.title}</span>}
      </div>
      <div className="mt-8 sm:rounded-xl sm:border sm:bg-card sm:p-8">
        {passport ? (
          <>
            <PassportReportView
              report={passport.report} today={todayInIndia()}
              t={{ passportReport, warranty, conditions, serviceTypes, documentKinds, warrantyTypes: app.asset.warrantyTypes }}
            />
            <p className="mt-6 text-sm tabular-nums text-muted-foreground">{fill(t.made, { date: formatDate(passport.created_at), date2: formatDate(passport.expires_at) })}</p>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold">{t.goneTitle}</h1>
            <p className="mt-3 leading-relaxed text-slate-600">{t.goneBody}</p>
          </>
        )}
      </div>
      <p className="mt-10 leading-relaxed text-slate-600">{t.pitch}</p>
      <Button asChild variant="outline" className="mt-3 self-start"><Link href="/how-it-works">{t.pitchAction}</Link></Button>
    </main>
  );
}
