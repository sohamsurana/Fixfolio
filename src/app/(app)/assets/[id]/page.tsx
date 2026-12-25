import { BadgeIndianRupee, BellRing, FileText, Pencil, ShieldQuestionMark, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AssetLedger } from "@/components/assets/asset-ledger";
import { AssetPhoto } from "@/components/assets/asset-photo";
import { AssetTabs } from "@/components/assets/asset-tabs";
import { DeleteAssetButton, DeleteDocumentButton } from "@/components/assets/delete-buttons";
import { DetailsList } from "@/components/assets/details-list";
import { WarrantyBadge } from "@/components/assets/warranty-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { fill, getMessages, plural } from "@/i18n";
import { getAsset, type AssetDetail } from "@/lib/assets/data";
import { formatFileSize } from "@/lib/assets/files";
import { warrantyStatus, type WarrantyStatus } from "@/lib/assets/warranty";
import { monthsBetween, todayInIndia } from "@/lib/dates";
import { formatDate, formatINR } from "@/lib/format";

const { app } = getMessages();
const t = app.asset;

export async function generateMetadata({ params }: PageProps<"/assets/[id]">): Promise<Metadata> {
  const asset = await getAsset((await params).id);
  return { title: asset?.name ?? app.notFound.title };
}

export default async function AssetPage({ params, searchParams }: PageProps<"/assets/[id]">) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);
  const asset = await getAsset(id);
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
          { id: "resale", label: t.tabs.resale, content: <Resale {...props} /> },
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

function Soon({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-8 max-w-2xl rounded-xl bg-slate-100 p-4 text-[0.9375rem]">
      <p className="flex flex-wrap items-center gap-2 font-medium">{title}<Badge className="bg-white">{app.common.comingSoon}</Badge></p>
      <p className="mt-1 leading-relaxed text-slate-600">{body}</p>
    </div>
  );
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

function ServiceHistory({ asset }: TabProps) {
  if (asset.service_records.length === 0) return <EmptyState icon={Wrench} title={t.serviceEmptyTitle} body={t.serviceEmptyBody} />;
  return <div className="max-w-3xl"><AssetLedger asset={asset} t={app} /></div>;
}

function Documents({ asset }: TabProps) {
  if (asset.documents.length === 0) {
    return (
      <EmptyState icon={FileText} title={t.documentsEmptyTitle} body={t.documentsEmptyBody}>
        <EditLink id={asset.id}>{t.documentsAdd}</EditLink>
      </EmptyState>
    );
  }
  return (
    <div className="max-w-2xl">
      <ul className="divide-y border-y">
        {asset.documents.map((document) => (
          <li key={document.id} className="flex items-center gap-3 py-2.5">
            <FileText className="size-5 shrink-0 text-slate-500" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium" title={document.file_name}>{document.file_name}</p>
              <p className="text-sm tabular-nums text-muted-foreground">
                {[app.documentKinds[document.kind as keyof typeof app.documentKinds], formatFileSize(document.size_bytes), formatDate(document.created_at)].join(" · ")}
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <a href={`/documents/${document.id}/open`} target="_blank" rel="noreferrer" aria-label={fill(t.openFile, { file: document.file_name })}>{t.open}</a>
            </Button>
            <DeleteDocumentButton
              id={document.id}
              label={fill(t.deleteFile, { file: document.file_name })}
              done={t.fileDeleted}
              labels={{ title: t.deleteFileTitle, body: fill(t.deleteFileBody, { file: document.file_name }), confirm: t.deleteFileConfirm, working: t.deleting, cancel: app.common.cancel, failed: t.deleteFailed }}
            />
          </li>
        ))}
      </ul>
      <div className="mt-5"><EditLink id={asset.id}>{app.form.addBill}</EditLink></div>
      <p className="mt-4 text-sm text-muted-foreground">{t.documentsSoon}</p>
    </div>
  );
}

function Warranty({ asset, today }: TabProps) {
  const warranties = asset.warranties.filter((warranty) => warranty.start_date || warranty.end_date);
  if (warranties.length === 0) {
    return (
      <EmptyState icon={ShieldQuestionMark} title={t.warrantyEmptyTitle} body={t.warrantyEmptyBody}>
        <EditLink id={asset.id} focus="warranty_start">{t.warrantyAdd}</EditLink>
      </EmptyState>
    );
  }
  return (
    <div className="max-w-2xl space-y-8">
      {warranties.map((warranty) => {
        const status = warrantyStatus([warranty], today);
        return (
          <section key={warranty.id}>
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="text-lg font-semibold">{t.warrantyTypes[warranty.warranty_type as keyof typeof t.warrantyTypes]}</h2>
              <WarrantyBadge state={status.state} t={app.warranty} />
              <span className="text-sm text-muted-foreground">{timeLeft(status)}</span>
            </div>
            <DetailsList
              rows={[
                row(t.warrantyStarts, warranty.start_date && formatDate(warranty.start_date)),
                row(t.warrantyEnds, warranty.end_date && formatDate(warranty.end_date)),
                ...(warranty.provider ? [row(app.form.sellerName, warranty.provider)] : []),
              ]}
            />
          </section>
        );
      })}
      <div>
        <EditLink id={asset.id} focus="warranty_start">{t.edit}</EditLink>
        <p className="mt-4 text-sm text-muted-foreground">{t.warrantySoon}</p>
      </div>
    </div>
  );
}

function Maintenance({ asset, today }: TabProps) {
  const reminders = asset.maintenance_reminders;
  if (reminders.length === 0) return <EmptyState icon={BellRing} title={t.maintenanceEmptyTitle} body={t.maintenanceEmptyBody} />;
  return (
    <ul className="max-w-2xl divide-y border-y">
      {reminders.map((reminder) => (
        <li key={reminder.id} className="flex items-center justify-between gap-4 py-3">
          <div className="min-w-0">
            <p className="font-medium [overflow-wrap:anywhere]">{reminder.title}</p>
            <p className="text-sm tabular-nums text-muted-foreground">{fill(t.due, { date: formatDate(reminder.due_date) })}</p>
          </div>
          {reminder.completed_at ? <Badge tone="success">{t.done}</Badge> : reminder.due_date < today && <Badge tone="danger">{t.overdue}</Badge>}
        </li>
      ))}
    </ul>
  );
}

function Resale({ asset, today }: TabProps) {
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
      <Soon title={t.passportTitle} body={t.passportBody} />
    </div>
  );
}
