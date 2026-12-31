"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { Messages } from "@/i18n";
import { deviceState, turnOffDevice, turnOnDevice, type DeviceState } from "@/lib/notifications/device";
import { SwitchRow } from "./switch-row";

/** `publicKey` is null while the site can't send phone alerts yet. */
export function PhoneSwitch({ publicKey, t }: { publicKey: string | null; t: Messages["app"]["notifications"]["phone"] }) {
  const [state, setState] = useState<DeviceState | null>(null);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let stale = false;
    deviceState().catch(() => "off" as const).then((found) => { if (!stale) setState(found); });
    return () => { stale = true; };
  }, []);

  async function change(next: boolean) {
    if (!publicKey) return;
    setWorking(true);
    const result = await (next ? turnOnDevice(publicKey, t.welcome) : turnOffDevice()).catch((error: unknown) => {
      console.error("Phone alerts not changed", error);
      return "failed" as const;
    });
    setWorking(false);
    if (result === "failed") return toast.error(t.failed);
    setState(result);
    if (result === "on") toast.success(t.turnedOn);
    else if (!next) toast.success(t.turnedOff);
  }

  const hint = !publicKey ? t.notReady : state === "unsupported" ? t.unsupported : state === "blocked" ? t.blocked : t.hint;
  return (
    <SwitchRow
      id="phone-alerts" label={t.label} hint={hint} checked={state === "on"} onChange={change}
      disabled={working || !publicKey || state === null || state === "unsupported" || state === "blocked"}
    />
  );
}
