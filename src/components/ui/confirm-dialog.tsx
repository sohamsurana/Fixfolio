"use client";

import { AlertDialog } from "radix-ui";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "./button";

export type ConfirmLabels = { title: string; body: string; confirm: string; working: string; cancel: string; failed: string };

/** Asks before something that can't be undone. It stays open while working, and if the action fails. */
export function ConfirmDialog({ trigger, labels, onConfirm }: {
  trigger: React.ReactNode;
  labels: ConfirmLabels;
  /** Resolves to true when it worked. */
  onConfirm: () => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState(false);

  async function confirm() {
    setWorking(true);
    const done = await onConfirm().catch(() => false);
    setWorking(false);
    if (done) setOpen(false);
    else toast.error(labels.failed);
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => !working && setOpen(next)}>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-slate-950/40 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-xl bg-card p-6 shadow-xl data-[state=closed]:animate-fade-out data-[state=open]:animate-dialog-in">
          <AlertDialog.Title className="text-lg font-semibold [overflow-wrap:anywhere]">{labels.title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 leading-relaxed text-slate-600 [overflow-wrap:anywhere]">{labels.body}</AlertDialog.Description>
          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <AlertDialog.Cancel asChild><Button variant="outline" disabled={working}>{labels.cancel}</Button></AlertDialog.Cancel>
            <Button variant="destructive" onClick={confirm} disabled={working}>{working ? labels.working : labels.confirm}</Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
