import { FileText, Plus, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { DocumentList } from "@/components/records/document-list";
import { UrlFilters } from "@/components/records/url-filters";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { fill, getMessages, plural } from "@/i18n";
import { formatFileSize } from "@/lib/assets/files";
import { listDocuments } from "@/lib/documents/data";
import { documentKinds } from "@/lib/documents/validation";

const { app } = getMessages();
const t = app.documents;
export const metadata: Metadata = { title: t.title };

export default async function DocumentsPage({ searchParams }: PageProps<"/documents">) {
  const [documents, params] = await Promise.all([listDocuments(), searchParams]);
  const add = <Button asChild><Link href="/documents/new"><Plus aria-hidden />{t.add}</Link></Button>;
  if (documents.length === 0) {
    return (
      <>
        <PageHeader title={t.title} />
        <EmptyState icon={FileText} title={t.emptyTitle} body={t.emptyBody} className="rounded-xl border bg-card p-5 sm:p-8">{add}</EmptyState>
      </>
    );
  }

  const assets = [...new Map(documents.flatMap(({ asset }) => (asset ? [[asset.id, asset.name] as const] : [])))].sort((a, b) => a[1].localeCompare(b[1], "en-IN"));
  const asset = assets.find(([id]) => id === params.asset)?.[0] ?? "";
  const kind = documentKinds.find((item) => item === params.kind) ?? "";
  const found = documents.filter((document) => (!asset || document.asset_id === asset) && (!kind || document.kind === kind));
  const size = found.reduce((sum, document) => sum + document.size_bytes, 0);

  return (
    <>
      <PageHeader title={t.title} intro={t.intro}>{add}</PageHeader>
      <UrlFilters
        filters={[
          { name: "asset", label: app.records.asset, value: asset, all: app.records.allAssets, options: assets.map(([value, label]) => ({ value, label })) },
          { name: "kind", label: t.kind, value: kind, all: t.allKinds, options: documentKinds.map((value) => ({ value, label: app.documentKinds[value] })) },
        ]}
      />
      {found.length === 0 ? (
        <EmptyState icon={Search} title={app.records.noMatchTitle} body={app.records.noMatchBody} className="mt-4">
          <Button asChild variant="outline"><Link href="/documents">{app.records.clearFilters}</Link></Button>
        </EmptyState>
      ) : (
        <>
          <p role="status" className="my-4 text-sm tabular-nums text-slate-600">{plural(t.count, found.length)}, {fill(t.size, { size: formatFileSize(size) })}</p>
          <DocumentList documents={found} t={app} />
        </>
      )}
    </>
  );
}
