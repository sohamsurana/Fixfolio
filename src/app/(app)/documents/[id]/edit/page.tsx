import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { DocumentForm } from "@/components/records/document-form";
import { getMessages } from "@/i18n";
import { listAssetNames } from "@/lib/assets/data";
import { requireViewer } from "@/lib/auth/viewer";
import { getDocument } from "@/lib/documents/data";

const { app } = getMessages();
export const metadata: Metadata = { title: app.documents.editTitle };

export default async function EditDocumentPage({ params, searchParams }: PageProps<"/documents/[id]/edit">) {
  const [{ id }, { from }] = await Promise.all([params, searchParams]);
  const [viewer, document, assets] = await Promise.all([requireViewer(), getDocument(id), listAssetNames()]);
  if (!document) notFound();
  const { documents, documentKinds, records, problems, common, form } = app;
  return (
    <>
      <PageHeader title={documents.editTitle} />
      <DocumentForm
        t={{ documents, documentKinds, records, problems, common, form }}
        assets={assets}
        householdId={viewer.household.id}
        id={document.id}
        initial={{
          file_name: document.file_name, kind: document.kind, asset_id: document.asset_id ?? "", warranty_id: document.warranty_id ?? "",
          invoice_number: document.invoice_number ?? "", tax_amount: document.tax_amount?.toString() ?? "",
        }}
        backTo={from === "asset" && document.asset_id ? `/assets/${document.asset_id}?tab=documents` : "/documents"}
      />
    </>
  );
}
