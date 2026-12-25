import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { DocumentForm } from "@/components/records/document-form";
import { getMessages } from "@/i18n";
import { getAsset, listAssetNames } from "@/lib/assets/data";
import { requireViewer } from "@/lib/auth/viewer";
import { documentKinds } from "@/lib/documents/validation";

const { app } = getMessages();
export const metadata: Metadata = { title: app.documents.newTitle };

export default async function NewDocumentPage({ searchParams }: PageProps<"/documents/new">) {
  const params = await searchParams;
  const [viewer, assets, asset] = await Promise.all([
    requireViewer(), listAssetNames(), typeof params.asset === "string" ? getAsset(params.asset) : null,
  ]);
  const warranty = asset?.warranties.find(({ id }) => id === params.warranty);
  const { documents, documentKinds: kinds, records, problems, common, form } = app;
  return (
    <>
      <PageHeader title={documents.newTitle} />
      <DocumentForm
        t={{ documents, documentKinds: kinds, records, problems, common, form }}
        assets={assets}
        householdId={viewer.household.id}
        initial={{
          file_name: "",
          kind: documentKinds.find((kind) => kind === params.kind) ?? "invoice",
          invoice_number: "",
          tax_amount: "",
          asset_id: asset?.id ?? "",
          warranty_id: warranty?.id ?? "",
        }}
        backTo={asset ? `/assets/${asset.id}?tab=${warranty ? "warranty" : "documents"}` : "/documents"}
      />
    </>
  );
}
