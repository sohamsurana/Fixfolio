"use client";

import { toast } from "sonner";
import { endAccess } from "@/app/(app)/technicians/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, type ConfirmLabels } from "@/components/ui/confirm-dialog";

export function EndAccess({ id, label, done, labels }: { id: string; label: string; done: string; labels: ConfirmLabels }) {
  async function end() {
    const { ok } = await endAccess(id);
    if (ok) toast.success(done);
    return ok;
  }
  return <ConfirmDialog labels={labels} onConfirm={end} trigger={<Button variant="outline" size="sm">{label}</Button>} />;
}
