import { CircleAlert, CircleHelp, Clock3, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Messages } from "@/i18n";
import type { WarrantyState } from "@/lib/assets/warranty";

const looks = {
  active: { tone: "success", icon: ShieldCheck },
  expiring: { tone: "warning", icon: Clock3 },
  expired: { tone: "danger", icon: CircleAlert },
  unknown: { tone: "neutral", icon: CircleHelp },
} as const;

export function WarrantyBadge({ state, t }: { state: WarrantyState; t: Messages["app"]["warranty"] }) {
  const { tone, icon: Icon } = looks[state];
  return <Badge tone={tone}><Icon aria-hidden />{t[state]}</Badge>;
}
