"use client";

import { useState } from "react";
import { toast } from "sonner";
import { markRead } from "@/app/(app)/notifications/actions";
import { Button } from "@/components/ui/button";

export function MarkAllRead({ label, done, failed }: { label: string; done: string; failed: string }) {
  const [working, setWorking] = useState(false);
  async function markAll() {
    setWorking(true);
    const { ok } = await markRead().catch(() => ({ ok: false }));
    setWorking(false);
    if (ok) toast.success(done);
    else toast.error(failed);
  }
  return <Button variant="outline" size="sm" onClick={markAll} disabled={working}>{label}</Button>;
}
