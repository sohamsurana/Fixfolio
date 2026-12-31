"use client";

import { useEffect } from "react";
import { keepDevice } from "@/lib/notifications/device";

/** Once per tab and person. See keepDevice. */
export function KeepDevice({ userId }: { userId: string }) {
  useEffect(() => {
    const done = "fixfolio-device-kept";
    try {
      if (sessionStorage.getItem(done) === userId) return;
      sessionStorage.setItem(done, userId);
    } catch {
      // Without storage it is saved on every load instead, which does no harm.
    }
    keepDevice().catch(() => undefined);
  }, [userId]);
  return null;
}
