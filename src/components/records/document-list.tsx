import { BookOpen, FileText, Pencil, ReceiptIndianRupee, ShieldCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { fill, type Messages } from "@/i18n";
import { formatFileSize } from "@/lib/assets/files";
import { formatDate } from "@/lib/format";
import { DeleteRecord } from "./delete-record";

type T = Pick<Messages["app"], "documents" | "documentKinds" | "asset" | "records" | "common">;
type Row = { id: string; kind: string; file_name: string; size_bytes: number; created_at: string; invoice_number: string | null; asset?: { id: string; name: string } | null };

const icons: Record<string, LucideIcon> = { invoice: ReceiptIndianRupee, receipt: ReceiptIndianRupee, warranty_card: ShieldCheck, manual: BookOpen };

/** `asset` is left out of the rows on an asset's own page, and null for papers about the whole home. */
export function DocumentList({ documents, t }: { documents: Row[]; t: T }) {
  return (
    <ul className="divide-y border-y">
      {documents.map((document) => {
        const Icon = icons[document.kind] ?? FileText;
        const file = document.file_name;
        return (
          <li key={document.id} className="flex items-center gap-3 py-2.5">
            <Icon className="size-5 shrink-0 text-slate-500" aria-hidden />
            <div className="min-w-0 flex-1">
              <a href={`/documents/${document.id}/open`} target="_blank" rel="noreferrer" aria-label={fill(t.asset.openFile, { file })} title={file} className="block w-fit max-w-full truncate py-0.5 font-medium hover:underline">{file}</a>
              {document.asset !== undefined && (
                document.asset
                  ? <Link href={`/assets/${document.asset.id}?tab=documents`} className="block w-fit max-w-full truncate text-sm text-slate-600 hover:underline">{document.asset.name}</Link>
                  : <p className="text-sm text-slate-600">{t.documents.wholeHome}</p>
              )}
              <p className="text-sm tabular-nums text-muted-foreground [overflow-wrap:anywhere]">
                {[t.documentKinds[document.kind as keyof typeof t.documentKinds], document.invoice_number && fill(t.documents.numberShort, { number: document.invoice_number }), formatFileSize(document.size_bytes), formatDate(document.created_at)].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="flex shrink-0">
              <Button asChild variant="ghost" size="icon">
                <Link href={`/documents/${document.id}/edit${document.asset === undefined ? "?from=asset" : ""}`} aria-label={fill(t.documents.editLabel, { file })}><Pencil aria-hidden /></Link>
              </Button>
              <DeleteRecord
                kind="document" id={document.id} label={fill(t.asset.deleteFile, { file })} done={t.asset.fileDeleted}
                labels={{ title: t.asset.deleteFileTitle, body: fill(t.asset.deleteFileBody, { file }), confirm: t.asset.deleteFileConfirm, working: t.records.deleting, cancel: t.common.cancel, failed: t.records.deleteFailed }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
