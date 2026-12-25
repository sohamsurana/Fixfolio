"use client";

import { toast } from "sonner";
import { stopPassport } from "@/app/(app)/assets/[id]/passport/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, type ConfirmLabels } from "@/components/ui/confirm-dialog";

export function StopPassport({ id, label, done, labels }: { id: string; label: string; done: string; labels: ConfirmLabels }) {
  async function stop() {
    const { ok } = await stopPassport(id);
    if (ok) toast.success(done);
    return ok;
  }
  return <ConfirmDialog labels={labels} onConfirm={stop} trigger={<Button variant="outline" size="sm">{label}</Button>} />;
}
