"use client";

import { toast } from "sonner";
import { withdrawRecord } from "@/app/provider/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, type ConfirmLabels } from "@/components/ui/confirm-dialog";

export function WithdrawRecord({ id, label, done, labels }: { id: string; label: string; done: string; labels: ConfirmLabels }) {
  async function withdraw() {
    const { ok } = await withdrawRecord(id);
    if (ok) toast.success(done);
    return ok;
  }
  return <ConfirmDialog labels={labels} onConfirm={withdraw} trigger={<Button variant="ghost" size="sm" className="text-destructive-foreground">{label}</Button>} />;
}
