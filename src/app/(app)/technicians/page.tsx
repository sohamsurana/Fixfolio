import { ChevronDown, Plus, UserRoundCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { EndAccess } from "@/components/technicians/end-access";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { fill, getMessages } from "@/i18n";
import { formatDate, formatINR } from "@/lib/format";
import { listPendingRecords, listTechnicians, type TechnicianAccess } from "@/lib/technicians/data";
import { endedAt } from "@/lib/technicians/validation";

const { app } = getMessages();
const t = app.technicians;
export const metadata: Metadata = { title: t.title };

export default async function TechniciansPage() {
  const [everyone, waiting] = await Promise.all([listTechnicians(), listPendingRecords()]);
  const people = everyone ?? [];
  const active = people.filter((person) => person.access === "active");
  const invited = people.filter((person) => person.access === "waiting");
  const past = people.filter((person) => person.access !== "active" && person.access !== "waiting");
  const invite = <Button asChild><Link href="/technicians/new"><Plus aria-hidden />{t.invite}</Link></Button>;

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.title} intro={people.length + waiting.length > 0 ? t.intro : undefined}>{people.length > 0 && invite}</PageHeader>
      {!everyone && <Notice tone="info" className="mb-6">{app.databaseUpdate}</Notice>}
      <div className="space-y-10">
        {waiting.length > 0 && (
          <Section title={t.waitingTitle}>
            {waiting.map((record) => (
              <li key={record.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 py-4">
                <div className="min-w-0 flex-1 basis-64">
                  <p className="font-medium [overflow-wrap:anywhere]">{record.description || app.serviceTypes[record.service_type as keyof typeof app.serviceTypes]}</p>
                  <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{[record.asset.name, record.provider_name, formatDate(record.service_date)].filter(Boolean).join(" · ")}</p>
                </div>
                <span className="font-medium tabular-nums">{formatINR(record.total_amount)}</span>
                <Button asChild size="sm"><Link href={`/service-history/${record.id}/review`}>{t.review}</Link></Button>
              </li>
            ))}
          </Section>
        )}
        {everyone && people.length === 0 && (
          <EmptyState icon={UserRoundCheck} title={t.emptyTitle} body={t.emptyBody} className="rounded-xl border bg-card p-5 sm:p-8">{invite}</EmptyState>
        )}
        {active.length > 0 && <Section title={t.activeTitle}>{active.map((person) => <Person key={person.id} person={person} />)}</Section>}
        {invited.length > 0 && <Section title={t.invitedTitle}>{invited.map((person) => <Person key={person.id} person={person} />)}</Section>}
        {past.length > 0 && (
          <details className="group">
            <summary className="flex w-fit list-none items-center gap-2 rounded-md py-1 text-lg font-semibold [&::-webkit-details-marker]:hidden">
              {t.endedTitle}<ChevronDown className="size-4 text-muted-foreground transition-transform duration-150 ease-out group-open:rotate-180" aria-hidden />
            </summary>
            <ul className="mt-2 divide-y border-y">{past.map((person) => <Person key={person.id} person={person} />)}</ul>
          </details>
        )}
      </div>
      {people.length > 0 && <p className="mt-8 max-w-prose text-sm leading-relaxed text-muted-foreground">{t.notChecked}</p>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section><h2 className="mb-2 text-lg font-semibold">{title}</h2><ul className="divide-y border-y">{children}</ul></section>;
}

function when(person: TechnicianAccess) {
  switch (person.access) {
    case "active": return fill(t.until, { date: formatDate(person.expires_at) });
    case "waiting": return fill(t.linkUntil, { date: formatDate(person.expires_at) });
    case "expired": return t.neverAccepted;
    case "cancelled": return fill(t.cancelled, { date: formatDate(person.revoked_at!) });
    case "ended": return fill(t.endedOn, { date: formatDate(endedAt(person)) });
  }
}

function Person({ person }: { person: TechnicianAccess }) {
  const name = person.business_name ?? person.invite_name ?? "";
  const contact = person.accepted_at ? [
    person.contact_phone && { href: `tel:${person.contact_phone}`, text: person.contact_phone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2") },
    person.contact_email && { href: `mailto:${person.contact_email}`, text: person.contact_email },
  ].filter((item) => item !== null && item !== "") : [];
  const place = person.accepted_at ? [person.city, person.state].filter(Boolean).join(", ") : "";
  const isActive = person.access === "active";
  return (
    <li className="flex flex-wrap items-start gap-x-5 gap-y-3 py-4">
      <div className="min-w-0 flex-1 basis-64 text-sm leading-relaxed text-slate-600 [overflow-wrap:anywhere]">
        <p className="text-base font-medium text-foreground">
          {name}{person.invite_name && person.invite_name !== name && <span className="font-normal text-muted-foreground"> ({person.invite_name})</span>}
        </p>
        <p><Link href={`/assets/${person.asset_id}?tab=service`} className="font-medium text-brand hover:underline">{person.asset_name}</Link> · {when(person)}</p>
        {(isActive || person.access === "waiting") && <p>{person.can_view_history ? t.withHistory : t.withoutHistory}</p>}
        {(contact.length > 0 || place) && (
          <p className="flex flex-wrap gap-x-4">
            {contact.map(({ href, text }) => <a key={href} href={href} className="text-brand hover:underline">{text}</a>)}
            {place && <span>{place}</span>}
          </p>
        )}
      </div>
      {isActive && (
        <EndAccess id={person.id} label={t.end} done={t.ended} labels={{ title: fill(t.endTitle, { name }), body: fill(t.endBody, { asset: person.asset_name }), confirm: t.end, working: t.ending, cancel: t.keep, failed: t.failed }} />
      )}
      {person.access === "waiting" && (
        <EndAccess id={person.id} label={t.cancelInvite} done={t.cancelDone} labels={{ title: fill(t.cancelTitle, { name }), body: t.cancelBody, confirm: t.cancelInvite, working: t.cancelling, cancel: t.keep, failed: t.failed }} />
      )}
    </li>
  );
}
