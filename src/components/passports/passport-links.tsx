import { Plus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { fill, getMessages } from "@/i18n";
import type { AssetDetail } from "@/lib/assets/data";
import { formatDate } from "@/lib/format";
import type { Passport } from "@/lib/passports/data";
import { StopPassport } from "./stop-passport";

const t = getMessages().app.passport;

function extras(passport: Passport) {
  return [
    passport.include_serial_number && t.extrasShort.serial,
    passport.include_purchase_price && t.extrasShort.price,
    passport.include_service_costs && t.extrasShort.costs,
    passport.include_documents && t.extrasShort.documents,
  ].filter(Boolean).join(", ");
}

/** The way to a new passport, and the links that are out there now. */
export function PassportLinks({ asset, passports }: { asset: AssetDetail; passports: Passport[] }) {
  return (
    <section className="mt-10 border-t pt-7">
      <h2 className="text-lg font-semibold">{t.tabTitle}</h2>
      <p className="mt-1 max-w-prose leading-relaxed text-slate-600">{t.tabBody}</p>
      <Button asChild className="mt-4" variant={passports.length > 0 ? "outline" : "default"}>
        <Link href={`/assets/${asset.id}/passport`}><Plus aria-hidden />{passports.length > 0 ? t.another : t.create}</Link>
      </Button>
      {passports.length > 0 && (
        <>
          <h3 className="mb-2 mt-7 font-semibold">{t.activeTitle}</h3>
          <ul className="divide-y border-y">
            {passports.map((passport) => (
              <li key={passport.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 py-4">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-medium tabular-nums">{fill(t.until, { date: formatDate(passport.expires_at) })}</p>
                  <p className="text-sm tabular-nums text-muted-foreground">{fill(t.madeOn, { date: formatDate(passport.created_at) })}</p>
                  {extras(passport) && <p className="text-sm text-muted-foreground">{fill(t.includes, { list: extras(passport) })}</p>}
                </div>
                <StopPassport
                  id={passport.id} label={t.stop} done={t.stopped}
                  labels={{ title: t.stopTitle, body: t.stopBody, confirm: t.stop, working: t.stopping, cancel: t.keep, failed: t.failed }}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
