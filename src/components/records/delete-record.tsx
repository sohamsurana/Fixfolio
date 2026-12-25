"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { deleteWarranty } from "@/app/(app)/assets/warranty-actions";
import { deleteDocument } from "@/app/(app)/documents/actions";
import { deleteReminder } from "@/app/(app)/reminders/actions";
import { deleteServiceRecord } from "@/app/(app)/service-history/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, type ConfirmLabels } from "@/components/ui/confirm-dialog";

const actions = { document: deleteDocument, reminder: deleteReminder, service: deleteServiceRecord, warranty: deleteWarranty };

/** Asks first, then deletes. With `label` hidden it is an icon for use in lists. */
export function DeleteRecord({ kind, id, label, showLabel = false, done, labels, goTo }: {
  kind: keyof typeof actions;
  id: string;
  label: string;
  showLabel?: boolean;
  done: string;
  labels: ConfirmLabels;
  /** Where to go afterwards, when the page itself is about the deleted thing. */
  goTo?: string;
}) {
  const router = useRouter();
  async function remove() {
    const { ok } = await actions[kind](id);
    if (ok) {
      toast.success(done);
      if (goTo) router.replace(goTo);
    }
    return ok;
  }
  return (
    <ConfirmDialog
      labels={labels}
      onConfirm={remove}
      trigger={showLabel
        ? <Button variant="ghost" size="sm" className="text-destructive-foreground"><Trash2 aria-hidden />{label}</Button>
        : <Button variant="ghost" size="icon" aria-label={label}><Trash2 aria-hidden /></Button>}
    />
  );
}
