"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { deleteAsset, deleteDocument } from "@/app/(app)/assets/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, type ConfirmLabels } from "@/components/ui/confirm-dialog";

export function DeleteAssetButton({ id, label, done, labels }: { id: string; label: string; done: string; labels: ConfirmLabels }) {
  const router = useRouter();
  async function remove() {
    const { ok } = await deleteAsset(id);
    if (ok) {
      toast.success(done);
      router.replace("/assets");
      router.refresh();
    }
    return ok;
  }
  return (
    <ConfirmDialog
      labels={labels}
      onConfirm={remove}
      trigger={<Button variant="ghost" size="sm" className="text-destructive-foreground"><Trash2 aria-hidden />{label}</Button>}
    />
  );
}

export function DeleteDocumentButton({ id, label, done, labels }: { id: string; label: string; done: string; labels: ConfirmLabels }) {
  async function remove() {
    const { ok } = await deleteDocument(id);
    if (ok) toast.success(done);
    return ok;
  }
  return (
    <ConfirmDialog
      labels={labels}
      onConfirm={remove}
      trigger={<Button variant="ghost" size="icon" aria-label={label}><Trash2 aria-hidden /></Button>}
    />
  );
}
