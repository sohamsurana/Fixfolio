import { BadgeCheck, PencilLine } from "lucide-react";
import { CategoryIcon } from "@/components/assets/category-icon";
import { DetailsList } from "@/components/assets/details-list";
import { WarrantyBadge } from "@/components/assets/warranty-badge";
import { fill, plural, type Messages } from "@/i18n";
import { warrantyStatus } from "@/lib/assets/warranty";
import { formatDate, formatINR } from "@/lib/format";
import type { PassportReport } from "@/lib/passports/report";

export type PassportText = Pick<Messages["app"], "passportReport" | "warranty" | "conditions" | "serviceTypes" | "documentKinds"> & {
  warrantyTypes: Messages["app"]["asset"]["warrantyTypes"];
};

/** What a buyer sees. The owner's preview draws the very same thing, one heading level lower. */
export function PassportReportView({ report, t, today, preview = false }: { report: PassportReport; t: PassportText; today: string; preview?: boolean }) {
  const r = t.passportReport;
  const Title = preview ? "h3" : "h1";
  const Heading = preview ? "h4" : "h2";
  const heading = "mb-2 text-lg font-semibold";
  const confirmed = report.services.filter((service) => service.confirmed).length;
  const row = (label: string, value: string | null | undefined) => ({ label, value: value || r.notGiven, empty: !value });

  return (
    <article className="space-y-9">
      <header className="flex items-start gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-accent text-brand"><CategoryIcon slug={report.category_slug} className="size-7" /></span>
        <div className="min-w-0">
          <Title className="text-2xl font-semibold leading-tight [overflow-wrap:anywhere]">{report.name}</Title>
          <p className="mt-1 text-slate-600 [overflow-wrap:anywhere]">{report.brand} · {r.sharedBy}</p>
        </div>
      </header>

      <section>
        <Heading className={heading}>{r.details}</Heading>
        <DetailsList
          rows={[
            row(r.category, report.category),
            row(r.model, report.model_number),
            ...(report.serial_number === undefined ? [] : [row(r.serial, report.serial_number)]),
            row(r.bought, report.purchase_date && formatDate(report.purchase_date)),
            ...(report.purchase_price === undefined ? [] : [row(r.price, report.purchase_price === null ? null : formatINR(report.purchase_price))]),
            row(r.condition, report.condition && t.conditions[report.condition as keyof typeof t.conditions]),
          ]}
        />
      </section>

      <section>
        {/* The badge says "Ending soon" or "No warranty date", which needs the heading beside it. */}
        <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Heading className="text-lg font-semibold">{r.warranty}</Heading>
          <WarrantyBadge state={warrantyStatus(report.warranties, today).state} t={t.warranty} />
        </div>
        {report.warranties.length > 0 && (
          <ul className="divide-y border-y text-[0.9375rem]">
            {report.warranties.map((warranty, index) => (
              <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-3">
                <span className="font-medium">{t.warrantyTypes[warranty.type as keyof typeof t.warrantyTypes] ?? r.warranty}</span>
                <span className="tabular-nums text-slate-600">
                  {[
                    warranty.start_date && fill(r.warrantyStarts, { date: formatDate(warranty.start_date) }),
                    warranty.end_date ? fill(r.warrantyUntil, { date: formatDate(warranty.end_date) }) : r.warrantyNoEnd,
                  ].filter(Boolean).join(" ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <Heading className={heading}>{r.services}</Heading>
        {report.services.length === 0 ? <p className="leading-relaxed text-slate-600">{r.servicesNone}</p> : (
          <>
            <p className="mb-3 text-sm text-slate-600">{[plural(r.summary, report.services.length), fill(r.summaryConfirmed, { count: confirmed })].join(", ")}</p>
            <ol className="divide-y border-y text-[0.9375rem]">
              {report.services.map((service, index) => {
                const type = t.serviceTypes[service.type as keyof typeof t.serviceTypes] ?? service.type;
                return (
                  <li key={index} className="py-3.5">
                    <div className="flex items-start justify-between gap-4">
                      <p className="min-w-0 font-medium [overflow-wrap:anywhere]">{service.description || type}</p>
                      {service.total !== undefined && <p className="shrink-0 font-medium tabular-nums">{formatINR(service.total)}</p>}
                    </div>
                    <p className="text-sm tabular-nums text-muted-foreground">{[formatDate(service.date), service.description && type].filter(Boolean).join(" · ")}</p>
                    {service.parts.length > 0 && (
                      <p className="mt-0.5 text-sm text-slate-600 [overflow-wrap:anywhere]">
                        {fill(r.parts, { parts: service.parts.map((part) => (part.quantity > 1 ? `${part.name} × ${part.quantity}` : part.name)).join(", ") })}
                      </p>
                    )}
                    {service.confirmed
                      ? <p className="mt-1 flex items-center gap-1 text-sm font-medium text-success-foreground"><BadgeCheck className="size-4 shrink-0" aria-hidden />{r.confirmed}</p>
                      : <p className="mt-1 flex items-center gap-1 text-sm text-slate-600"><PencilLine className="size-3.5 shrink-0" aria-hidden />{r.unconfirmed}</p>}
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </section>

      {report.documents && (
        <section>
          <Heading className={heading}>{r.documents}</Heading>
          <p className="font-medium">
            {report.documents.length === 0 ? r.documentsNone : report.documents.map(({ kind, count }) => {
              const label = t.documentKinds[kind as keyof typeof t.documentKinds] ?? kind;
              return count > 1 ? `${label} × ${count}` : label;
            }).join(", ")}
          </p>
          {report.documents.length > 0 && <p className="mt-1 text-sm leading-relaxed text-slate-600">{r.documentsHint}</p>}
        </section>
      )}

      <section className="rounded-xl bg-slate-100 p-4 sm:p-5">
        <Heading className="mb-2 font-semibold">{r.aboutTitle}</Heading>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">{r.about.map((line) => <li key={line}>{line}</li>)}</ul>
      </section>
    </article>
  );
}
