"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { acceptInvitation } from "@/app/invite/[token]/actions";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

export function AcceptInvitation({ token, labels }: { token: string; labels: { accept: string; accepting: string; failed: string } }) {
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);

  async function accept() {
    setWorking(true);
    setFailed(false);
    const result = await acceptInvitation(token).catch(() => ({ ok: false as const }));
    if (result.ok && result.id) return router.replace(`/provider/assets/${result.id}`);
    setWorking(false);
    // The page explains a link that no longer works.
    if (result.ok) router.refresh();
    else setFailed(true);
  }

  return (
    <div className="space-y-4">
      {failed && <Notice tone="error">{labels.failed}</Notice>}
      <Button size="lg" onClick={accept} disabled={working} className="w-full">{working ? labels.accepting : labels.accept}</Button>
    </div>
  );
}
