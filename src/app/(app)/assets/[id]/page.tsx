import { BadgeIndianRupee, BellRing, Download, FileText, Pencil, Plus, ShieldQuestionMark, UserRoundCheck, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AssetLedger } from "@/components/assets/asset-ledger";
import { AssetPhoto } from "@/components/assets/asset-photo";
import { AssetTabs } from "@/components/assets/asset-tabs";
import { DeleteAssetButton } from "@/components/assets/delete-buttons";
import { DetailsList } from "@/components/assets/details-list";
import { WarrantyBadge } from "@/components/assets/warranty-badge";
import { DocumentList } from "@/components/records/document-list";
import { PassportLinks } from "@/components/passports/passport-links";
import { ReminderList } from "@/components/records/reminder-list";
import { ServiceList } from "@/components/records/service-list";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { fill, getMessages, plural } from "@/i18n";
import { findInterval } from "@/lib/assets/input";
import { COUNTED_RECORDS, getAsset, type AssetDetail } from "@/lib/assets/data";
import { warrantyStatus, type WarrantyStatus } from "@/lib/assets/warranty";
import { totalSpend } from "@/lib/dashboard/summary";
import { monthsBetween, todayInIndia } from "@/lib/dates";
import { formatDate, formatINR } from "@/lib/format";
import { listPassports, type Passport } from "@/lib/passports/data";
import { alertChoices } from "@/lib/reminders/schedule";

const { app } = getMessages();
const t = app.asset;

export async function generateMetadata({ params }: PageProps<"/assets/[id]">): Promise<Metadata> {
  const asset = await getAsset((await params).id);
  return { title: asset?.name ?? app.notFound.title };
}

export default async function AssetPage({ params, searchParams }: PageProps<"/assets/[id]">) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);
  const [asset, passports] = await Promise.all([getAsset(id), listPassports(id)]);
  if (!asset) notFound();
  const today = todayInIndia();
  const props = { asset, today };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-1 basis-80 gap-4 sm:gap-5">
          <AssetPhoto url={asset.imageUrl} slug={asset.category.slug} className="size-24 rounded-xl sm:size-28" iconClassName="size-10" />
          <div className="min-w-0 self-center">
            <h1 className="text-2xl font-semibold leading-tight [overflow-wrap:anywhere] sm:text-3xl">{asset.name}</h1>
            <p className="mt-1 text-slate-600 [overflow-wrap:anywhere]">{[asset.brand, asset.category.name].join(" · ")}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
              <WarrantyBadge state={asset.warrantyStatus.state} t={app.warranty} />
              {timeLeft(asset.warrantyStatus)}
            </p>
          </div>
        </div>
        <div className="flex gap-1.5">
          <Button asChild variant="outline" size="sm"><Link href={`/assets/${asset.id}/edit`}><Pencil aria-hidden />{t.edit}</Link></Button>
          <DeleteAssetButton
            id={asset.id}
            label={t.delete}
            done={fill(t.deleted, { name: asset.name })}
            labels={{ title: fill(t.deleteTitle, { name: asset.name }), body: t.deleteBody, confirm: t.deleteConfirm, working: t.deleting, cancel: app.common.cancel, failed: t.deleteFailed }}
          />
        </div>
      </div>
      <AssetTabs
        label={t.tabsLabel}
        initial={typeof tab === "string" ? tab : undefined}
        tabs={[
          { id: "overview", label: t.tabs.overview, content: <Overview {...props} /> },
          { id: "service", label: t.tabs.service, content: <ServiceHistory {...props} /> },
          { id: "documents", label: t.tabs.documents, content: <Documents {...props} /> },
          { id: "warranty", label: t.tabs.warranty, content: <Warranty {...props} /> },
          { id: "maintenance", label: t.tabs.maintenance, content: <Maintenance {...props} /> },
          { id: "resale", label: t.tabs.resale, content: <Resale {...props} passports={passports} /> },
        ]}
      />
    </>
  );
}

type TabProps = { asset: AssetDetail; today: string };

function timeLeft(status: WarrantyStatus) {
  if (status.state === "unknown") return null;
  if (status.daysLeft === 0) return app.warranty.endsToday;
  const days = plural(app.units.day, Math.abs(status.daysLeft));
  return fill(status.daysLeft > 0 ? app.warranty.daysLeft : app.warranty.endedAgo, { days });
}

function age(purchaseDate: string, today: string) {
  const months = monthsBetween(purchaseDate, today);
  if (months < 1) return t.ageNew;
  const years = Math.floor(months / 12);
  return [years && plural(app.units.year, years), months % 12 && plural(app.units.month, months % 12)].filter(Boolean).join(", ");
}

/** A details row that says plainly when nothing has been entered. */
const row = (label: string, value: string | null) => ({ label, value: value ?? app.common.notAdded, empty: value === null });

function EditLink({ id, children, focus }: { id: string; children: React.ReactNode; focus?: string }) {
  return <Button asChild variant="outline"><Link href={`/assets/${id}/edit${focus ? `#${focus}` : ""}`}>{children}</Link></Button>;
}

/** "Every 6 months, next due 14/06/2027", or null without a running interval. */
function serviceInterval(asset: AssetDetail) {
  const interval = findInterval(asset);
  if (!interval?.repeat_every || !interval.repeat_unit) return null;
  const every = plural(app.reminders.every[interval.repeat_unit as keyof typeof app.reminders.every], interval.repeat_every);
  return fill(t.serviceIntervalValue, { every, date: formatDate(interval.due_date) });
}

function Overview({ asset, today }: TabProps) {
  const hasCosts = asset.purchase_date || asset.purchase_price !== null || asset.service_records.length > 0;
  return (
    <div className="grid gap-x-12 gap-y-10 xl:grid-cols-2">
      <section>
        <h2 className="mb-3 text-lg font-semibold">{t.details}</h2>
        <DetailsList
          rows={[
            row(app.form.modelNumber, asset.model_number),
            row(app.form.serialNumber, asset.serial_number),
            row(app.form.purchaseDate, asset.purchase_date && formatDate(asset.purchase_date)),
            ...(asset.purchase_date ? [row(t.age, age(asset.purchase_date, today))] : []),
            row(app.form.sellerName, asset.seller_name),
            row(app.form.purchaseLocation, asset.purchase_location),
            row(t.serviceInterval, serviceInterval(asset)),
            row(app.form.condition, asset.condition && app.conditions[asset.condition as keyof typeof app.conditions]),
            row(t.addedOn, formatDate(asset.created_at)),
            row(t.assetId, asset.id),
          ]}
        />
      </section>
      <div className="space-y-10">
        <section>
          <h2 className="mb-3 text-lg font-semibold">{t.spentTitle}</h2>
          {hasCosts ? <AssetLedger asset={asset} t={app} /> : <p className="leading-relaxed text-slate-600">{t.noCosts}</p>}
        </section>
        {asset.notes && (
          <section>
            <h2 className="mb-2 text-lg font-semibold">{app.form.notes}</h2>
            <p className="max-w-prose whitespace-pre-wrap leading-relaxed text-slate-700 [overflow-wrap:anywhere]">{asset.notes}</p>
          </section>
        )}
      </div>
    </div>
  );
}

function AddLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Button asChild variant="outline"><Link href={href}><Plus aria-hidden />{children}</Link></Button>;
}

function ServiceHistory({ asset }: TabProps) {
  const add = <AddLink href={`/service-history/new?asset=${asset.id}`}>{app.service.add}</AddLink>;
  const invite = <Button asChild variant="ghost"><Link href={`/technicians/new?asset=${asset.id}`}><UserRoundCheck aria-hidden />{app.technicians.invite}</Link></Button>;
  if (asset.service_records.length === 0) return <EmptyState icon={Wrench} title={t.serviceEmptyTitle} body={t.serviceEmptyBody}>{add}{invite}</EmptyState>;
  const spent = totalSpend(asset.service_records.filter((record) => COUNTED_RECORDS.includes(record.approval_status)));
  return (
    <div className="max-w-3xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="tabular-nums text-slate-600">{fill(app.service.spentOnAsset, { total: formatINR(spent) })}</p>
        <div className="flex flex-wrap gap-1.5">
          <Button asChild variant="ghost"><a href={`/service-history/export?asset=${asset.id}`} download><Download aria-hidden />{app.service.export}</a></Button>
          {invite}
          {add}
        </div>
      </div>
      <ServiceList records={asset.service_records.toReversed()} t={app} />
    </div>
  );
}

function Documents({ asset }: TabProps) {
  const add = <AddLink href={`/documents/new?asset=${asset.id}`}>{app.documents.add}</AddLink>;
  if (asset.documents.length === 0) return <EmptyState icon={FileText} title={t.documentsEmptyTitle} body={t.documentsEmptyBody}>{add}</EmptyState>;
  return <div className="max-w-2xl space-y-5"><DocumentList documents={asset.documents} t={app} />{add}</div>;
}

function Warranty({ asset, today }: TabProps) {
  const w = app.warrantyForm;
  if (asset.warranties.length === 0) {
    return (
      <EmptyState icon={ShieldQuestionMark} title={t.warrantyEmptyTitle} body={t.warrantyEmptyBody}>
        <AddLink href={`/assets/${asset.id}/warranty/new`}>{w.add}</AddLink>
      </EmptyState>
    );
  }
  return (
    <div className="max-w-2xl space-y-10">
      {asset.warranties.map((warranty) => {
        const status = warrantyStatus([warranty], today);
        const alerts = alertChoices.filter((days) => warranty.notify_days_before.includes(days)).map((days) => app.reminders.alertDays[days]);
        const cards = asset.documents.filter((document) => document.warranty_id === warranty.id);
        return (
          <section key={warranty.id}>
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="text-lg font-semibold">{t.warrantyTypes[warranty.warranty_type as keyof typeof t.warrantyTypes]}</h2>
              <WarrantyBadge state={status.state} t={app.warranty} />
              <span className="text-sm text-muted-foreground">{timeLeft(status)}</span>
            </div>
            <DetailsList
              rows={[
                ...(warranty.provider ? [row(w.provider, warranty.provider)] : []),
                row(t.warrantyStarts, warranty.start_date && formatDate(warranty.start_date)),
                row(t.warrantyEnds, warranty.end_date && formatDate(warranty.end_date)),
                ...(warranty.coverage_notes ? [{ label: w.coverage, value: <span className="whitespace-pre-wrap font-normal">{warranty.coverage_notes}</span> }] : []),
                ...(warranty.end_date ? [{ label: w.alertsLabel, value: alerts.map((alert, index) => (index > 0 ? alert[0].toLowerCase() + alert.slice(1) : alert)).join(", ") || w.alertsOff }] : []),
                ...cards.map((card) => ({
                  label: w.card,
                  value: <a href={`/documents/${card.id}/open`} target="_blank" rel="noreferrer" className="text-brand hover:underline">{card.file_name}</a>,
                })),
              ]}
            />
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Button asChild variant="outline" size="sm"><Link href={`/assets/${asset.id}/warranty/${warranty.id}`}>{t.edit}</Link></Button>
              {cards.length === 0 && (
                <Button asChild variant="ghost" size="sm"><Link href={`/documents/new?asset=${asset.id}&kind=warranty_card&warranty=${warranty.id}`}><Plus aria-hidden />{w.addCard}</Link></Button>
              )}
            </div>
          </section>
        );
      })}
      <AddLink href={`/assets/${asset.id}/warranty/new`}>{w.addAnother}</AddLink>
    </div>
  );
}

function Maintenance({ asset, today }: TabProps) {
  const reminders = asset.maintenance_reminders;
  const add = (
    <>
      {!serviceInterval(asset) && <AddLink href={`/assets/${asset.id}/edit#service_every`}>{t.serviceIntervalAdd}</AddLink>}
      <AddLink href={`/reminders/new?asset=${asset.id}`}>{app.reminders.add}</AddLink>
    </>
  );
  if (reminders.length === 0) return <EmptyState icon={BellRing} title={t.maintenanceEmptyTitle} body={t.maintenanceEmptyBody}>{add}</EmptyState>;
  // What still needs doing comes first.
  const ordered = [...reminders.filter((reminder) => !reminder.completed_at), ...reminders.filter((reminder) => reminder.completed_at).reverse()];
  return <div className="max-w-2xl space-y-5"><ReminderList reminders={ordered} today={today} t={app} /><div className="flex flex-wrap gap-1.5">{add}</div></div>;
}

function Resale({ asset, today, passports }: TabProps & { passports: Passport[] }) {
  const price = asset.expected_resale_price;
  return (
    <div className="max-w-2xl">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><BadgeIndianRupee className="size-5 text-slate-500" aria-hidden />{t.resaleIntro}</h2>
      <DetailsList
        rows={[
          row(app.form.condition, asset.condition && app.conditions[asset.condition as keyof typeof app.conditions]),
          row(t.askingPrice, price === null ? null : formatINR(price)),
          row(t.paid, asset.purchase_price === null ? null : formatINR(asset.purchase_price)),
          row(t.age, asset.purchase_date && age(asset.purchase_date, today)),
          { label: app.assets.warranty, value: app.warranty[asset.warrantyStatus.state] },
          { label: t.servicesRecorded, value: String(asset.service_records.length) },
          { label: t.billSaved, value: asset.documents.some((document) => document.kind === "invoice") ? t.yes : t.no },
        ]}
      />
      <div className="mt-5"><EditLink id={asset.id} focus="condition">{t.resaleSet}</EditLink></div>
      <PassportLinks asset={asset} passports={passports} />
    </div>
  );
}
